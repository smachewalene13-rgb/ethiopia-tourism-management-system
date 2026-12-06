const db = require('../config/db');
const AppError = require('../utils/AppError');
const { notifyUser } = require('./notifications.service');

exports.list = async ({ destination, q, vehicle_type, max, includeInactive } = {}) => {
  const conditions = [];
  const params = [];

  if (includeInactive !== 'true') {
    conditions.push('tr.is_active = true');
  }

  if (destination) {
    if (/^\d+$/.test(String(destination).trim())) {
      params.push(Number(destination));
      conditions.push(`tr.destination_id = $${params.length}`);
    } else {
      params.push(`%${String(destination).trim()}%`);
      conditions.push(`(d.name ILIKE $${params.length} OR d.country ILIKE $${params.length})`);
    }
  }

  if (q) {
    params.push(`%${q.trim()}%`);
    conditions.push(
      `(tr.title ILIKE $${params.length} OR tr.origin ILIKE $${params.length} OR tr.dropoff ILIKE $${params.length} OR COALESCE(tr.description, '') ILIKE $${params.length} OR d.name ILIKE $${params.length})`
    );
  }

  if (vehicle_type) {
    params.push(vehicle_type.trim());
    conditions.push(`LOWER(tr.vehicle_type) = LOWER($${params.length})`);
  }

  if (max !== undefined && max !== '') {
    params.push(Number(max));
    conditions.push(`tr.price <= $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT tr.*,
            d.name AS destination_name,
            d.country AS destination_country,
            d.region AS destination_region
     FROM transport_routes tr
     JOIN destinations d ON d.id = tr.destination_id
     ${whereClause}
     ORDER BY tr.id ASC`,
    params
  );

  return rows;
};

exports.getById = async (id) => {
  const { rows } = await db.query(
    `SELECT tr.*,
            d.name AS destination_name,
            d.country AS destination_country,
            d.region AS destination_region
     FROM transport_routes tr
     JOIN destinations d ON d.id = tr.destination_id
     WHERE tr.id = $1`,
    [id]
  );

  if (!rows[0]) {
    throw new AppError('Transport route not found', 404);
  }
  return rows[0];
};

exports.create = async (data) => {
  const dest = await db.query('SELECT id FROM destinations WHERE id = $1', [data.destination_id]);
  if (!dest.rows[0]) {
    throw new AppError('Destination not found', 404);
  }

  const { rows } = await db.query(
    `INSERT INTO transport_routes
       (destination_id, title, vehicle_type, origin, dropoff, price, capacity, departure_time, description, image_url, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      data.destination_id,
      data.title.trim(),
      data.vehicle_type.trim(),
      data.origin.trim(),
      data.dropoff.trim(),
      data.price,
      data.capacity ?? 6,
      data.departure_time ? data.departure_time.trim() : null,
      data.description ? data.description.trim() : null,
      data.image_url ? data.image_url.trim() : null,
      data.is_active !== undefined ? Boolean(data.is_active) : true,
    ]
  );
  return rows[0];
};

exports.update = async (id, data) => {
  const { rows: existing } = await db.query('SELECT * FROM transport_routes WHERE id = $1', [id]);
  const current = existing[0];
  if (!current) {
    throw new AppError('Transport route not found', 404);
  }

  if (data.destination_id !== undefined) {
    const dest = await db.query('SELECT id FROM destinations WHERE id = $1', [data.destination_id]);
    if (!dest.rows[0]) {
      throw new AppError('Destination not found', 404);
    }
  }

  const { rows } = await db.query(
    `UPDATE transport_routes
     SET destination_id = $1,
         title = $2,
         vehicle_type = $3,
         origin = $4,
         dropoff = $5,
         price = $6,
         capacity = $7,
         departure_time = $8,
         description = $9,
         image_url = $10,
         is_active = $11
     WHERE id = $12
     RETURNING *`,
    [
      data.destination_id !== undefined ? data.destination_id : current.destination_id,
      data.title !== undefined ? data.title.trim() : current.title,
      data.vehicle_type !== undefined ? data.vehicle_type.trim() : current.vehicle_type,
      data.origin !== undefined ? data.origin.trim() : current.origin,
      data.dropoff !== undefined ? data.dropoff.trim() : current.dropoff,
      data.price !== undefined ? data.price : current.price,
      data.capacity !== undefined ? data.capacity : current.capacity,
      data.departure_time !== undefined
        ? (data.departure_time ? data.departure_time.trim() : null)
        : current.departure_time,
      data.description !== undefined
        ? (data.description ? data.description.trim() : null)
        : current.description,
      data.image_url !== undefined
        ? (data.image_url ? data.image_url.trim() : null)
        : current.image_url,
      data.is_active !== undefined ? Boolean(data.is_active) : current.is_active,
      id,
    ]
  );

  return rows[0];
};

exports.remove = async (id) => {
  const { rows } = await db.query(
    'DELETE FROM transport_routes WHERE id = $1 RETURNING id, title',
    [id]
  );
  if (!rows[0]) {
    throw new AppError('Transport route not found', 404);
  }
  return rows[0];
};

/**
 * Reserves passenger seats on a transport route for a travel_date inside a row-locked transaction.
 */
exports.createBooking = async (userId, { route_id, travel_date, passengers, pickup_location }) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows: routeRows } = await client.query(
      `SELECT *, (CURRENT_DATE > $2::date) AS past_date
       FROM transport_routes
       WHERE id = $1 AND is_active = true
       FOR UPDATE`,
      [route_id, travel_date]
    );

    const route = routeRows[0];
    if (!route) {
      throw new AppError('Transport route not available', 404);
    }

    if (route.past_date) {
      throw new AppError('travel_date cannot be in the past', 400);
    }

    const bookedRes = await client.query(
      `SELECT COALESCE(SUM(passengers), 0)::int AS booked_seats
       FROM transport_bookings
       WHERE route_id = $1
         AND travel_date = $2::date
         AND status IN ('pending', 'confirmed')`,
      [route_id, travel_date]
    );

    const available = route.capacity - bookedRes.rows[0].booked_seats;
    if (available < passengers) {
      throw new AppError(
        `Not enough seats available on that date (${Math.max(0, available)} left)`,
        409
      );
    }

    const totalPrice = Number(route.price) * passengers;

    const { rows: created } = await client.query(
      `INSERT INTO transport_bookings (user_id, route_id, travel_date, passengers, pickup_location, total_price, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending')
       RETURNING *`,
      [
        userId,
        route_id,
        travel_date,
        passengers,
        pickup_location ? pickup_location.trim() : null,
        totalPrice,
      ]
    );

    await client.query('COMMIT');

    await notifyUser({
      userId,
      category: 'transport',
      subject: `Transfer #${created[0].id} Reserved (${route.title})`,
      message: `Your transfer on ${travel_date} for ${passengers} passenger(s) (${route.origin} -> ${route.dropoff}) is pending payment of ${totalPrice.toFixed(2)} ETB.`,
      metadata: { transport_booking_id: created[0].id },
    });

    return created[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.listMyBookings = async (userId) => {
  const { rows } = await db.query(
    `SELECT tb.*,
            tr.title AS route_title,
            tr.vehicle_type,
            tr.origin,
            tr.dropoff,
            tr.departure_time,
            tr.image_url AS route_image,
            d.name AS destination_name,
            d.country AS destination_country
     FROM transport_bookings tb
     JOIN transport_routes tr ON tr.id = tb.route_id
     JOIN destinations d ON d.id = tr.destination_id
     WHERE tb.user_id = $1
     ORDER BY tb.created_at DESC`,
    [userId]
  );
  return rows;
};

exports.listAllBookings = async ({ status } = {}) => {
  const conditions = [];
  const params = [];
  if (status) {
    params.push(status);
    conditions.push(`tb.status = $${params.length}`);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT tb.*,
            u.full_name AS tourist_name,
            u.email AS tourist_email,
            tr.title AS route_title,
            tr.vehicle_type,
            tr.origin,
            tr.dropoff,
            d.name AS destination_name
     FROM transport_bookings tb
     JOIN users u ON u.id = tb.user_id
     JOIN transport_routes tr ON tr.id = tb.route_id
     JOIN destinations d ON d.id = tr.destination_id
     ${whereClause}
     ORDER BY tb.created_at DESC`,
    params
  );
  return rows;
};

exports.payBooking = async (bookingId, userId) => {
  const { rows } = await db.query(
    `UPDATE transport_bookings
     SET status = 'confirmed'
     WHERE id = $1 AND user_id = $2 AND status = 'pending'
     RETURNING *`,
    [bookingId, userId]
  );

  if (!rows[0]) {
    const check = await db.query('SELECT id, user_id, status FROM transport_bookings WHERE id = $1', [
      bookingId,
    ]);
    if (!check.rows[0]) throw new AppError('Transport booking not found', 404);
    if (check.rows[0].user_id !== userId) throw new AppError('Access denied', 403);
    throw new AppError(
      `Cannot pay for a transport booking with status '${check.rows[0].status}'`,
      409
    );
  }
  await notifyUser({
    userId: rows[0].user_id,
    category: 'payment',
    subject: `Transfer #${rows[0].id} Confirmed`,
    message: `Payment of ${Number(rows[0].total_price).toFixed(2)} ETB confirmed for your transfer on ${String(rows[0].travel_date).slice(0, 10)}.`,
    metadata: { transport_booking_id: rows[0].id },
  });

  return rows[0];
};

exports.cancelBooking = async (bookingId, requester) => {
  const { rows } = await db.query(
    `SELECT *, (travel_date <= CURRENT_DATE) AS has_departed
     FROM transport_bookings
     WHERE id = $1`,
    [bookingId]
  );

  const booking = rows[0];
  if (!booking) throw new AppError('Transport booking not found', 404);
  if (requester.role !== 'admin' && booking.user_id !== requester.id) {
    throw new AppError('Access denied', 403);
  }
  if (booking.status === 'cancelled') {
    throw new AppError('Transport booking is already cancelled', 409);
  }
  if (booking.status === 'completed') {
    throw new AppError('Completed transfers cannot be cancelled', 409);
  }
  if (booking.has_departed && requester.role !== 'admin') {
    throw new AppError('Cannot cancel on or after travel date', 409);
  }

  const updated = await db.query(
    `UPDATE transport_bookings SET status = 'cancelled' WHERE id = $1 RETURNING *`,
    [bookingId]
  );

  await notifyUser({
    userId: updated.rows[0].user_id,
    category: 'cancellation',
    subject: `Transfer #${updated.rows[0].id} Cancelled`,
    message: `Your transport transfer #${updated.rows[0].id} (${Number(updated.rows[0].total_price).toFixed(2)} ETB) has been cancelled.`,
    metadata: { transport_booking_id: updated.rows[0].id },
  });

  return updated.rows[0];
};

exports.updateBookingStatus = async (bookingId, nextStatus, adminUser) => {
  if (nextStatus === 'cancelled') {
    return exports.cancelBooking(bookingId, adminUser);
  }

  const { rows } = await db.query('SELECT * FROM transport_bookings WHERE id = $1', [bookingId]);
  const booking = rows[0];
  if (!booking) throw new AppError('Transport booking not found', 404);

  const allowed = {
    pending: ['confirmed'],
    confirmed: ['completed'],
    completed: [],
    cancelled: [],
  };

  if (!allowed[booking.status]?.includes(nextStatus)) {
    throw new AppError(
      `Cannot transition transport booking from '${booking.status}' to '${nextStatus}'`,
      409
    );
  }

  const updated = await db.query(
    'UPDATE transport_bookings SET status = $1 WHERE id = $2 RETURNING *',
    [nextStatus, bookingId]
  );
  return updated.rows[0];
};
