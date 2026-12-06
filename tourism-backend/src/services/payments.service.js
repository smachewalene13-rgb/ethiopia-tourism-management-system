const crypto = require('crypto');
const db = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { notifyUser } = require('./notifications.service');

/**
 * Shared transactional finalizer used by both gateway webhook callbacks and manual verification.
 */
async function finalizeGatewayPayment(client, payment, outcome) {
  if (payment.status === 'paid' && outcome === 'paid') {
    const bRes = await client.query('SELECT * FROM bookings WHERE id = $1', [payment.booking_id]);
    return { payment, booking: bRes.rows[0] };
  }

  if (payment.status !== 'pending') {
    throw new AppError(`Payment is already '${payment.status}'`, 409);
  }

  if (outcome === 'failed') {
    const failedRes = await client.query(
      `UPDATE payments SET status = 'failed' WHERE id = $1 RETURNING *`,
      [payment.id]
    );
    const bRes = await client.query('SELECT * FROM bookings WHERE id = $1', [payment.booking_id]);
    return { payment: failedRes.rows[0], booking: bRes.rows[0] };
  }

  const paidRes = await client.query(
    `UPDATE payments SET status = 'paid', paid_at = now() WHERE id = $1 RETURNING *`,
    [payment.id]
  );
  const bookingRes = await client.query(
    `UPDATE bookings SET status = 'confirmed'
     WHERE id = $1 AND status = 'pending'
     RETURNING *`,
    [payment.booking_id]
  );

  if (!bookingRes.rows[0]) {
    throw new AppError('Booking is no longer pending confirmation', 409);
  }

  return { payment: paidRes.rows[0], booking: bookingRes.rows[0] };
}

/**
 * Records a payment for a pending booking and confirms the booking in one transaction.
 */
exports.createPayment = async (userId, { booking_id, method, transaction_ref }) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [
      booking_id,
    ]);

    const booking = rows[0];
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.user_id !== userId) {
      throw new AppError('Access denied', 403);
    }

    if (booking.status !== 'pending') {
      throw new AppError(`Cannot pay for a booking with status '${booking.status}'`, 409);
    }

    const ref =
      transaction_ref && transaction_ref.trim()
        ? transaction_ref.trim()
        : `TXN-${Date.now()}-${booking.id}`;

    const payRes = await client.query(
      `INSERT INTO payments (booking_id, amount, method, status, transaction_ref, paid_at)
       VALUES ($1, $2, $3, 'paid', $4, now())
       RETURNING *`,
      [booking.id, booking.total_price, method.trim(), ref]
    );

    const bookingRes = await client.query(
      `UPDATE bookings SET status = 'confirmed' WHERE id = $1 RETURNING *`,
      [booking.id]
    );

    await client.query('COMMIT');

    await notifyUser({
      userId,
      category: 'payment',
      subject: `Payment Receipt Confirmed — Booking #${booking.id}`,
      message: `We received ${Number(booking.total_price).toFixed(2)} ETB via ${method.trim()} (Ref: ${ref}). Your tour booking #${booking.id} is now confirmed!`,
      metadata: { booking_id: booking.id, transaction_ref: ref },
    });

    return { payment: payRes.rows[0], booking: bookingRes.rows[0] };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

/**
 * Initiates an online gateway checkout (Chapa or Telebirr) by inserting a 'pending' payment.
 * Uses live Chapa API when CHAPA_SECRET_KEY is configured, or local sandbox checkout otherwise.
 */
exports.initiateGateway = async (userId, { booking_id, gateway }) => {
  const client = await db.getClient();
  let payment;
  let booking;
  let userRow;

  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT b.*, u.full_name, u.email, u.phone, p.title AS package_title
       FROM bookings b
       JOIN users u ON u.id = b.user_id
       JOIN tour_schedules s ON s.id = b.schedule_id
       JOIN tour_packages p ON p.id = s.package_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [booking_id]
    );

    booking = rows[0];
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.user_id !== userId) {
      throw new AppError('Access denied', 403);
    }

    if (booking.status !== 'pending') {
      throw new AppError(`Cannot pay for a booking with status '${booking.status}'`, 409);
    }

    userRow = {
      full_name: booking.full_name,
      email: booking.email,
      phone: booking.phone,
    };

    const prefix = gateway === 'telebirr' ? 'TELEBIRR' : 'CHAPA';
    const txRef = `${prefix}-${booking.id}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

    // Supersede any stale pending gateway attempts on the same booking
    await client.query(
      `UPDATE payments SET status = 'failed' WHERE booking_id = $1 AND status = 'pending'`,
      [booking.id]
    );

    const payRes = await client.query(
      `INSERT INTO payments (booking_id, amount, method, status, transaction_ref)
       VALUES ($1, $2, $3, 'pending', $4)
       RETURNING *`,
      [booking.id, booking.total_price, gateway, txRef]
    );
    payment = payRes.rows[0];

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  // Live Chapa API initialization when configured
  if (gateway === 'chapa' && env.chapaSecretKey) {
    const [firstName, ...rest] = (userRow.full_name || 'Tourist').split(' ');
    const chapaRes = await fetch('https://api.chapa.co/v1/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.chapaSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: String(booking.total_price),
        currency: 'ETB',
        email: userRow.email,
        first_name: firstName,
        last_name: rest.join(' ') || 'Guest',
        tx_ref: payment.transaction_ref,
        callback_url: `${env.appPublicUrl}/api/payments/webhook`,
        return_url: `${env.clientUrl}/checkout/${payment.transaction_ref}`,
        customization: {
          title: 'Travivu Ethiopia Tour',
          description: booking.package_title,
        },
      }),
    });

    const chapaData = await chapaRes.json().catch(() => ({}));
    if (!chapaRes.ok || !chapaData?.data?.checkout_url) {
      throw new AppError(chapaData?.message || 'Failed to initialize Chapa checkout', 502);
    }

    return {
      mode: 'live_chapa',
      checkout_url: chapaData.data.checkout_url,
      tx_ref: payment.transaction_ref,
      payment,
    };
  }

  return {
    mode: 'sandbox',
    checkout_url: `${env.clientUrl}/checkout/${payment.transaction_ref}`,
    tx_ref: payment.transaction_ref,
    payment,
  };
};

exports.getByTxRef = async (txRef, requester) => {
  const { rows } = await db.query(
    `SELECT pay.*,
            b.user_id,
            b.guests,
            b.total_price,
            b.status AS booking_status,
            s.start_date,
            s.end_date,
            p.id AS package_id,
            p.title AS package_title,
            d.name AS destination_name
     FROM payments pay
     JOIN bookings b ON b.id = pay.booking_id
     JOIN tour_schedules s ON s.id = b.schedule_id
     JOIN tour_packages p ON p.id = s.package_id
     JOIN destinations d ON d.id = p.destination_id
     WHERE pay.transaction_ref = $1`,
    [txRef]
  );

  const record = rows[0];
  if (!record) {
    throw new AppError('Payment transaction not found', 404);
  }

  if (requester.role !== 'admin' && record.user_id !== requester.id) {
    throw new AppError('Access denied', 403);
  }

  return record;
};

exports.verifyGateway = async (txRef, requester, { action = 'paid' } = {}) => {
  let outcome = action === 'failed' ? 'failed' : 'paid';

  // When live Chapa secret key is present, verify directly against Chapa API
  if (env.chapaSecretKey && txRef.startsWith('CHAPA-')) {
    const verifyRes = await fetch(
      `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`,
      {
        headers: { Authorization: `Bearer ${env.chapaSecretKey}` },
      }
    );
    const verifyData = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok) {
      throw new AppError(verifyData?.message || 'Gateway verification failed', 502);
    }
    outcome = verifyData?.data?.status === 'success' ? 'paid' : 'failed';
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT pay.*, b.user_id
       FROM payments pay
       JOIN bookings b ON b.id = pay.booking_id
       WHERE pay.transaction_ref = $1
       FOR UPDATE OF pay`,
      [txRef]
    );

    const payment = rows[0];
    if (!payment) {
      throw new AppError('Payment transaction not found', 404);
    }

    if (requester.role !== 'admin' && payment.user_id !== requester.id) {
      throw new AppError('Access denied', 403);
    }

    const result = await finalizeGatewayPayment(client, payment, outcome);
    await client.query('COMMIT');
    if (result.payment.status === 'paid' && result.booking) {
      await notifyUser({
        userId: result.booking.user_id,
        category: 'payment',
        subject: `Online Payment Confirmed — Booking #${result.booking.id}`,
        message: `Gateway payment of ${Number(result.payment.amount).toFixed(2)} ETB via ${result.payment.method} (Ref: ${result.payment.transaction_ref}) succeeded. Booking #${result.booking.id} is confirmed.`,
        metadata: { booking_id: result.booking.id, transaction_ref: result.payment.transaction_ref },
      });
    }
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.handleWebhook = async ({ tx_ref, status }, signatureHeader, rawBody) => {
  if (env.chapaWebhookSecret) {
    if (!signatureHeader) {
      throw new AppError('Missing webhook signature', 401);
    }
    const expected = crypto
      .createHmac('sha256', env.chapaWebhookSecret)
      .update(rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(String(signatureHeader));
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError('Invalid webhook signature', 401);
    }
  }

  const normalizedStatus = String(status || '').toLowerCase();
  const outcome =
    normalizedStatus === 'success' || normalizedStatus === 'paid' ? 'paid' : 'failed';

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      'SELECT * FROM payments WHERE transaction_ref = $1 FOR UPDATE',
      [tx_ref]
    );

    const payment = rows[0];
    if (!payment) {
      throw new AppError('Payment transaction not found', 404);
    }

    const result = await finalizeGatewayPayment(client, payment, outcome);
    await client.query('COMMIT');
    if (result.payment.status === 'paid' && result.booking) {
      await notifyUser({
        userId: result.booking.user_id,
        category: 'payment',
        subject: `Online Payment Confirmed — Booking #${result.booking.id}`,
        message: `Gateway payment of ${Number(result.payment.amount).toFixed(2)} ETB via ${result.payment.method} (Ref: ${result.payment.transaction_ref}) succeeded. Booking #${result.booking.id} is confirmed.`,
        metadata: { booking_id: result.booking.id, transaction_ref: result.payment.transaction_ref },
      });
    }
    return { received: true, ...result };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.listMyPayments = async (userId) => {
  const { rows } = await db.query(
    `SELECT pay.*,
            b.guests,
            b.status AS booking_status,
            p.title AS package_title,
            s.start_date
     FROM payments pay
     JOIN bookings b ON b.id = pay.booking_id
     JOIN tour_schedules s ON s.id = b.schedule_id
     JOIN tour_packages p ON p.id = s.package_id
     WHERE b.user_id = $1
     ORDER BY pay.id DESC`,
    [userId]
  );
  return rows;
};

exports.listAllPayments = async () => {
  const { rows } = await db.query(
    `SELECT pay.*,
            b.user_id,
            u.full_name AS tourist_name,
            u.email AS tourist_email,
            b.status AS booking_status,
            p.title AS package_title
     FROM payments pay
     JOIN bookings b ON b.id = pay.booking_id
     JOIN users u ON u.id = b.user_id
     JOIN tour_schedules s ON s.id = b.schedule_id
     JOIN tour_packages p ON p.id = s.package_id
     ORDER BY pay.id DESC`
  );
  return rows;
};
