const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { notifyUser } = require('./notifications.service');

const SALT_ROUNDS = 10;

const hashResetToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

const sanitizeUser = (user) => ({
  id: user.id,
  full_name: user.full_name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  created_at: user.created_at,
});

exports.register = async ({ full_name, email, password, phone }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await db.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (existing.rows.length > 0) {
    throw new AppError('Email already registered', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const { rows } = await db.query(
    `INSERT INTO users (full_name, email, password_hash, phone, role)
     VALUES ($1, $2, $3, $4, 'tourist')
     RETURNING id, full_name, email, phone, role, created_at`,
    [full_name.trim(), normalizedEmail, passwordHash, phone ? phone.trim() : null]
  );

  const user = sanitizeUser(rows[0]);
  const token = signToken(user);
  return { token, user };
};

exports.login = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [normalizedEmail]);
  const user = rows[0];

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.password_hash) {
    throw new AppError(
      'This account uses Google Sign-In. Please continue with Google or reset your password.',
      401
    );
  }
  if (!(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError('Invalid email or password', 401);
  }

  const safeUser = sanitizeUser(user);
  const token = signToken(safeUser);
  return { token, user: safeUser };
};

exports.googleSignIn = async ({ id_token, email, full_name, google_sub }) => {
  let verifiedEmail = '';
  let verifiedName = '';
  let verifiedSub = '';

  if (id_token) {
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(id_token)}`
    );
    const tokenData = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || !tokenData.email || String(tokenData.email_verified) !== 'true') {
      throw new AppError('Invalid or unverified Google token', 401);
    }
    if (env.googleClientId && tokenData.aud !== env.googleClientId) {
      throw new AppError('Google token audience mismatch', 401);
    }
    verifiedEmail = String(tokenData.email).trim().toLowerCase();
    verifiedName = String(tokenData.name || verifiedEmail.split('@')[0]).trim();
    verifiedSub = String(tokenData.sub || verifiedEmail);
  } else {
    if (env.nodeEnv === 'production' || env.googleClientId) {
      throw new AppError('Google id_token is required', 400);
    }
    if (!email || !String(email).includes('@')) {
      throw new AppError('Valid Google email is required', 400);
    }
    verifiedEmail = String(email).trim().toLowerCase();
    verifiedName = String(full_name || verifiedEmail.split('@')[0]).trim();
    verifiedSub = `sandbox-${String(google_sub || verifiedEmail).trim()}`;
  }

  const { rows } = await db.query(
    'SELECT * FROM users WHERE google_id = $1 OR email = $2 LIMIT 1',
    [verifiedSub, verifiedEmail]
  );
  let user = rows[0];

  if (user) {
    if (user.role !== 'tourist') {
      throw new AppError(
        'Google Sign-In is enabled for tourist accounts only. Please sign in with email and password.',
        403
      );
    }
    if (!user.google_id) {
      const updated = await db.query(
        `UPDATE users SET google_id = $1 WHERE id = $2
         RETURNING id, full_name, email, phone, role, created_at`,
        [verifiedSub, user.id]
      );
      user = updated.rows[0];
    }
  } else {
    const inserted = await db.query(
      `INSERT INTO users (full_name, email, password_hash, google_id, auth_provider, role)
       VALUES ($1, $2, NULL, $3, 'google', 'tourist')
       RETURNING id, full_name, email, phone, role, created_at`,
      [verifiedName, verifiedEmail, verifiedSub]
    );
    user = inserted.rows[0];
  }

  const safeUser = sanitizeUser(user);
  const token = signToken(safeUser);
  return { token, user: safeUser };
};

exports.getProfile = async (userId) => {
  const { rows } = await db.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.created_at,
            g.id AS guide_id, g.bio AS guide_bio, g.languages AS guide_languages
     FROM users u
     LEFT JOIN guides g ON g.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );

  if (!rows[0]) {
    throw new AppError('User not found', 404);
  }

  return rows[0];
};

exports.updateProfile = async (userId, { full_name, phone, bio, languages }) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `UPDATE users
       SET full_name = $1,
           phone = $2
       WHERE id = $3
       RETURNING id, role`,
      [full_name.trim(), phone ? phone.trim() : null, userId]
    );

    if (!rows[0]) {
      throw new AppError('User not found', 404);
    }

    if (rows[0].role === 'guide' && (bio !== undefined || languages !== undefined)) {
      await client.query(
        `INSERT INTO guides (user_id, bio, languages)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE
         SET bio = COALESCE($2, guides.bio),
             languages = COALESCE($3, guides.languages)`,
        [
          userId,
          bio !== undefined ? (bio ? bio.trim() : null) : null,
          languages !== undefined ? (languages ? languages.trim() : null) : null,
        ]
      );
    }

    await client.query('COMMIT');
    return exports.getProfile(userId);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

exports.changePassword = async (userId, { current_password, new_password }) => {
  const { rows } = await db.query('SELECT id, password_hash FROM users WHERE id = $1', [userId]);
  const user = rows[0];
  if (!user) {
    throw new AppError('User not found', 404);
  }
  if (!user.password_hash) {
    throw new AppError(
      'This account uses Google Sign-In and has no password yet. Use Forgot Password to set one.',
      400
    );
  }

  const matches = await bcrypt.compare(current_password, user.password_hash);
  if (!matches) {
    throw new AppError('Current password is incorrect', 401);
  }

  if (current_password === new_password) {
    throw new AppError('New password must be different from your current password', 400);
  }

  const nextHash = await bcrypt.hash(new_password, SALT_ROUNDS);
  await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [nextHash, userId]);

  return { message: 'Password updated successfully' };
};

exports.forgotPassword = async (email) => {
  const normalizedEmail = email.trim().toLowerCase();
  const { rows } = await db.query('SELECT id, email FROM users WHERE email = $1', [normalizedEmail]);
  const user = rows[0];

  const baseResponse = {
    message: 'If an account exists for that email, password reset instructions have been generated.',
  };

  if (!user) {
    return baseResponse;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);

  await db.query('DELETE FROM password_reset_tokens WHERE user_id = $1 AND used_at IS NULL', [
    user.id,
  ]);
  await db.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, now() + INTERVAL '30 minutes')`,
    [user.id, tokenHash]
  );

  const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
  await notifyUser({
    userId: user.id,
    category: 'security',
    subject: 'Password Reset Request',
    message: `A password reset was requested for your account. Use this link within 30 minutes: ${resetUrl}`,
    channels: ['email'],
    metadata: { event: 'forgot_password' },
  });

  // Only expose reset link/token outside production while no SMTP provider is configured
  if (env.nodeEnv !== 'production') {
    return {
      ...baseResponse,
      dev_reset_token: rawToken,
      reset_url: resetUrl,
    };
  }

  return baseResponse;
};

exports.resetPassword = async ({ token, new_password }) => {
  const tokenHash = hashResetToken(token.trim());
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       FOR UPDATE`,
      [tokenHash]
    );

    const record = rows[0];
    if (!record) {
      throw new AppError('Invalid or expired password reset token', 400);
    }

    const nextHash = await bcrypt.hash(new_password, SALT_ROUNDS);
    await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      nextHash,
      record.user_id,
    ]);
    await client.query('UPDATE password_reset_tokens SET used_at = now() WHERE id = $1', [
      record.id,
    ]);

    await client.query('COMMIT');
    return { message: 'Password has been reset successfully. You can now log in.' };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
