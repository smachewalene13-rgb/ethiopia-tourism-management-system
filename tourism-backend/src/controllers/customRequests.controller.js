const customRequestsService = require('../services/customRequests.service');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  const created = await customRequestsService.createRequest(req.user.id, {
    ...req.body,
    destination_id: req.body.destination_id ? Number(req.body.destination_id) : null,
    duration_days: Number(req.body.duration_days),
    guests: Number(req.body.guests),
    budget_etb: Number(req.body.budget_etb),
  });
  res.status(201).json(created);
});

exports.listMy = asyncHandler(async (req, res) => {
  const rows = await customRequestsService.listMyRequests(req.user.id);
  res.json(rows);
});

exports.listAll = asyncHandler(async (req, res) => {
  const rows = await customRequestsService.listAllAdmin(req.query);
  res.json(rows);
});

exports.respond = asyncHandler(async (req, res) => {
  const updated = await customRequestsService.respondAdmin(Number(req.params.id), req.body);
  res.json(updated);
});

exports.decide = asyncHandler(async (req, res) => {
  const updated = await customRequestsService.touristDecision(
    Number(req.params.id),
    req.user.id,
    req.body
  );
  res.json(updated);
});
