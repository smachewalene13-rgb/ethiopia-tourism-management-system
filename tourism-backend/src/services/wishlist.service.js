const db = require('../config/db');
const AppError = require('../utils/AppError');

async function ensureItemExists(itemType, itemId) {
  const table = itemType === 'hotel' ? 'hotels' : 'tour_packages';
  const { rows } = await db.query(`SELECT id FROM ${table} WHERE id = $1`, [itemId]);
  if (!rows[0]) {
    throw new AppError(`${itemType === 'hotel' ? 'Hotel' : 'Tour package'} not found`, 404);
  }
}

exports.listMyWishlist = async (userId) => {
  const { rows: packageRows } = await db.query(
    `SELECT w.id AS wishlist_id,
            w.item_type,
            w.item_id,
            w.created_at AS saved_at,
            p.title,
            p.description,
            p.price,
            p.duration_days,
            p.difficulty,
            d.name AS destination_name,
            d.country AS destination_country,
            d.image_url
     FROM wishlist_items w
     JOIN tour_packages p ON p.id = w.item_id
     JOIN destinations d ON d.id = p.destination_id
     WHERE w.user_id = $1 AND w.item_type = 'package'
     ORDER BY w.created_at DESC`,
    [userId]
  );

  const { rows: hotelRows } = await db.query(
    `SELECT w.id AS wishlist_id,
            w.item_type,
            w.item_id,
            w.created_at AS saved_at,
            h.name AS title,
            h.description,
            h.price_per_night AS price,
            h.star_rating,
            h.address,
            d.name AS destination_name,
            d.country AS destination_country,
            h.image_url
     FROM wishlist_items w
     JOIN hotels h ON h.id = w.item_id
     JOIN destinations d ON d.id = h.destination_id
     WHERE w.user_id = $1 AND w.item_type = 'hotel'
     ORDER BY w.created_at DESC`,
    [userId]
  );

  const items = [...packageRows, ...hotelRows].sort(
    (a, b) => new Date(b.saved_at) - new Date(a.saved_at)
  );

  return {
    items,
    ids: {
      package: packageRows.map((r) => r.item_id),
      hotel: hotelRows.map((r) => r.item_id),
    },
  };
};

exports.toggleWishlist = async (userId, { item_type, item_id }) => {
  await ensureItemExists(item_type, item_id);

  const deleted = await db.query(
    `DELETE FROM wishlist_items
     WHERE user_id = $1 AND item_type = $2 AND item_id = $3
     RETURNING id`,
    [userId, item_type, item_id]
  );

  if (deleted.rows[0]) {
    return { saved: false, item_type, item_id };
  }

  await db.query(
    `INSERT INTO wishlist_items (user_id, item_type, item_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_type, item_id) DO NOTHING`,
    [userId, item_type, item_id]
  );

  return { saved: true, item_type, item_id };
};

exports.removeWishlistItem = async (userId, itemType, itemId) => {
  const { rows } = await db.query(
    `DELETE FROM wishlist_items
     WHERE user_id = $1 AND item_type = $2 AND item_id = $3
     RETURNING id`,
    [userId, itemType, itemId]
  );

  if (!rows[0]) {
    throw new AppError('Saved wishlist item not found', 404);
  }
  return { removed: true, item_type: itemType, item_id: itemId };
};
