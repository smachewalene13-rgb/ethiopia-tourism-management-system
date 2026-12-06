const env = require('../config/env');

/**
 * Central Express error handler. Never leaks raw SQL errors or stack traces to clients.
 */
// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, next) => {
  if (env.nodeEnv !== 'production') {
    console.error(err);
  } else {
    console.error(err.message);
  }

  let status = err.status || 500;
  let message = err.status ? err.message : 'Internal server error';

  // Map common PostgreSQL constraint/input errors safely without exposing internals
  if (!err.status && err.code) {
    if (err.code === '23505') {
      status = 409;
      message = 'Resource already exists';
    } else if (err.code === '23503') {
      status = 400;
      message = 'Invalid reference to a related record';
    } else if (err.code === '23514' || err.code === '22P02') {
      status = 400;
      message = 'Invalid input data';
    }
  }

  const payload = { message };
  if (err.details) {
    payload.errors = err.details;
  }

  res.status(status).json(payload);
};
