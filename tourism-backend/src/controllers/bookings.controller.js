const bookingsService = require('../services/bookings.service');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  const booking = await bookingsService.createBooking(
    req.user.id,
    Number(req.body.schedule_id),
    Number(req.body.guests)
  );
  res.status(201).json(booking);
});

exports.listMy = asyncHandler(async (req, res) => {
  const bookings = await bookingsService.listMyBookings(req.user.id);
  res.json(bookings);
});

exports.listAll = asyncHandler(async (req, res) => {
  const bookings = await bookingsService.listAllBookings(req.query);
  res.json(bookings);
});

exports.cancel = asyncHandler(async (req, res) => {
  const booking = await bookingsService.cancelBooking(Number(req.params.id), req.user);
  res.json(booking);
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const booking = await bookingsService.updateStatus(
    Number(req.params.id),
    req.body.status,
    req.user
  );
  res.json(booking);
});

exports.getReceipt = asyncHandler(async (req, res) => {
  const receipt = await bookingsService.getReceipt(Number(req.params.id), req.user);
  res.json(receipt);
});

