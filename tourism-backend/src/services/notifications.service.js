const db = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');

let nodemailer = null;
try {
  // Optional SMTP transport when nodemailer is installed
  nodemailer = require('nodemailer');
} catch {
  nodemailer = null;
}

let smtpTransporter = null;
function getTransporter() {
  if (!smtpTransporter && nodemailer && env.smtpHost && env.smtpUser) {
    smtpTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return smtpTransporter;
}

async function dispatchEmail(recipient, subject, message) {
  const transporter = getTransporter();
  if (!transporter) {
    return 'logged';
  }
  try {
    await transporter.sendMail({
      from: env.smtpFrom,
      to: recipient,
      subject,
      text: message,
    });
    return 'sent';
  } catch (err) {
    console.error('SMTP delivery error:', err.message);
    return 'failed';
  }
}

async function dispatchSms(phone, message) {
  if (!env.smsWebhookUrl) {
    return 'logged';
  }
  try {
    const res = await fetch(env.smsWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.smsWebhookToken ? { Authorization: `Bearer ${env.smsWebhookToken}` } : {}),
      },
      body: JSON.stringify({ to: phone, message }),
    });
    return res.ok ? 'sent' : 'failed';
  } catch (err) {
    console.error('SMS webhook delivery error:', err.message);
    return 'failed';
  }
}

/**
 * Dispatches Email and optional SMS notifications and persists an inbox/audit log row.
 * Never throws when called as a non-blocking lifecycle hook.
 */
exports.notifyUser = async ({
  userId,
  category = 'booking',
  subject,
  message,
  channels = ['email', 'sms'],
  phoneOverride,
  metadata = {},
}) => {
  try {
    const { rows } = await db.query(
      'SELECT id, full_name, email, phone FROM users WHERE id = $1',
      [userId]
    );
    const user = rows[0];
    if (!user) return [];

    const created = [];
    const targetPhone = phoneOverride || user.phone;

    if (channels.includes('email') && user.email) {
      const deliveryStatus = await dispatchEmail(user.email, subject, message);
      const res = await db.query(
        `INSERT INTO notifications
           (user_id, channel, category, recipient, subject, message, delivery_status, is_read, metadata)
         VALUES ($1, 'email', $2, $3, $4, $5, $6, false, $7::jsonb)
         RETURNING *`,
        [user.id, category, user.email, subject, message, deliveryStatus, JSON.stringify(metadata)]
      );
      created.push(res.rows[0]);
    }

    if (channels.includes('sms') && targetPhone) {
      const smsText = `${subject}: ${message}`.slice(0, 320);
      const deliveryStatus = await dispatchSms(targetPhone, smsText);
      const emailSent = channels.includes('email') && Boolean(user.email);
      const res = await db.query(
        `INSERT INTO notifications
           (user_id, channel, category, recipient, subject, message, delivery_status, is_read, metadata)
         VALUES ($1, 'sms', $2, $3, $4, $5, $6, $7, $8::jsonb)
         RETURNING *`,
        [
          user.id,
          category,
          targetPhone,
          subject,
          smsText,
          deliveryStatus,
          emailSent,
          JSON.stringify(metadata),
        ]
      );
      created.push(res.rows[0]);
    }

    return created;
  } catch (err) {
    console.error('Notification dispatch failed:', err.message);
    return [];
  }
};

exports.listMyNotifications = async (userId, { channel, limit = 50 } = {}) => {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const params = [userId];
  let channelFilter = '';

  if (channel) {
    params.push(channel);
    channelFilter = `AND channel = $${params.length}`;
  }

  const countRes = await db.query(
    `SELECT COUNT(*)::int AS unread_count
     FROM notifications
     WHERE user_id = $1 AND is_read = false`,
    [userId]
  );

  params.push(safeLimit);
  const { rows } = await db.query(
    `SELECT *
     FROM notifications
     WHERE user_id = $1 ${channelFilter}
     ORDER BY created_at DESC, id DESC
     LIMIT $${params.length}`,
    params
  );

  return {
    unread_count: countRes.rows[0]?.unread_count || 0,
    items: rows,
  };
};

exports.markRead = async (notificationId, userId) => {
  const { rows } = await db.query(
    `UPDATE notifications
     SET is_read = true
     WHERE id = $1 AND user_id = $2
     RETURNING *`,
    [notificationId, userId]
  );

  if (!rows[0]) {
    throw new AppError('Notification not found', 404);
  }
  return rows[0];
};

exports.markAllRead = async (userId) => {
  const { rowCount } = await db.query(
    `UPDATE notifications
     SET is_read = true
     WHERE user_id = $1 AND is_read = false`,
    [userId]
  );
  return { updated_count: rowCount };
};

exports.listAllAdmin = async ({ channel, category, limit = 100 } = {}) => {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
  const conditions = [];
  const params = [];

  if (channel) {
    params.push(channel);
    conditions.push(`n.channel = $${params.length}`);
  }
  if (category) {
    params.push(category);
    conditions.push(`n.category = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(safeLimit);

  const { rows } = await db.query(
    `SELECT n.*, u.full_name AS user_name, u.email AS user_email
     FROM notifications n
     JOIN users u ON u.id = n.user_id
     ${whereClause}
     ORDER BY n.created_at DESC, n.id DESC
     LIMIT $${params.length}`,
    params
  );
  return rows;
};

exports.sendAdminAlert = async ({ user_id, subject, message, channels }) => {
  const userCheck = await db.query('SELECT id FROM users WHERE id = $1', [user_id]);
  if (!userCheck.rows[0]) {
    throw new AppError('Recipient user not found', 404);
  }

  const validChannels = Array.isArray(channels) && channels.length ? channels : ['email', 'sms'];
  const created = await exports.notifyUser({
    userId: user_id,
    category: 'admin',
    subject: subject.trim(),
    message: message.trim(),
    channels: validChannels,
    metadata: { manual: true },
  });

  return created;
};
