const db = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { notifyUser } = require('./notifications.service');

/**
 * Creates a booking inside a serializable row-lock transaction to prevent double booking.
 */
exports.createBooking = async (userId, scheduleId, guests) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const s = await client.query(
      `SELECT s.id, s.available_seats, p.price, p.max_group_size, p.title AS package_title
       FROM tour_schedules s
       JOIN tour_packages p ON p.id = s.package_id
       WHERE s.id = $1 AND s.start_date > CURRENT_DATE AND p.is_active = true
       FOR UPDATE OF s`,
      [scheduleId]
    );

    if (!s.rows[0]) {
      throw new AppError('Schedule not available', 404);
    }

    if (s.rows[0].available_seats < guests) {
      throw new AppError('Not enough seats', 409);
    }

    if (guests > s.rows[0].max_group_size) {
      throw new AppError(
        `Guests cannot exceed max group size (${s.rows[0].max_group_size})`,
        400
      );
    }

    const total = Number(s.rows[0].price) * guests;

    const b = await client.query(
      `INSERT INTO bookings (user_id, schedule_id, guests, total_price, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      [userId, scheduleId, guests, total]
    );

    await client.query(
      'UPDATE tour_schedules SET available_seats = available_seats - $1 WHERE id = $2',
      [guests, scheduleId]
    );

    await client.query('COMMIT');

    await notifyUser({
      userId,
      category: 'booking',
      subject: `Tour Booking #${b.rows[0].id} Reserved (${s.rows[0].package_title})`,
      message: `Your hold for ${guests} guest(s) on "${s.rows[0].package_title}" is pending payment of ${total.toFixed(2)} ETB within ${env.pendingBookingTtlHours} hours.`,
      metadata: { booking_id: b.rows[0].id, status: 'pending' },
    });

    return b.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.listMyBookings = async (userId) => {
  const { rows } = await db.query(
    `SELECT b.*,
            CASE
              WHEN b.status = 'pending' THEN b.created_at + make_interval(hours => $2)
              ELSE NULL
            END AS hold_expires_at,
            s.start_date,
            s.end_date,
            p.id AS package_id,
            p.title AS package_title,
            p.duration_days,
            d.name AS destination_name,
            d.country AS destination_country,
            d.image_url AS destination_image,
            pay.status AS payment_status,
            pay.method AS payment_method,
            pay.transaction_ref,
            pay.paid_at,
            EXISTS (
              SELECT 1 FROM reviews r
              WHERE r.user_id = b.user_id AND r.package_id = p.id
            ) AS has_reviewed
     FROM bookings b
     JOIN tour_schedules s ON s.id = b.schedule_id
     JOIN tour_packages p ON p.id = s.package_id
     JOIN destinations d ON d.id = p.destination_id
     LEFT JOIN LATERAL (
       SELECT status, method, transaction_ref, paid_at
       FROM payments
       WHERE booking_id = b.id
       ORDER BY id DESC
       LIMIT 1
     ) pay ON true
     WHERE b.user_id = $1
     ORDER BY b.created_at DESC`,
    [userId, env.pendingBookingTtlHours]
  );

  return rows;
};

exports.listAllBookings = async ({ status } = {}) => {
  const conditions = [];
  const params = [env.pendingBookingTtlHours];

  if (status) {
    params.push(status);
    conditions.push(`b.status = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT b.*,
            CASE
              WHEN b.status = 'pending' THEN b.created_at + make_interval(hours => $1)
              ELSE NULL
            END AS hold_expires_at,
            u.full_name AS tourist_name,
            u.email AS tourist_email,
            u.phone AS tourist_phone,
            s.start_date,
            s.end_date,
            p.id AS package_id,
            p.title AS package_title,
            d.name AS destination_name,
            pay.status AS payment_status,
            pay.method AS payment_method,
            pay.transaction_ref
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     JOIN tour_schedules s ON s.id = b.schedule_id
     JOIN tour_packages p ON p.id = s.package_id
     JOIN destinations d ON d.id = p.destination_id
     LEFT JOIN LATERAL (
       SELECT status, method, transaction_ref
       FROM payments
       WHERE booking_id = b.id
       ORDER BY id DESC
       LIMIT 1
     ) pay ON true
     ${whereClause}
     ORDER BY b.created_at DESC`,
    params
  );

  return rows;
};

/**
 * Cancels a booking inside a transaction: sets status='cancelled', returns seats,
 * and marks any paid payment as 'refunded'.
 */
exports.cancelBooking = async (bookingId, requester) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT b.*, (s.start_date <= CURRENT_DATE) AS has_started
       FROM bookings b
       JOIN tour_schedules s ON s.id = b.schedule_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [bookingId]
    );

    const booking = rows[0];
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (requester.role !== 'admin' && booking.user_id !== requester.id) {
      throw new AppError('Access denied', 403);
    }

    if (booking.status === 'cancelled') {
      throw new AppError('Booking is already cancelled', 409);
    }

    if (booking.status === 'completed') {
      throw new AppError('Completed bookings cannot be cancelled', 409);
    }

    if (booking.has_started && requester.role !== 'admin') {
      throw new AppError('Cannot cancel a tour that has already started', 409);
    }

    const updatedRes = await client.query(
      `UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *`,
      [bookingId]
    );

    await client.query(
      'UPDATE tour_schedules SET available_seats = available_seats + $1 WHERE id = $2',
      [booking.guests, booking.schedule_id]
    );

    await client.query(
      `UPDATE payments SET status = 'refunded' WHERE booking_id = $1 AND status = 'paid'`,
      [bookingId]
    );

    await client.query('COMMIT');

    await notifyUser({
      userId: booking.user_id,
      category: 'cancellation',
      subject: `Tour Booking #${booking.id} Cancelled`,
      message: `Booking #${booking.id} (${booking.guests} guest(s)) has been cancelled. Any paid amount (${Number(booking.total_price).toFixed(2)} ETB) has been marked for refund and seats released.`,
      metadata: { booking_id: booking.id, status: 'cancelled' },
    });

    return updatedRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.updateStatus = async (bookingId, newStatus, adminUser) => {
  if (newStatus === 'cancelled') {
    return exports.cancelBooking(bookingId, adminUser);
  }

  const { rows } = await db.query('SELECT * FROM bookings WHERE id = $1', [bookingId]);
  const booking = rows[0];
  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  const allowedTransitions = {
    pending: ['confirmed'],
    confirmed: ['completed'],
    completed: [],
    cancelled: [],
  };

  if (!allowedTransitions[booking.status]?.includes(newStatus)) {
    throw new AppError(
      `Cannot transition booking from '${booking.status}' to '${newStatus}'`,
      409
    );
  }

  const updated = await db.query(
    'UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *',
    [newStatus, bookingId]
  );

  return updated.rows[0];
};

/**
 * Expires unpaid 'pending' bookings past the hold TTL (or past departure) and restores seats,
 * and marks 'confirmed' bookings whose tour end_date has passed as 'completed'.
 */
exports.runBookingLifecycleMaintenance = async ({
  pendingTtlHours = env.pendingBookingTtlHours,
} = {}) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // 1. Lock and find expired unpaid pending bookings
    const expiredRes = await client.query(
      `SELECT b.id, b.schedule_id, b.guests
       FROM bookings b
       JOIN tour_schedules s ON s.id = b.schedule_id
       WHERE b.status = 'pending'
         AND NOT EXISTS (
           SELECT 1 FROM payments p
           WHERE p.booking_id = b.id AND p.status = 'paid'
         )
         AND (
           b.created_at < now() - make_interval(hours => $1)
           OR s.start_date <= CURRENT_DATE
         )
       FOR UPDATE OF b`,
      [pendingTtlHours]
    );

    let restoredSeats = 0;
    if (expiredRes.rows.length > 0) {
      const bookingIds = expiredRes.rows.map((r) => r.id);
      const seatsBySchedule = new Map();

      for (const row of expiredRes.rows) {
        seatsBySchedule.set(
          row.schedule_id,
          (seatsBySchedule.get(row.schedule_id) || 0) + Number(row.guests)
        );
        restoredSeats += Number(row.guests);
      }

      await client.query(
        `UPDATE bookings SET status = 'cancelled' WHERE id = ANY($1::int[])`,
        [bookingIds]
      );

      for (const [scheduleId, seats] of seatsBySchedule.entries()) {
        await client.query(
          'UPDATE tour_schedules SET available_seats = available_seats + $1 WHERE id = $2',
          [seats, scheduleId]
        );
      }
    }

    // 2. Auto-complete confirmed bookings whose tour end_date has passed
    const completedRes = await client.query(
      `UPDATE bookings b
       SET status = 'completed'
       FROM tour_schedules s
       WHERE b.schedule_id = s.id
         AND b.status = 'confirmed'
         AND s.end_date < CURRENT_DATE
       RETURNING b.id`
    );

    await client.query('COMMIT');
    return {
      expired_pending_count: expiredRes.rows.length,
      restored_seats: restoredSeats,
      completed_count: completedRes.rows.length,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.getReceipt = async (bookingId, requester) => {
  const { rows } = await db.query(
    `SELECT b.id, b.user_id, b.guests, b.total_price, b.status, b.created_at,
            u.full_name AS tourist_name,
            u.email AS tourist_email,
            u.phone AS tourist_phone,
            s.id AS schedule_id,
            s.start_date,
            s.end_date,
            p.id AS package_id,
            p.title AS package_title,
            p.description AS package_description,
            p.price AS unit_price,
            p.duration_days,
            p.difficulty,
            d.name AS destination_name,
            d.region AS destination_region,
            d.country AS destination_country,
            gu.full_name AS guide_name,
            gu.email AS guide_email,
            g.languages AS guide_languages,
            pay.id AS payment_id,
            pay.amount AS paid_amount,
            pay.method AS payment_method,
            pay.status AS payment_status,
            pay.transaction_ref,
            pay.paid_at
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     JOIN tour_schedules s ON s.id = b.schedule_id
     JOIN tour_packages p ON p.id = s.package_id
     JOIN destinations d ON d.id = p.destination_id
     LEFT JOIN guides g ON g.id = s.guide_id
     LEFT JOIN users gu ON gu.id = g.user_id
     LEFT JOIN LATERAL (
       SELECT id, amount, method, status, transaction_ref, paid_at
       FROM payments
       WHERE booking_id = b.id
       ORDER BY id DESC
       LIMIT 1
     ) pay ON true
     WHERE b.id = $1`,
    [bookingId]
  );

  const receipt = rows[0];
  if (!receipt) {
    throw new AppError('Booking not found', 404);
  }

  if (requester.role !== 'admin' && receipt.user_id !== requester.id) {
    throw new AppError('Access denied', 403);
  }

  return receipt;
};

