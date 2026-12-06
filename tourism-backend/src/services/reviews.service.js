const db = require('../config/db');
const AppError = require('../utils/AppError');

exports.list = async ({ package_id } = {}) => {
  const conditions = [];
  const params = [];

  if (package_id) {
    params.push(Number(package_id));
    conditions.push(`r.package_id = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT r.*,
            u.full_name AS reviewer_name,
            p.title AS package_title
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     JOIN tour_packages p ON p.id = r.package_id
     ${whereClause}
     ORDER BY r.created_at DESC`,
    params
  );

  return rows;
};

exports.create = async (userId, { package_id, rating, comment }) => {
  const pkg = await db.query('SELECT id FROM tour_packages WHERE id = $1', [package_id]);
  if (!pkg.rows[0]) {
    throw new AppError('Tour package not found', 404);
  }

  const completed = await db.query(
    `SELECT b.id
     FROM bookings b
     JOIN tour_schedules s ON s.id = b.schedule_id
     WHERE b.user_id = $1
       AND s.package_id = $2
       AND (b.status = 'completed' OR (b.status = 'confirmed' AND s.end_date < CURRENT_DATE))
     LIMIT 1`,
    [userId, package_id]
  );

  if (!completed.rows[0]) {
    throw new AppError('You can only review a tour package after completing it', 403);
  }

  const existing = await db.query(
    'SELECT id FROM reviews WHERE user_id = $1 AND package_id = $2',
    [userId, package_id]
  );
  if (existing.rows[0]) {
    throw new AppError('You have already reviewed this tour package', 409);
  }

  const { rows } = await db.query(
    `INSERT INTO reviews (user_id, package_id, rating, comment)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [userId, package_id, rating, comment ? comment.trim() : null]
  );

  return rows[0];
};

exports.remove = async (id, requester) => {
  const { rows: existing } = await db.query('SELECT * FROM reviews WHERE id = $1', [id]);
  const review = existing[0];
  if (!review) {
    throw new AppError('Review not found', 404);
  }

  if (requester.role !== 'admin' && review.user_id !== requester.id) {
    throw new AppError('Access denied', 403);
  }

  await db.query('DELETE FROM reviews WHERE id = $1', [id]);
  return { id: review.id };
};
