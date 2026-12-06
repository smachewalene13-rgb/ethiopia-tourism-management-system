const db = require('../config/db');
const AppError = require('../utils/AppError');
const { notifyUser } = require('./notifications.service');

exports.createRequest = async (userId, data) => {
  if (data.destination_id) {
    const dest = await db.query('SELECT id FROM destinations WHERE id = $1', [data.destination_id]);
    if (!dest.rows[0]) {
      throw new AppError('Selected destination not found', 404);
    }
  }

  const dateCheck = await db.query('SELECT (CURRENT_DATE > $1::date) AS is_past', [
    data.preferred_start,
  ]);
  if (dateCheck.rows[0]?.is_past) {
    throw new AppError('preferred_start cannot be in the past', 400);
  }

  const { rows } = await db.query(
    `INSERT INTO custom_tour_requests
       (user_id, destination_id, title, preferred_start, duration_days, guests, budget_etb, interests, notes, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'submitted')
     RETURNING *`,
    [
      userId,
      data.destination_id || null,
      data.title.trim(),
      data.preferred_start,
      data.duration_days,
      data.guests,
      data.budget_etb,
      data.interests ? data.interests.trim() : null,
      data.notes ? data.notes.trim() : null,
    ]
  );

  const created = rows[0];
  await notifyUser({
    userId,
    category: 'booking',
    subject: `Custom Tour Request #${created.id} Received`,
    message: `We received your private trip request "${created.title}" for ${created.guests} guest(s) starting ${String(created.preferred_start).slice(0, 10)} (Target budget: ${Number(created.budget_etb).toFixed(2)} ETB).`,
    metadata: { custom_request_id: created.id },
  });

  return created;
};

exports.listMyRequests = async (userId) => {
  const { rows } = await db.query(
    `SELECT cr.*, d.name AS destination_name, d.region AS destination_region
     FROM custom_tour_requests cr
     LEFT JOIN destinations d ON d.id = cr.destination_id
     WHERE cr.user_id = $1
     ORDER BY cr.created_at DESC`,
    [userId]
  );
  return rows;
};

exports.listAllAdmin = async ({ status } = {}) => {
  const conditions = [];
  const params = [];
  if (status) {
    params.push(status);
    conditions.push(`cr.status = $${params.length}`);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT cr.*,
            u.full_name AS tourist_name,
            u.email AS tourist_email,
            u.phone AS tourist_phone,
            d.name AS destination_name
     FROM custom_tour_requests cr
     JOIN users u ON u.id = cr.user_id
     LEFT JOIN destinations d ON d.id = cr.destination_id
     ${whereClause}
     ORDER BY cr.created_at DESC`,
    params
  );
  return rows;
};

exports.respondAdmin = async (requestId, { status, admin_quote_etb, admin_response }) => {
  const { rows: existingRows } = await db.query(
    'SELECT * FROM custom_tour_requests WHERE id = $1',
    [requestId]
  );
  const current = existingRows[0];
  if (!current) {
    throw new AppError('Custom tour request not found', 404);
  }

  const nextQuote =
    admin_quote_etb !== undefined && admin_quote_etb !== ''
      ? Number(admin_quote_etb)
      : current.admin_quote_etb;

  const { rows } = await db.query(
    `UPDATE custom_tour_requests
     SET status = $1,
         admin_quote_etb = $2,
         admin_response = $3,
         responded_at = now()
     WHERE id = $4
     RETURNING *`,
    [
      status,
      nextQuote,
      admin_response !== undefined ? admin_response.trim() : current.admin_response,
      requestId,
    ]
  );

  const updated = rows[0];
  await notifyUser({
    userId: updated.user_id,
    category: 'booking',
    subject: `Custom Tour #${updated.id} Update (${updated.status.toUpperCase()})`,
    message: updated.admin_quote_etb
      ? `Your private trip "${updated.title}" has been ${updated.status} with a quote of ${Number(updated.admin_quote_etb).toFixed(2)} ETB. ${updated.admin_response || ''}`.trim()
      : `Your private trip "${updated.title}" status is now ${updated.status}. ${updated.admin_response || ''}`.trim(),
    metadata: { custom_request_id: updated.id, status: updated.status },
  });

  return updated;
};

exports.touristDecision = async (requestId, userId, { action }) => {
  const { rows } = await db.query('SELECT * FROM custom_tour_requests WHERE id = $1', [requestId]);
  const reqRow = rows[0];
  if (!reqRow) {
    throw new AppError('Custom tour request not found', 404);
  }
  if (reqRow.user_id !== userId) {
    throw new AppError('Access denied', 403);
  }
  if (reqRow.status !== 'quoted') {
    throw new AppError('Only quoted custom tour requests can be accepted or declined', 409);
  }

  const updated = await db.query(
    `UPDATE custom_tour_requests SET status = $1 WHERE id = $2 RETURNING *`,
    [action, requestId]
  );

  await notifyUser({
    userId,
    category: 'booking',
    subject: `Private Tour Quote ${action === 'accepted' ? 'Accepted' : 'Declined'} (#${requestId})`,
    message:
      action === 'accepted'
        ? `You accepted the custom itinerary quote (${Number(reqRow.admin_quote_etb || reqRow.budget_etb).toFixed(2)} ETB) for "${reqRow.title}".`
        : `You declined the quote for "${reqRow.title}".`,
    metadata: { custom_request_id: requestId, status: action },
  });

  return updated.rows[0];
};
