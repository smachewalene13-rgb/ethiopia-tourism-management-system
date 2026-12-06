const express = require('express');
const { body, param } = require('express-validator');
const controller = require('../controllers/payments.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.post(
  '/',
  verifyToken,
  requireRole('tourist'),
  body('booking_id').isInt({ min: 1 }).withMessage('Valid booking_id is required'),
  body('method')
    .trim()
    .isIn(['card', 'bank_transfer', 'mobile_money'])
    .withMessage('method must be card, bank_transfer, or mobile_money'),
  body('transaction_ref').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
  validate,
  controller.create
);

router.post(
  '/initiate',
  verifyToken,
  requireRole('tourist'),
  body('booking_id').isInt({ min: 1 }).withMessage('Valid booking_id is required'),
  body('gateway')
    .trim()
    .isIn(['chapa', 'telebirr'])
    .withMessage('gateway must be chapa or telebirr'),
  validate,
  controller.initiate
);

router.get(
  '/tx/:txRef',
  verifyToken,
  requireRole('tourist', 'admin'),
  param('txRef').trim().notEmpty(),
  validate,
  controller.getByTxRef
);

router.post(
  '/request-otp/:txRef',
  verifyToken,
  requireRole('tourist', 'admin'),
  param('txRef').trim().notEmpty(),
  body('phone').trim().notEmpty().withMessage('Telebirr phone number is required'),
  validate,
  controller.requestOtp
);

router.post(
  '/verify/:txRef',
  verifyToken,
  requireRole('tourist', 'admin'),
  param('txRef').trim().notEmpty(),
  body('action').optional().isIn(['paid', 'failed']),
  body('otp_code').optional({ values: 'falsy' }).trim().isLength({ min: 6, max: 6 }),
  validate,
  controller.verify
);

router.post(
  '/mobile-otp',
  verifyToken,
  requireRole('tourist'),
  body('target_type').isIn(['hotel', 'transport']),
  body('target_id').isInt({ min: 1 }),
  body('phone').trim().notEmpty().withMessage('Telebirr phone number is required'),
  validate,
  controller.requestMobileChallenge
);

router.post(
  '/mobile-verify',
  verifyToken,
  requireRole('tourist'),
  body('challenge_id').isInt({ min: 1 }),
  body('otp_code').trim().isLength({ min: 6, max: 6 }).withMessage('6-digit OTP code is required'),
  validate,
  controller.verifyMobileChallenge
);

router.post(
  '/webhook',
  body('tx_ref').trim().notEmpty().withMessage('tx_ref is required'),
  body('status').trim().notEmpty().withMessage('status is required'),
  validate,
  controller.webhook
);

router.get('/my', verifyToken, requireRole('tourist'), controller.listMy);
router.get('/', verifyToken, requireRole('admin'), controller.listAll);

module.exports = router;
