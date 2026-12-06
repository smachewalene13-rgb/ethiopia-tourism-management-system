const schedulesService = require('../services/schedules.service');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const schedules = await schedulesService.list(req.query);
  res.json(schedules);
});

exports.listGuides = asyncHandler(async (req, res) => {
  const guides = await schedulesService.listGuides();
  res.json(guides);
});

exports.listAssigned = asyncHandler(async (req, res) => {
  const schedules = await schedulesService.listAssignedForGuide(req.user.id);
  res.json(schedules);
});

exports.getGuests = asyncHandler(async (req, res) => {
  const data = await schedulesService.getScheduleGuests(Number(req.params.id), req.user);
  res.json(data);
});

exports.create = asyncHandler(async (req, res) => {
  const schedule = await schedulesService.create(req.body);
  res.status(201).json(schedule);
});

exports.update = asyncHandler(async (req, res) => {
  const schedule = await schedulesService.update(Number(req.params.id), req.body);
  res.json(schedule);
});

exports.remove = asyncHandler(async (req, res) => {
  const deleted = await schedulesService.remove(Number(req.params.id));
  res.json({ message: 'Schedule deleted', deleted });
});
