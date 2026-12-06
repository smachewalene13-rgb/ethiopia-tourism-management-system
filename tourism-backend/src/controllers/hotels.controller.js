const hotelsService = require('../services/hotels.service');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const hotels = await hotelsService.list(req.query);
  res.json(hotels);
});

exports.getById = asyncHandler(async (req, res) => {
  const hotel = await hotelsService.getById(Number(req.params.id));
  res.json(hotel);
});

exports.create = asyncHandler(async (req, res) => {
  const hotel = await hotelsService.create(req.body);
  res.status(201).json(hotel);
});

exports.update = asyncHandler(async (req, res) => {
  const hotel = await hotelsService.update(Number(req.params.id), req.body);
  res.json(hotel);
});

exports.remove = asyncHandler(async (req, res) => {
  const deleted = await hotelsService.remove(Number(req.params.id));
  res.json({ message: 'Hotel deleted', deleted });
});

exports.createBooking = asyncHandler(async (req, res) => {
  const booking = await hotelsService.createBooking(req.user.id, {
    hotel_id: Number(req.body.hotel_id),
    check_in: req.body.check_in,
    check_out: req.body.check_out,
    rooms: Number(req.body.rooms),
    guests: Number(req.body.guests),
  });
  res.status(201).json(booking);
});

exports.listMyBookings = asyncHandler(async (req, res) => {
  const list = await hotelsService.listMyBookings(req.user.id);
  res.json(list);
});

exports.listAllBookings = asyncHandler(async (req, res) => {
  const list = await hotelsService.listAllBookings(req.query);
  res.json(list);
});

exports.payBooking = asyncHandler(async (req, res) => {
  const updated = await hotelsService.payBooking(Number(req.params.id), req.user.id);
  res.json(updated);
});

exports.cancelBooking = asyncHandler(async (req, res) => {
  const updated = await hotelsService.cancelBooking(Number(req.params.id), req.user);
  res.json(updated);
});

exports.updateBookingStatus = asyncHandler(async (req, res) => {
  const updated = await hotelsService.updateBookingStatus(
    Number(req.params.id),
    req.body.status,
    req.user
  );
  res.json(updated);
});
