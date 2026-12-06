const crypto = require('crypto');
const db = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { notifyUser } = require('./notifications.service');

const MAX_OTP_ATTEMPTS = 5;

function normalizeEthiopianPhone(rawPhone) {
  const cleaned = String(rawPhone || '').replace(/[\s\-()]/g, '');
  let local9 = '';
  if (/^\+251[79]\d{8}$/.test(cleaned)) {
    local9 = cleaned.slice(4);
  } else if (/^251[79]\d{8}$/.test(cleaned)) {
    local9 = cleaned.slice(3);
  } else if (/^0[79]\d{8}$/.test(cleaned)) {
    local9 = cleaned.slice(1);
  } else if (/^[79]\d{8}$/.test(cleaned)) {
    local9 = cleaned;
  } else {
    throw new AppError(
      'Enter a valid Ethiopian Telebirr number (e.g. +251911000000 or 0911000000)',
      400
    );
  }
  return `+251${local9}`;
}

function maskPhone(phone) {
  if (!phone || phone.length < 8) return phone || '';
  return `${phone.slice(0, 5)}****${phone.slice(-4)}`;
}

function hashOtp(scopeKey, code) {
  return crypto.createHash('sha256').update(`${scopeKey}:${String(code).trim()}`).digest('hex');
}

async function assertValidOtp({
  otpHash,
  expiresAt,
  attempts,
  providedOtp,
  scopeKey,
  onAttemptFail,
}) {
  if (!otpHash) {
    throw new AppError('Please request a Telebirr mobile permission code first', 400);
  }
  if (!expiresAt || new Date(expiresAt) <= new Date()) {
    throw new AppError('Telebirr approval code has expired. Please request a new code.', 400);
  }
  if (Number(attempts || 0) >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      'Too many invalid Telebirr verification attempts. Please request a new code.',
      429
    );
  }

  const trimmed = String(providedOtp || '').trim();
  if (!/^\d{6}$/.test(trimmed)) {
    await onAttemptFail();
    throw new AppError('Enter the 6-digit Telebirr approval code sent to your phone', 401);
  }

  const expectedBuf = Buffer.from(otpHash, 'hex');
  const actualBuf = Buffer.from(hashOtp(scopeKey, trimmed), 'hex');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    await onAttemptFail();
    throw new AppError('Invalid Telebirr approval code', 401);
  }
}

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
    `UPDATE payments
     SET status = 'paid',
         paid_at = now(),
         otp_hash = NULL,
         otp_verified_at = CASE WHEN otp_hash IS NOT NULL THEN now() ELSE otp_verified_at END
     WHERE id = $1
     RETURNING *`,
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
    `SELECT pay.id,
            pay.booking_id,
            pay.amount,
            pay.method,
            pay.status,
            pay.transaction_ref,
            pay.mobile_phone,
            pay.otp_expires_at,
            pay.otp_verified_at,
            (pay.otp_hash IS NOT NULL) AS otp_requested,
            pay.paid_at,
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

exports.requestTelebirrOtp = async (txRef, requester, { phone }) => {
  const normalizedPhone = normalizeEthiopianPhone(phone);

  const { rows } = await db.query(
    `SELECT pay.*, b.user_id
     FROM payments pay
     JOIN bookings b ON b.id = pay.booking_id
     WHERE pay.transaction_ref = $1`,
    [txRef]
  );
  const payment = rows[0];
  if (!payment) {
    throw new AppError('Payment transaction not found', 404);
  }
  if (requester.role !== 'admin' && payment.user_id !== requester.id) {
    throw new AppError('Access denied', 403);
  }
  if (payment.status !== 'pending') {
    throw new AppError(`Payment is already '${payment.status}'`, 409);
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpDigest = hashOtp(txRef, otpCode);

  const updated = await db.query(
    `UPDATE payments
     SET mobile_phone = $1,
         otp_hash = $2,
         otp_expires_at = now() + INTERVAL '5 minutes',
         otp_attempts = 0,
         otp_verified_at = NULL
     WHERE id = $3
     RETURNING otp_expires_at`,
    [normalizedPhone, otpDigest, payment.id]
  );

  await notifyUser({
    userId: payment.user_id,
    category: 'payment',
    subject: `Telebirr Permission Request (${txRef})`,
    message: `Approve Telebirr payment of ${Number(payment.amount).toFixed(2)} ETB with verification code ${otpCode}. Expires in 5 minutes.`,
    channels: ['sms'],
    phoneOverride: normalizedPhone,
    metadata: { booking_id: payment.booking_id, transaction_ref: txRef },
  });

  return {
    message: `Telebirr approval prompt sent to ${maskPhone(normalizedPhone)}.`,
    phone: normalizedPhone,
    masked_phone: maskPhone(normalizedPhone),
    expires_at: updated.rows[0].otp_expires_at,
    ...(env.nodeEnv !== 'production' ? { dev_otp: otpCode } : {}),
  };
};

exports.verifyGateway = async (txRef, requester, { action = 'paid', otp_code } = {}) => {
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
  let incrementAttemptPaymentId = null;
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

    if (outcome === 'paid' && (payment.method === 'telebirr' || payment.otp_hash)) {
      await assertValidOtp({
        otpHash: payment.otp_hash,
        expiresAt: payment.otp_expires_at,
        attempts: payment.otp_attempts,
        providedOtp: otp_code,
        scopeKey: txRef,
        onAttemptFail: () => {
          incrementAttemptPaymentId = payment.id;
        },
      });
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
    if (incrementAttemptPaymentId) {
      await db.query('UPDATE payments SET otp_attempts = otp_attempts + 1 WHERE id = $1', [
        incrementAttemptPaymentId,
      ]);
    }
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

exports.requestMobileChallenge = async (userId, { target_type, target_id, phone }) => {
  const normalizedPhone = normalizeEthiopianPhone(phone);
  const table = target_type === 'hotel' ? 'hotel_bookings' : 'transport_bookings';
  const label = target_type === 'hotel' ? 'Hotel Stay' : 'Transfer';

  const { rows } = await db.query(`SELECT * FROM ${table} WHERE id = $1`, [target_id]);
  const booking = rows[0];
  if (!booking) {
    throw new AppError(`${label} booking not found`, 404);
  }
  if (booking.user_id !== userId) {
    throw new AppError('Access denied', 403);
  }
  if (booking.status !== 'pending') {
    throw new AppError(`Cannot pay for a ${label.toLowerCase()} with status '${booking.status}'`, 409);
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const scopeKey = `${target_type}:${target_id}:${normalizedPhone}`;
  const otpDigest = hashOtp(scopeKey, otpCode);

  await db.query(
    `DELETE FROM telebirr_challenges
     WHERE user_id = $1 AND target_type = $2 AND target_id = $3 AND verified_at IS NULL`,
    [userId, target_type, target_id]
  );

  const inserted = await db.query(
    `INSERT INTO telebirr_challenges
       (user_id, target_type, target_id, mobile_phone, otp_hash, expires_at)
     VALUES ($1, $2, $3, $4, $5, now() + INTERVAL '5 minutes')
     RETURNING id, expires_at`,
    [userId, target_type, target_id, normalizedPhone, otpDigest]
  );

  await notifyUser({
    userId,
    category: 'payment',
    subject: `Telebirr ${label} #${target_id} Approval`,
    message: `Approve Telebirr payment of ${Number(booking.total_price).toFixed(2)} ETB for ${label} #${target_id} using code ${otpCode}. Valid for 5 minutes.`,
    channels: ['sms'],
    phoneOverride: normalizedPhone,
    metadata: { target_type, target_id },
  });

  return {
    challenge_id: inserted.rows[0].id,
    masked_phone: maskPhone(normalizedPhone),
    phone: normalizedPhone,
    expires_at: inserted.rows[0].expires_at,
    ...(env.nodeEnv !== 'production' ? { dev_otp: otpCode } : {}),
  };
};

exports.verifyMobileChallenge = async (userId, { challenge_id, otp_code }) => {
  const client = await db.getClient();
  let incrementAttemptChallengeId = null;
  try {
    await client.query('BEGIN');

    const chRes = await client.query(
      'SELECT * FROM telebirr_challenges WHERE id = $1 FOR UPDATE',
      [challenge_id]
    );
    const challenge = chRes.rows[0];
    if (!challenge) {
      throw new AppError('Telebirr verification session not found', 404);
    }
    if (challenge.user_id !== userId) {
      throw new AppError('Access denied', 403);
    }
    if (challenge.verified_at) {
      throw new AppError('Telebirr challenge has already been verified', 409);
    }

    const scopeKey = `${challenge.target_type}:${challenge.target_id}:${challenge.mobile_phone}`;
    await assertValidOtp({
      otpHash: challenge.otp_hash,
      expiresAt: challenge.expires_at,
      attempts: challenge.attempts,
      providedOtp: otp_code,
      scopeKey,
      onAttemptFail: () => {
        incrementAttemptChallengeId = challenge.id;
      },
    });

    const table = challenge.target_type === 'hotel' ? 'hotel_bookings' : 'transport_bookings';
    const label = challenge.target_type === 'hotel' ? 'Hotel Stay' : 'Transfer';

    const updatedBooking = await client.query(
      `UPDATE ${table}
       SET status = 'confirmed'
       WHERE id = $1 AND user_id = $2 AND status = 'pending'
       RETURNING *`,
      [challenge.target_id, userId]
    );

    if (!updatedBooking.rows[0]) {
      throw new AppError(`${label} booking is no longer pending`, 409);
    }

    await client.query('UPDATE telebirr_challenges SET verified_at = now() WHERE id = $1', [
      challenge.id,
    ]);

    await client.query('COMMIT');

    const booking = updatedBooking.rows[0];
    await notifyUser({
      userId,
      category: 'payment',
      subject: `Telebirr ${label} #${booking.id} Confirmed`,
      message: `Telebirr mobile payment of ${Number(booking.total_price).toFixed(2)} ETB from ${maskPhone(challenge.mobile_phone)} succeeded.`,
      metadata: { target_type: challenge.target_type, target_id: booking.id },
    });

    return {
      target_type: challenge.target_type,
      booking,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    if (incrementAttemptChallengeId) {
      await db.query('UPDATE telebirr_challenges SET attempts = attempts + 1 WHERE id = $1', [
        incrementAttemptChallengeId,
      ]);
    }
    throw err;
  } finally {
    client.release();
  }
};
