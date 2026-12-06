const db = require('../config/db');
const AppError = require('../utils/AppError');

exports.list = async ({ package_id, upcoming } = {}) => {
  const conditions = [];
  const params = [];

  if (package_id) {
    params.push(Number(package_id));
    conditions.push(`s.package_id = $${params.length}`);
  }

  if (upcoming === 'true') {
    conditions.push('s.start_date > CURRENT_DATE');
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT s.*,
            p.title AS package_title,
            p.price AS package_price,
            p.duration_days,
            d.name AS destination_name,
            d.country AS destination_country,
            u.full_name AS guide_name,
            g.languages AS guide_languages
     FROM tour_schedules s
     JOIN tour_packages p ON p.id = s.package_id
     JOIN destinations d ON d.id = p.destination_id
     LEFT JOIN guides g ON g.id = s.guide_id
     LEFT JOIN users u ON u.id = g.user_id
     ${whereClause}
     ORDER BY s.start_date ASC`,
    params
  );

  return rows;
};

exports.listGuides = async () => {
  const { rows } = await db.query(
    `SELECT g.id, g.user_id, u.full_name, u.email, u.phone, g.bio, g.languages
     FROM guides g
     JOIN users u ON u.id = g.user_id
     ORDER BY u.full_name ASC`
  );
  return rows;
};

exports.listAssignedForGuide = async (userId) => {
  const { rows } = await db.query(
    `SELECT s.*,
            p.title AS package_title,
            p.duration_days,
            d.name AS destination_name,
            d.country AS destination_country,
            COALESCE(SUM(b.guests) FILTER (WHERE b.status IN ('pending', 'confirmed', 'completed')), 0)::int AS booked_guests
     FROM tour_schedules s
     JOIN guides g ON g.id = s.guide_id
     JOIN tour_packages p ON p.id = s.package_id
     JOIN destinations d ON d.id = p.destination_id
     LEFT JOIN bookings b ON b.schedule_id = s.id
     WHERE g.user_id = $1
     GROUP BY s.id, p.id, d.id
     ORDER BY s.start_date ASC`,
    [userId]
  );

  return rows;
};

exports.getScheduleGuests = async (scheduleId, requester) => {
  const { rows: schedRows } = await db.query(
    `SELECT s.id, s.start_date, s.end_date, p.title AS package_title, g.user_id AS guide_user_id
     FROM tour_schedules s
     JOIN tour_packages p ON p.id = s.package_id
     LEFT JOIN guides g ON g.id = s.guide_id
     WHERE s.id = $1`,
    [scheduleId]
  );

  const schedule = schedRows[0];
  if (!schedule) {
    throw new AppError('Schedule not found', 404);
  }

  if (requester.role === 'guide' && schedule.guide_user_id !== requester.id) {
    throw new AppError('Access denied for unassigned schedule', 403);
  }

  const { rows: guests } = await db.query(
    `SELECT b.id AS booking_id, b.guests, b.status, b.created_at,
            u.id AS user_id, u.full_name, u.email, u.phone
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     WHERE b.schedule_id = $1 AND b.status <> 'cancelled'
     ORDER BY b.created_at ASC`,
    [scheduleId]
  );

  return { schedule, guests };
};

exports.create = async ({ package_id, guide_id, start_date, end_date, available_seats }) => {
  const pkg = await db.query('SELECT id FROM tour_packages WHERE id = $1', [package_id]);
  if (!pkg.rows[0]) {
    throw new AppError('Tour package not found', 404);
  }

  if (guide_id) {
    const guide = await db.query('SELECT id FROM guides WHERE id = $1', [guide_id]);
    if (!guide.rows[0]) {
      throw new AppError('Guide not found', 404);
    }
  }

  if (new Date(end_date) < new Date(start_date)) {
    throw new AppError('end_date must be on or after start_date', 400);
  }

  const { rows } = await db.query(
    `INSERT INTO tour_schedules (package_id, guide_id, start_date, end_date, available_seats)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [package_id, guide_id || null, start_date, end_date, available_seats]
  );

  return rows[0];
};

exports.update = async (id, data) => {
  const { rows: existing } = await db.query('SELECT * FROM tour_schedules WHERE id = $1', [id]);
  if (!existing[0]) {
    throw new AppError('Schedule not found', 404);
  }

  const current = existing[0];
  const nextStart = data.start_date !== undefined ? data.start_date : current.start_date;
  const nextEnd = data.end_date !== undefined ? data.end_date : current.end_date;

  if (new Date(nextEnd) < new Date(nextStart)) {
    throw new AppError('end_date must be on or after start_date', 400);
  }

  if (data.guide_id) {
    const guide = await db.query('SELECT id FROM guides WHERE id = $1', [data.guide_id]);
    if (!guide.rows[0]) {
      throw new AppError('Guide not found', 404);
    }
  }

  const { rows } = await db.query(
    `UPDATE tour_schedules
     SET package_id = $1,
         guide_id = $2,
         start_date = $3,
         end_date = $4,
         available_seats = $5
     WHERE id = $6
     RETURNING *`,
    [
      data.package_id !== undefined ? data.package_id : current.package_id,
      data.guide_id !== undefined ? (data.guide_id || null) : current.guide_id,
      nextStart,
      nextEnd,
      data.available_seats !== undefined ? data.available_seats : current.available_seats,
      id,
    ]
  );

  return rows[0];
};

exports.remove = async (id) => {
  const existingBookings = await db.query(
    'SELECT id FROM bookings WHERE schedule_id = $1 LIMIT 1',
    [id]
  );
  if (existingBookings.rows.length > 0) {
    throw new AppError('Cannot delete schedule with existing bookings', 409);
  }

  const { rows } = await db.query('DELETE FROM tour_schedules WHERE id = $1 RETURNING id', [id]);
  if (!rows[0]) {
    throw new AppError('Schedule not found', 404);
  }
  return rows[0];
};
