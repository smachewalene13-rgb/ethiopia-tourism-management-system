const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/reviews.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/',
  query('package_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
  validate,
  controller.list
);

router.post(
  '/',
  verifyToken,
  requireRole('tourist'),
  body('package_id').isInt({ min: 1 }).withMessage('Valid package_id is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }),
  validate,
  controller.create
);

router.delete(
  '/:id',
  verifyToken,
  requireRole('tourist', 'admin'),
  param('id').isInt({ min: 1 }).withMessage('Valid review id is required'),
  validate,
  controller.remove
);

module.exports = router;
