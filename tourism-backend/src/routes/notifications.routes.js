const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/notifications.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/my',
  verifyToken,
  query('channel').optional({ values: 'falsy' }).isIn(['email', 'sms']),
  query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 100 }),
  validate,
  controller.listMy
);

router.patch('/read-all', verifyToken, controller.markAllRead);

router.patch(
  '/:id/read',
  verifyToken,
  param('id').isInt({ min: 1 }).withMessage('Valid notification id is required'),
  validate,
  controller.markRead
);

router.get(
  '/admin/all',
  verifyToken,
  requireRole('admin'),
  query('channel').optional({ values: 'falsy' }).isIn(['email', 'sms']),
  query('category').optional({ values: 'falsy' }).trim().isLength({ max: 40 }),
  query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 200 }),
  validate,
  controller.listAllAdmin
);

router.post(
  '/admin/send',
  verifyToken,
  requireRole('admin'),
  body('user_id').isInt({ min: 1 }).withMessage('Valid user_id is required'),
  body('subject').trim().notEmpty().isLength({ max: 200 }).withMessage('Subject is required'),
  body('message').trim().notEmpty().isLength({ max: 2000 }).withMessage('Message is required'),
  body('channels').optional().isArray({ min: 1 }),
  validate,
  controller.sendAdminAlert
);

module.exports = router;
