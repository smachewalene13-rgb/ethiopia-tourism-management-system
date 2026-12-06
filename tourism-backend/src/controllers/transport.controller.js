const transportService = require('../services/transport.service');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const routes = await transportService.list(req.query);
  res.json(routes);
});

exports.getById = asyncHandler(async (req, res) => {
  const route = await transportService.getById(Number(req.params.id));
  res.json(route);
});

exports.create = asyncHandler(async (req, res) => {
  const route = await transportService.create(req.body);
  res.status(201).json(route);
});

exports.update = asyncHandler(async (req, res) => {
  const route = await transportService.update(Number(req.params.id), req.body);
  res.json(route);
});

exports.remove = asyncHandler(async (req, res) => {
  const deleted = await transportService.remove(Number(req.params.id));
  res.json({ message: 'Transport route deleted', deleted });
});

exports.createBooking = asyncHandler(async (req, res) => {
  const booking = await transportService.createBooking(req.user.id, {
    route_id: Number(req.body.route_id),
    travel_date: req.body.travel_date,
    passengers: Number(req.body.passengers),
    pickup_location: req.body.pickup_location,
  });
  res.status(201).json(booking);
});

exports.listMyBookings = asyncHandler(async (req, res) => {
  const list = await transportService.listMyBookings(req.user.id);
  res.json(list);
});

exports.listAllBookings = asyncHandler(async (req, res) => {
  const list = await transportService.listAllBookings(req.query);
  res.json(list);
});

exports.payBooking = asyncHandler(async (req, res) => {
  const updated = await transportService.payBooking(Number(req.params.id), req.user.id);
  res.json(updated);
});

exports.cancelBooking = asyncHandler(async (req, res) => {
  const updated = await transportService.cancelBooking(Number(req.params.id), req.user);
  res.json(updated);
});

exports.updateBookingStatus = asyncHandler(async (req, res) => {
  const updated = await transportService.updateBookingStatus(
    Number(req.params.id),
    req.body.status,
    req.user
  );
  res.json(updated);
});
