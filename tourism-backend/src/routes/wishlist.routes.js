const express = require('express');
const { body, param } = require('express-validator');
const controller = require('../controllers/wishlist.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/my', verifyToken, requireRole('tourist'), controller.listMy);

router.post(
  '/toggle',
  verifyToken,
  requireRole('tourist'),
  body('item_type').isIn(['package', 'hotel']).withMessage('item_type must be package or hotel'),
  body('item_id').isInt({ min: 1 }).withMessage('Valid item_id is required'),
  validate,
  controller.toggle
);

router.delete(
  '/:item_type/:item_id',
  verifyToken,
  requireRole('tourist'),
  param('item_type').isIn(['package', 'hotel']),
  param('item_id').isInt({ min: 1 }),
  validate,
  controller.remove
);

module.exports = router;
