const db = require('../config/db');
const AppError = require('../utils/AppError');

exports.list = async ({ destination, q, min, max, difficulty, duration, includeInactive } = {}) => {
  const conditions = [];
  const params = [];

  if (includeInactive !== 'true') {
    conditions.push('p.is_active = true');
  }

  if (destination) {
    if (/^\d+$/.test(String(destination).trim())) {
      params.push(Number(destination));
      conditions.push(`p.destination_id = $${params.length}`);
    } else {
      params.push(`%${String(destination).trim()}%`);
      conditions.push(`(d.name ILIKE $${params.length} OR d.country ILIKE $${params.length})`);
    }
  }

  if (q) {
    params.push(`%${q.trim()}%`);
    conditions.push(
      `(p.title ILIKE $${params.length} OR COALESCE(p.description, '') ILIKE $${params.length} OR d.name ILIKE $${params.length} OR d.country ILIKE $${params.length})`
    );
  }

  if (min !== undefined && min !== '') {
    params.push(Number(min));
    conditions.push(`p.price >= $${params.length}`);
  }

  if (max !== undefined && max !== '') {
    params.push(Number(max));
    conditions.push(`p.price <= $${params.length}`);
  }

  if (difficulty) {
    params.push(difficulty.trim().toLowerCase());
    conditions.push(`LOWER(p.difficulty) = $${params.length}`);
  }

  if (duration === 'short') {
    conditions.push('p.duration_days <= 3');
  } else if (duration === 'medium') {
    conditions.push('p.duration_days BETWEEN 4 AND 5');
  } else if (duration === 'long') {
    conditions.push('p.duration_days >= 6');
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT p.*,
            d.name AS destination_name,
            d.country AS destination_country,
            d.region AS destination_region,
            d.image_url AS destination_image,
            COALESCE(rev.avg_rating, 0)::float AS avg_rating,
            COALESCE(rev.review_count, 0)::int AS review_count,
            sched.next_departure,
            COALESCE(sched.upcoming_seats, 0)::int AS upcoming_seats
     FROM tour_packages p
     JOIN destinations d ON d.id = p.destination_id
     LEFT JOIN (
       SELECT package_id,
              ROUND(AVG(rating)::numeric, 1) AS avg_rating,
              COUNT(*)::int AS review_count
       FROM reviews
       GROUP BY package_id
     ) rev ON rev.package_id = p.id
     LEFT JOIN (
       SELECT package_id,
              MIN(start_date) FILTER (WHERE start_date > CURRENT_DATE AND available_seats > 0) AS next_departure,
              SUM(available_seats) FILTER (WHERE start_date > CURRENT_DATE) AS upcoming_seats
       FROM tour_schedules
       GROUP BY package_id
     ) sched ON sched.package_id = p.id
     ${whereClause}
     ORDER BY p.id ASC`,
    params
  );

  return rows;
};

exports.getById = async (id) => {
  const { rows } = await db.query(
    `SELECT p.*,
            d.name AS destination_name,
            d.country AS destination_country,
            d.region AS destination_region,
            d.description AS destination_description,
            d.image_url AS destination_image,
            COALESCE(ROUND(AVG(r.rating)::numeric, 1), 0)::float AS avg_rating,
            COUNT(DISTINCT r.id)::int AS review_count
     FROM tour_packages p
     JOIN destinations d ON d.id = p.destination_id
     LEFT JOIN reviews r ON r.package_id = p.id
     WHERE p.id = $1
     GROUP BY p.id, d.id`,
    [id]
  );

  const pkg = rows[0];
  if (!pkg) {
    throw new AppError('Tour package not found', 404);
  }

  const schedulesRes = await db.query(
    `SELECT s.*,
            u.full_name AS guide_name,
            g.languages AS guide_languages
     FROM tour_schedules s
     LEFT JOIN guides g ON g.id = s.guide_id
     LEFT JOIN users u ON u.id = g.user_id
     WHERE s.package_id = $1
     ORDER BY s.start_date ASC`,
    [id]
  );

  const reviewsRes = await db.query(
    `SELECT r.id, r.user_id, r.package_id, r.rating, r.comment, r.created_at,
            u.full_name AS reviewer_name
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.package_id = $1
     ORDER BY r.created_at DESC`,
    [id]
  );

  return {
    ...pkg,
    schedules: schedulesRes.rows,
    reviews: reviewsRes.rows,
  };
};

exports.create = async (data) => {
  const dest = await db.query('SELECT id FROM destinations WHERE id = $1', [data.destination_id]);
  if (!dest.rows[0]) {
    throw new AppError('Destination not found', 404);
  }

  const { rows } = await db.query(
    `INSERT INTO tour_packages
       (destination_id, title, description, price, duration_days, max_group_size, difficulty, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      data.destination_id,
      data.title.trim(),
      data.description ? data.description.trim() : null,
      data.price,
      data.duration_days,
      data.max_group_size ?? 20,
      data.difficulty ? data.difficulty.trim().toLowerCase() : 'easy',
      data.is_active !== undefined ? Boolean(data.is_active) : true,
    ]
  );

  return rows[0];
};

exports.update = async (id, data) => {
  const { rows: existing } = await db.query('SELECT * FROM tour_packages WHERE id = $1', [id]);
  if (!existing[0]) {
    throw new AppError('Tour package not found', 404);
  }

  const current = existing[0];

  if (data.destination_id !== undefined) {
    const dest = await db.query('SELECT id FROM destinations WHERE id = $1', [data.destination_id]);
    if (!dest.rows[0]) {
      throw new AppError('Destination not found', 404);
    }
  }

  const { rows } = await db.query(
    `UPDATE tour_packages
     SET destination_id = $1,
         title = $2,
         description = $3,
         price = $4,
         duration_days = $5,
         max_group_size = $6,
         difficulty = $7,
         is_active = $8
     WHERE id = $9
     RETURNING *`,
    [
      data.destination_id !== undefined ? data.destination_id : current.destination_id,
      data.title !== undefined ? data.title.trim() : current.title,
      data.description !== undefined
        ? (data.description ? data.description.trim() : null)
        : current.description,
      data.price !== undefined ? data.price : current.price,
      data.duration_days !== undefined ? data.duration_days : current.duration_days,
      data.max_group_size !== undefined ? data.max_group_size : current.max_group_size,
      data.difficulty !== undefined
        ? data.difficulty.trim().toLowerCase()
        : current.difficulty,
      data.is_active !== undefined ? Boolean(data.is_active) : current.is_active,
      id,
    ]
  );

  return rows[0];
};

exports.remove = async (id) => {
  const { rows } = await db.query('DELETE FROM tour_packages WHERE id = $1 RETURNING id, title', [id]);
  if (!rows[0]) {
    throw new AppError('Tour package not found', 404);
  }
  return rows[0];
};
