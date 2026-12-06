const db = require('../config/db');
const AppError = require('../utils/AppError');

exports.getStats = async () => {
  const { rows: summaryRows } = await db.query(`
    SELECT
      (SELECT COUNT(*)::int FROM users WHERE role = 'tourist') AS tourists,
      (SELECT COUNT(*)::int FROM guides) AS guides,
      (SELECT COUNT(*)::int FROM destinations) AS destinations,
      (SELECT COUNT(*)::int FROM tour_packages WHERE is_active = true) AS active_packages,
      (SELECT COUNT(*)::int FROM bookings WHERE status = 'pending') AS pending_bookings,
      (SELECT COUNT(*)::int FROM bookings WHERE status = 'confirmed') AS confirmed_bookings,
      (SELECT COUNT(*)::int FROM bookings WHERE status = 'completed') AS completed_bookings,
      (SELECT COUNT(*)::int FROM bookings WHERE status = 'cancelled') AS cancelled_bookings,
      (SELECT COALESCE(SUM(amount), 0)::float FROM payments WHERE status = 'paid') AS revenue,
      (SELECT COUNT(*)::int FROM hotel_bookings WHERE status IN ('confirmed', 'completed')) AS hotel_bookings_count,
      (SELECT COALESCE(SUM(total_price), 0)::float FROM hotel_bookings WHERE status IN ('confirmed', 'completed')) AS hotel_revenue,
      (SELECT COUNT(*)::int FROM transport_bookings WHERE status IN ('confirmed', 'completed')) AS transport_bookings_count,
      (SELECT COALESCE(SUM(total_price), 0)::float FROM transport_bookings WHERE status IN ('confirmed', 'completed')) AS transport_revenue
  `);

  const { rows: recentBookings } = await db.query(`
    SELECT b.id, b.guests, b.total_price, b.status, b.created_at,
           u.full_name AS tourist_name,
           u.email AS tourist_email,
           p.title AS package_title,
           s.start_date
    FROM bookings b
    JOIN users u ON u.id = b.user_id
    JOIN tour_schedules s ON s.id = b.schedule_id
    JOIN tour_packages p ON p.id = s.package_id
    ORDER BY b.created_at DESC
    LIMIT 10
  `);

  const { rows: monthlyRevenue } = await db.query(`
    WITH months AS (
      SELECT generate_series(
        date_trunc('month', CURRENT_DATE) - INTERVAL '5 months',
        date_trunc('month', CURRENT_DATE),
        INTERVAL '1 month'
      ) AS month_start
    )
    SELECT
      to_char(m.month_start, 'YYYY-MM') AS month,
      to_char(m.month_start, 'Mon YY') AS label,
      COALESCE(SUM(CASE WHEN pay.status = 'paid' THEN pay.amount ELSE 0 END), 0)::float AS revenue,
      COUNT(DISTINCT b.id)::int AS bookings_count
    FROM months m
    LEFT JOIN bookings b
      ON date_trunc('month', b.created_at) = m.month_start
      AND b.status <> 'cancelled'
    LEFT JOIN payments pay
      ON pay.booking_id = b.id AND pay.status = 'paid'
    GROUP BY m.month_start
    ORDER BY m.month_start ASC
  `);

  const { rows: topPackages } = await db.query(`
    SELECT
      p.id,
      p.title,
      d.name AS destination_name,
      COUNT(b.id) FILTER (WHERE b.status <> 'cancelled')::int AS bookings_count,
      COALESCE(SUM(b.total_price) FILTER (WHERE b.status IN ('confirmed', 'completed')), 0)::float AS revenue
    FROM tour_packages p
    JOIN destinations d ON d.id = p.destination_id
    LEFT JOIN tour_schedules s ON s.package_id = p.id
    LEFT JOIN bookings b ON b.schedule_id = s.id
    GROUP BY p.id, p.title, d.name
    ORDER BY revenue DESC, bookings_count DESC, p.id ASC
    LIMIT 5
  `);

  const { rows: revenueByMethod } = await db.query(`
    SELECT
      method,
      COUNT(*)::int AS count,
      COALESCE(SUM(amount), 0)::float AS total
    FROM payments
    WHERE status = 'paid'
    GROUP BY method
    ORDER BY total DESC
  `);

  return {
    totals: summaryRows[0],
    recent_bookings: recentBookings,
    monthly_revenue: monthlyRevenue,
    top_packages: topPackages,
    revenue_by_method: revenueByMethod,
  };
};

function escapeCsv(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const lines = [headers.map(escapeCsv).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsv).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

exports.exportBookingsCsv = async () => {
  const { rows } = await db.query(`
    SELECT b.id,
           u.full_name AS tourist_name,
           u.email AS tourist_email,
           u.phone AS tourist_phone,
           p.title AS package_title,
           d.name AS destination_name,
           s.start_date,
           s.end_date,
           b.guests,
           b.total_price,
           b.status,
           COALESCE(pay.status::text, 'unpaid') AS payment_status,
           COALESCE(pay.method, '') AS payment_method,
           COALESCE(pay.transaction_ref, '') AS transaction_ref,
           b.created_at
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
    ORDER BY b.created_at DESC
  `);

  return toCsv(
    [
      'Booking ID',
      'Tourist Name',
      'Tourist Email',
      'Phone',
      'Package',
      'Destination',
      'Start Date',
      'End Date',
      'Guests',
      'Total (ETB)',
      'Booking Status',
      'Payment Status',
      'Payment Method',
      'Transaction Ref',
      'Booked At',
    ],
    rows.map((r) => [
      r.id,
      r.tourist_name,
      r.tourist_email,
      r.tourist_phone || '',
      r.package_title,
      r.destination_name,
      String(r.start_date).slice(0, 10),
      String(r.end_date).slice(0, 10),
      r.guests,
      Number(r.total_price).toFixed(2),
      r.status,
      r.payment_status,
      r.payment_method,
      r.transaction_ref,
      new Date(r.created_at).toISOString(),
    ])
  );
};

exports.exportPaymentsCsv = async () => {
  const { rows } = await db.query(`
    SELECT pay.id,
           pay.booking_id,
           u.full_name AS tourist_name,
           u.email AS tourist_email,
           p.title AS package_title,
           pay.method,
           pay.amount,
           pay.status,
           COALESCE(pay.transaction_ref, '') AS transaction_ref,
           pay.paid_at
    FROM payments pay
    JOIN bookings b ON b.id = pay.booking_id
    JOIN users u ON u.id = b.user_id
    JOIN tour_schedules s ON s.id = b.schedule_id
    JOIN tour_packages p ON p.id = s.package_id
    ORDER BY pay.id DESC
  `);

  return toCsv(
    [
      'Payment ID',
      'Booking ID',
      'Tourist Name',
      'Tourist Email',
      'Tour Package',
      'Method',
      'Amount (ETB)',
      'Status',
      'Transaction Ref',
      'Paid At',
    ],
    rows.map((r) => [
      r.id,
      r.booking_id,
      r.tourist_name,
      r.tourist_email,
      r.package_title,
      r.method,
      Number(r.amount).toFixed(2),
      r.status,
      r.transaction_ref,
      r.paid_at ? new Date(r.paid_at).toISOString() : '',
    ])
  );
};

exports.listUsers = async () => {
  const { rows } = await db.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.created_at,
            g.id AS guide_id, g.languages, g.bio
     FROM users u
     LEFT JOIN guides g ON g.user_id = u.id
     ORDER BY u.id ASC`
  );
  return rows;
};

exports.updateUserRole = async (userId, { role, bio, languages }) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, full_name, email, phone, role, created_at',
      [role, userId]
    );

    if (!rows[0]) {
      throw new AppError('User not found', 404);
    }

    if (role === 'guide') {
      await client.query(
        `INSERT INTO guides (user_id, bio, languages)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE
         SET bio = COALESCE(EXCLUDED.bio, guides.bio),
             languages = COALESCE(EXCLUDED.languages, guides.languages)`,
        [userId, bio || null, languages || null]
      );
    }

    await client.query('COMMIT');
    return rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
