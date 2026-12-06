const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/bookings.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

const idParamValidation = param('id').isInt({ min: 1 }).withMessage('Valid booking id is required');

router.post(
  '/',
  verifyToken,
  requireRole('tourist'),
  body('schedule_id').isInt({ min: 1 }).withMessage('Valid schedule_id is required'),
  body('guests').isInt({ min: 1 }).withMessage('guests must be at least 1'),
  validate,
  controller.create
);

router.get('/my', verifyToken, requireRole('tourist'), controller.listMy);

router.get(
  '/:id/receipt',
  verifyToken,
  requireRole('tourist', 'admin'),
  idParamValidation,
  validate,
  controller.getReceipt
);

router.get(
  '/',
  verifyToken,
  requireRole('admin'),
  query('status')
    .optional({ values: 'falsy' })
    .isIn(['pending', 'confirmed', 'cancelled', 'completed'])
    .withMessage('Invalid booking status filter'),
  validate,
  controller.listAll
);

router.patch(
  '/:id/cancel',
  verifyToken,
  requireRole('tourist', 'admin'),
  idParamValidation,
  validate,
  controller.cancel
);

router.patch(
  '/:id/status',
  verifyToken,
  requireRole('admin'),
  idParamValidation,
  body('status')
    .isIn(['confirmed', 'completed', 'cancelled'])
    .withMessage('status must be confirmed, completed, or cancelled'),
  validate,
  controller.updateStatus
);

module.exports = router;

