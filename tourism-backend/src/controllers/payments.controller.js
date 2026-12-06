const paymentsService = require('../services/payments.service');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  const result = await paymentsService.createPayment(req.user.id, req.body);
  res.status(201).json(result);
});

exports.initiate = asyncHandler(async (req, res) => {
  const result = await paymentsService.initiateGateway(req.user.id, req.body);
  res.status(201).json(result);
});

exports.getByTxRef = asyncHandler(async (req, res) => {
  const result = await paymentsService.getByTxRef(req.params.txRef, req.user);
  res.json(result);
});

exports.verify = asyncHandler(async (req, res) => {
  const result = await paymentsService.verifyGateway(req.params.txRef, req.user, req.body);
  res.json(result);
});

exports.requestOtp = asyncHandler(async (req, res) => {
  const result = await paymentsService.requestTelebirrOtp(req.params.txRef, req.user, req.body);
  res.json(result);
});

exports.requestMobileChallenge = asyncHandler(async (req, res) => {
  const result = await paymentsService.requestMobileChallenge(req.user.id, req.body);
  res.status(201).json(result);
});

exports.verifyMobileChallenge = asyncHandler(async (req, res) => {
  const result = await paymentsService.verifyMobileChallenge(req.user.id, req.body);
  res.json(result);
});

exports.webhook = asyncHandler(async (req, res) => {
  const signature = req.headers['chapa-signature'] || req.headers['x-chapa-signature'];
  const rawBody = JSON.stringify(req.body);
  const result = await paymentsService.handleWebhook(req.body, signature, rawBody);
  res.json(result);
});

exports.listMy = asyncHandler(async (req, res) => {
  const payments = await paymentsService.listMyPayments(req.user.id);
  res.json(payments);
});

exports.listAll = asyncHandler(async (req, res) => {
  const payments = await paymentsService.listAllPayments();
  res.json(payments);
});
