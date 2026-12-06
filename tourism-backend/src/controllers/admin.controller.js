const adminService = require('../services/admin.service');
const bookingsService = require('../services/bookings.service');
const asyncHandler = require('../utils/asyncHandler');

exports.stats = asyncHandler(async (req, res) => {
  const data = await adminService.getStats();
  res.json(data);
});

exports.listUsers = asyncHandler(async (req, res) => {
  const users = await adminService.listUsers();
  res.json(users);
});

exports.updateUserRole = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserRole(Number(req.params.id), req.body);
  res.json(user);
});

exports.runMaintenance = asyncHandler(async (req, res) => {
  const ttl = req.body?.pending_ttl_hours ? Number(req.body.pending_ttl_hours) : undefined;
  const result = await bookingsService.runBookingLifecycleMaintenance(
    ttl ? { pendingTtlHours: ttl } : undefined
  );
  res.json(result);
});

exports.exportBookingsCsv = asyncHandler(async (req, res) => {
  const csv = await adminService.exportBookingsCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="ethiopia-tours-bookings.csv"');
  res.send(csv);
});

exports.exportPaymentsCsv = asyncHandler(async (req, res) => {
  const csv = await adminService.exportPaymentsCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="ethiopia-tours-payments.csv"');
  res.send(csv);
});
