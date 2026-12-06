const env = require('./config/env');
const app = require('./app');
const db = require('./config/db');
const bookingsService = require('./services/bookings.service');

let maintenanceTimer = null;

const runMaintenanceSafely = async () => {
  try {
    const summary = await bookingsService.runBookingLifecycleMaintenance();
    if (summary.expired_pending_count > 0 || summary.completed_count > 0) {
      console.log('Booking lifecycle maintenance:', summary);
    }
  } catch (err) {
    console.error('Booking lifecycle maintenance failed:', err.message);
  }
};

const server = app.listen(env.port, () => {
  console.log(`TMS API listening on http://localhost:${env.port}`);
  if (env.nodeEnv !== 'test') {
    runMaintenanceSafely();
    maintenanceTimer = setInterval(
      runMaintenanceSafely,
      env.maintenanceIntervalMinutes * 60 * 1000
    );
    maintenanceTimer.unref();
  }
});

const shutdown = async (signal) => {
  console.log(`${signal} received. Closing server...`);
  if (maintenanceTimer) {
    clearInterval(maintenanceTimer);
  }
  server.close(async () => {
    await db.pool.end();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
