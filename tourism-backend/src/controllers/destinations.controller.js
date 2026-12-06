const destinationsService = require('../services/destinations.service');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const destinations = await destinationsService.list(req.query);
  res.json(destinations);
});

exports.getById = asyncHandler(async (req, res) => {
  const destination = await destinationsService.getById(Number(req.params.id));
  res.json(destination);
});

exports.create = asyncHandler(async (req, res) => {
  const destination = await destinationsService.create(req.body);
  res.status(201).json(destination);
});

exports.update = asyncHandler(async (req, res) => {
  const destination = await destinationsService.update(Number(req.params.id), req.body);
  res.json(destination);
});

exports.remove = asyncHandler(async (req, res) => {
  const deleted = await destinationsService.remove(Number(req.params.id));
  res.json({ message: 'Destination deleted', deleted });
});
