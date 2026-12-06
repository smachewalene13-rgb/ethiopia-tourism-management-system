const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const db = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const uploadsDir = path.resolve(__dirname, '../uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientUrl, credentials: false }));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(uploadsDir));

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.nodeEnv === 'test',
    message: { message: 'Too many API requests, please try again later.' },
  })
);

// Health check verifying Express + PostgreSQL connectivity
app.get('/api/health', async (req, res, next) => {
  try {
    const result = await db.query('SELECT NOW() AS db_time, current_database() AS database');
    res.json({
      status: 'ok',
      database: result.rows[0].database,
      dbTime: result.rows[0].db_time,
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/destinations', require('./routes/destinations.routes'));
app.use('/api/packages', require('./routes/packages.routes'));
app.use('/api/schedules', require('./routes/schedules.routes'));
app.use('/api/bookings', require('./routes/bookings.routes'));
app.use('/api/payments', require('./routes/payments.routes'));
app.use('/api/reviews', require('./routes/reviews.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api/hotels', require('./routes/hotels.routes'));
app.use('/api/transport', require('./routes/transport.routes'));
app.use('/api/notifications', require('./routes/notifications.routes'));
app.use('/api/uploads', require('./routes/uploads.routes'));
app.use('/api/wishlist', require('./routes/wishlist.routes'));
app.use('/api/custom-requests', require('./routes/customRequests.routes'));

// 404 fallback for unmatched routes
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use(errorHandler);

module.exports = app;
