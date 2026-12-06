const db = require('../config/db');
const AppError = require('../utils/AppError');

exports.list = async ({ region, q } = {}) => {
  const conditions = [];
  const params = [];

  if (region) {
    params.push(region.trim());
    conditions.push(`LOWER(d.region) = LOWER($${params.length})`);
  }

  if (q) {
    params.push(`%${q.trim()}%`);
    conditions.push(
      `(d.name ILIKE $${params.length} OR d.country ILIKE $${params.length} OR COALESCE(d.region, '') ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT d.*,
            COUNT(p.id) FILTER (WHERE p.is_active = true)::int AS package_count
     FROM destinations d
     LEFT JOIN tour_packages p ON p.destination_id = d.id
     ${whereClause}
     GROUP BY d.id
     ORDER BY d.id ASC`,
    params
  );

  return rows;
};

exports.getById = async (id) => {
  const { rows } = await db.query('SELECT * FROM destinations WHERE id = $1', [id]);
  const destination = rows[0];

  if (!destination) {
    throw new AppError('Destination not found', 404);
  }

  const packagesRes = await db.query(
    `SELECT p.*,
            COALESCE(ROUND(AVG(r.rating)::numeric, 1), 0)::float AS avg_rating,
            COUNT(DISTINCT r.id)::int AS review_count
     FROM tour_packages p
     LEFT JOIN reviews r ON r.package_id = p.id
     WHERE p.destination_id = $1 AND p.is_active = true
     GROUP BY p.id
     ORDER BY p.id ASC`,
    [id]
  );

  return { ...destination, packages: packagesRes.rows };
};

exports.create = async ({ name, country, region, description, image_url }) => {
  const { rows } = await db.query(
    `INSERT INTO destinations (name, country, region, description, image_url)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      name.trim(),
      country.trim(),
      region ? region.trim() : null,
      description ? description.trim() : null,
      image_url ? image_url.trim() : null,
    ]
  );

  return rows[0];
};

exports.update = async (id, data) => {
  const { rows: existing } = await db.query('SELECT * FROM destinations WHERE id = $1', [id]);
  if (!existing[0]) {
    throw new AppError('Destination not found', 404);
  }

  const current = existing[0];
  const { rows } = await db.query(
    `UPDATE destinations
     SET name = $1,
         country = $2,
         region = $3,
         description = $4,
         image_url = $5
     WHERE id = $6
     RETURNING *`,
    [
      data.name !== undefined ? data.name.trim() : current.name,
      data.country !== undefined ? data.country.trim() : current.country,
      data.region !== undefined ? (data.region ? data.region.trim() : null) : current.region,
      data.description !== undefined
        ? (data.description ? data.description.trim() : null)
        : current.description,
      data.image_url !== undefined
        ? (data.image_url ? data.image_url.trim() : null)
        : current.image_url,
      id,
    ]
  );

  return rows[0];
};

exports.remove = async (id) => {
  const { rows } = await db.query('DELETE FROM destinations WHERE id = $1 RETURNING id, name', [id]);
  if (!rows[0]) {
    throw new AppError('Destination not found', 404);
  }
  return rows[0];
};
