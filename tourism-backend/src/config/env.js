const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  databaseSsl: process.env.DATABASE_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  pendingBookingTtlHours: Math.max(1, Number(process.env.PENDING_BOOKING_TTL_HOURS) || 24),
  maintenanceIntervalMinutes: Math.max(1, Number(process.env.MAINTENANCE_INTERVAL_MINUTES) || 15),
  appPublicUrl: process.env.APP_PUBLIC_URL || 'http://localhost:5000',
  chapaSecretKey: process.env.CHAPA_SECRET_KEY || '',
  chapaWebhookSecret: process.env.CHAPA_WEBHOOK_SECRET || '',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'Ethiopia Tours <no-reply@ethiopiatours.local>',
  smsWebhookUrl: process.env.SMS_WEBHOOK_URL || '',
  smsWebhookToken: process.env.SMS_WEBHOOK_TOKEN || '',
};

if (!env.databaseUrl) {
  throw new Error('Missing required environment variable: DATABASE_URL');
}

if (!env.jwtSecret || env.jwtSecret.length < 16) {
  throw new Error('JWT_SECRET must be set and at least 16 characters long');
}

module.exports = env;
