const db = require('../config/db');
const AppError = require('../utils/AppError');
const { notifyUser } = require('./notifications.service');

exports.list = async ({ destination, q, min, max, stars, includeInactive } = {}) => {
  const conditions = [];
  const params = [];

  if (includeInactive !== 'true') {
    conditions.push('h.is_active = true');
  }

  if (destination) {
    if (/^\d+$/.test(String(destination).trim())) {
      params.push(Number(destination));
      conditions.push(`h.destination_id = $${params.length}`);
    } else {
      params.push(`%${String(destination).trim()}%`);
      conditions.push(`(d.name ILIKE $${params.length} OR d.country ILIKE $${params.length})`);
    }
  }

  if (q) {
    params.push(`%${q.trim()}%`);
    conditions.push(
      `(h.name ILIKE $${params.length} OR COALESCE(h.description, '') ILIKE $${params.length} OR COALESCE(h.amenities, '') ILIKE $${params.length} OR d.name ILIKE $${params.length})`
    );
  }

  if (min !== undefined && min !== '') {
    params.push(Number(min));
    conditions.push(`h.price_per_night >= $${params.length}`);
  }

  if (max !== undefined && max !== '') {
    params.push(Number(max));
    conditions.push(`h.price_per_night <= $${params.length}`);
  }

  if (stars !== undefined && stars !== '') {
    params.push(Number(stars));
    conditions.push(`h.star_rating >= $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT h.*,
            d.name AS destination_name,
            d.country AS destination_country,
            d.region AS destination_region
     FROM hotels h
     JOIN destinations d ON d.id = h.destination_id
     ${whereClause}
     ORDER BY h.star_rating DESC, h.id ASC`,
    params
  );

  return rows;
};

exports.getById = async (id) => {
  const { rows } = await db.query(
    `SELECT h.*,
            d.name AS destination_name,
            d.country AS destination_country,
            d.region AS destination_region,
            d.description AS destination_description
     FROM hotels h
     JOIN destinations d ON d.id = h.destination_id
     WHERE h.id = $1`,
    [id]
  );

  if (!rows[0]) {
    throw new AppError('Hotel not found', 404);
  }

  return rows[0];
};

exports.create = async (data) => {
  const dest = await db.query('SELECT id FROM destinations WHERE id = $1', [data.destination_id]);
  if (!dest.rows[0]) {
    throw new AppError('Destination not found', 404);
  }

  const { rows } = await db.query(
    `INSERT INTO hotels
       (destination_id, name, description, address, star_rating, price_per_night, total_rooms, amenities, image_url, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      data.destination_id,
      data.name.trim(),
      data.description ? data.description.trim() : null,
      data.address ? data.address.trim() : null,
      data.star_rating ?? 4,
      data.price_per_night,
      data.total_rooms ?? 10,
      data.amenities ? data.amenities.trim() : null,
      data.image_url ? data.image_url.trim() : null,
      data.is_active !== undefined ? Boolean(data.is_active) : true,
    ]
  );

  return rows[0];
};

exports.update = async (id, data) => {
  const { rows: existing } = await db.query('SELECT * FROM hotels WHERE id = $1', [id]);
  const current = existing[0];
  if (!current) {
    throw new AppError('Hotel not found', 404);
  }

  if (data.destination_id !== undefined) {
    const dest = await db.query('SELECT id FROM destinations WHERE id = $1', [data.destination_id]);
    if (!dest.rows[0]) {
      throw new AppError('Destination not found', 404);
    }
  }

  const { rows } = await db.query(
    `UPDATE hotels
     SET destination_id = $1,
         name = $2,
         description = $3,
         address = $4,
         star_rating = $5,
         price_per_night = $6,
         total_rooms = $7,
         amenities = $8,
         image_url = $9,
         is_active = $10
     WHERE id = $11
     RETURNING *`,
    [
      data.destination_id !== undefined ? data.destination_id : current.destination_id,
      data.name !== undefined ? data.name.trim() : current.name,
      data.description !== undefined
        ? (data.description ? data.description.trim() : null)
        : current.description,
      data.address !== undefined ? (data.address ? data.address.trim() : null) : current.address,
      data.star_rating !== undefined ? data.star_rating : current.star_rating,
      data.price_per_night !== undefined ? data.price_per_night : current.price_per_night,
      data.total_rooms !== undefined ? data.total_rooms : current.total_rooms,
      data.amenities !== undefined
        ? (data.amenities ? data.amenities.trim() : null)
        : current.amenities,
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
  const { rows } = await db.query('DELETE FROM hotels WHERE id = $1 RETURNING id, name', [id]);
  if (!rows[0]) {
    throw new AppError('Hotel not found', 404);
  }
  return rows[0];
};

/**
 * Books hotel rooms inside a transaction locking the hotel row to prevent overlapping overbooking.
 */
exports.createBooking = async (userId, { hotel_id, check_in, check_out, rooms, guests }) => {
  const start = new Date(check_in);
  const end = new Date(check_out);
  const nights = Math.round((end - start) / 86400000);

  if (!Number.isFinite(nights) || nights <= 0) {
    throw new AppError('check_out must be after check_in', 400);
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows: hotelRows } = await client.query(
      `SELECT *, (CURRENT_DATE > $2::date) AS past_checkin
       FROM hotels
       WHERE id = $1 AND is_active = true
       FOR UPDATE`,
      [hotel_id, check_in]
    );

    const hotel = hotelRows[0];
    if (!hotel) {
      throw new AppError('Hotel not available', 404);
    }

    if (hotel.past_checkin) {
      throw new AppError('check_in date cannot be in the past', 400);
    }

    const overlapRes = await client.query(
      `SELECT COALESCE(SUM(rooms), 0)::int AS booked_rooms
       FROM hotel_bookings
       WHERE hotel_id = $1
         AND status IN ('pending', 'confirmed')
         AND check_in < $3::date
         AND check_out > $2::date`,
      [hotel_id, check_in, check_out]
    );

    const availableRooms = hotel.total_rooms - overlapRes.rows[0].booked_rooms;
    if (availableRooms < rooms) {
      throw new AppError(
        `Not enough rooms available for those dates (${Math.max(0, availableRooms)} left)`,
        409
      );
    }

    const totalPrice = Number(hotel.price_per_night) * nights * rooms;

    const { rows: created } = await client.query(
      `INSERT INTO hotel_bookings (user_id, hotel_id, check_in, check_out, rooms, guests, total_price, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       RETURNING *`,
      [userId, hotel_id, check_in, check_out, rooms, guests, totalPrice]
    );

    await client.query('COMMIT');

    await notifyUser({
      userId,
      category: 'hotel',
      subject: `Hotel Stay #${created[0].id} Reserved (${hotel.name})`,
      message: `Your stay at ${hotel.name} (${check_in} to ${check_out}, ${rooms} room(s)) is pending payment of ${totalPrice.toFixed(2)} ETB.`,
      metadata: { hotel_booking_id: created[0].id },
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
    `SELECT hb.*,
            h.name AS hotel_name,
            h.star_rating,
            h.address,
            h.image_url AS hotel_image,
            d.name AS destination_name,
            d.country AS destination_country
     FROM hotel_bookings hb
     JOIN hotels h ON h.id = hb.hotel_id
     JOIN destinations d ON d.id = h.destination_id
     WHERE hb.user_id = $1
     ORDER BY hb.created_at DESC`,
    [userId]
  );
  return rows;
};

exports.listAllBookings = async ({ status } = {}) => {
  const conditions = [];
  const params = [];
  if (status) {
    params.push(status);
    conditions.push(`hb.status = $${params.length}`);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT hb.*,
            u.full_name AS tourist_name,
            u.email AS tourist_email,
            h.name AS hotel_name,
            d.name AS destination_name
     FROM hotel_bookings hb
     JOIN users u ON u.id = hb.user_id
     JOIN hotels h ON h.id = hb.hotel_id
     JOIN destinations d ON d.id = h.destination_id
     ${whereClause}
     ORDER BY hb.created_at DESC`,
    params
  );
  return rows;
};

exports.payBooking = async (bookingId, userId) => {
  const { rows } = await db.query(
    `UPDATE hotel_bookings
     SET status = 'confirmed'
     WHERE id = $1 AND user_id = $2 AND status = 'pending'
     RETURNING *`,
    [bookingId, userId]
  );

  if (!rows[0]) {
    const check = await db.query('SELECT id, user_id, status FROM hotel_bookings WHERE id = $1', [
      bookingId,
    ]);
    if (!check.rows[0]) throw new AppError('Hotel booking not found', 404);
    if (check.rows[0].user_id !== userId) throw new AppError('Access denied', 403);
    throw new AppError(`Cannot pay for a hotel booking with status '${check.rows[0].status}'`, 409);
  }

  await notifyUser({
    userId: rows[0].user_id,
    category: 'payment',
    subject: `Hotel Stay #${rows[0].id} Confirmed`,
    message: `Payment of ${Number(rows[0].total_price).toFixed(2)} ETB confirmed for your hotel stay #${rows[0].id}.`,
    metadata: { hotel_booking_id: rows[0].id },
  });

  return rows[0];
};

exports.cancelBooking = async (bookingId, requester) => {
  const { rows } = await db.query(
    `SELECT *, (check_in <= CURRENT_DATE) AS has_checked_in
     FROM hotel_bookings
     WHERE id = $1`,
    [bookingId]
  );

  const booking = rows[0];
  if (!booking) throw new AppError('Hotel booking not found', 404);
  if (requester.role !== 'admin' && booking.user_id !== requester.id) {
    throw new AppError('Access denied', 403);
  }
  if (booking.status === 'cancelled') {
    throw new AppError('Hotel booking is already cancelled', 409);
  }
  if (booking.status === 'completed') {
    throw new AppError('Completed stays cannot be cancelled', 409);
  }
  if (booking.has_checked_in && requester.role !== 'admin') {
    throw new AppError('Cannot cancel on or after check-in date', 409);
  }

  const updated = await db.query(
    `UPDATE hotel_bookings SET status = 'cancelled' WHERE id = $1 RETURNING *`,
    [bookingId]
  );

  await notifyUser({
    userId: updated.rows[0].user_id,
    category: 'cancellation',
    subject: `Hotel Stay #${updated.rows[0].id} Cancelled`,
    message: `Your hotel stay #${updated.rows[0].id} (${Number(updated.rows[0].total_price).toFixed(2)} ETB) has been cancelled.`,
    metadata: { hotel_booking_id: updated.rows[0].id },
  });

  return updated.rows[0];
};

exports.updateBookingStatus = async (bookingId, nextStatus, adminUser) => {
  if (nextStatus === 'cancelled') {
    return exports.cancelBooking(bookingId, adminUser);
  }

  const { rows } = await db.query('SELECT * FROM hotel_bookings WHERE id = $1', [bookingId]);
  const booking = rows[0];
  if (!booking) throw new AppError('Hotel booking not found', 404);

  const allowed = {
    pending: ['confirmed'],
    confirmed: ['completed'],
    completed: [],
    cancelled: [],
  };

  if (!allowed[booking.status]?.includes(nextStatus)) {
    throw new AppError(
      `Cannot transition hotel booking from '${booking.status}' to '${nextStatus}'`,
      409
    );
  }

  const updated = await db.query(
    'UPDATE hotel_bookings SET status = $1 WHERE id = $2 RETURNING *',
    [nextStatus, bookingId]
  );
  return updated.rows[0];
};
