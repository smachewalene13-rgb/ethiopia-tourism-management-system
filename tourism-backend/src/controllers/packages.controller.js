const packagesService = require('../services/packages.service');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const packages = await packagesService.list(req.query);
  res.json(packages);
});

exports.getById = asyncHandler(async (req, res) => {
  const pkg = await packagesService.getById(Number(req.params.id));
  res.json(pkg);
});

exports.create = asyncHandler(async (req, res) => {
  const pkg = await packagesService.create(req.body);
  res.status(201).json(pkg);
});

exports.update = asyncHandler(async (req, res) => {
  const pkg = await packagesService.update(Number(req.params.id), req.body);
  res.json(pkg);
});

exports.remove = asyncHandler(async (req, res) => {
  const deleted = await packagesService.remove(Number(req.params.id));
  res.json({ message: 'Tour package deleted', deleted });
});
