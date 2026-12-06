const reviewsService = require('../services/reviews.service');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const reviews = await reviewsService.list(req.query);
  res.json(reviews);
});

exports.create = asyncHandler(async (req, res) => {
  const review = await reviewsService.create(req.user.id, req.body);
  res.status(201).json(review);
});

exports.remove = asyncHandler(async (req, res) => {
  const deleted = await reviewsService.remove(Number(req.params.id), req.user);
  res.json({ message: 'Review deleted', deleted });
});
