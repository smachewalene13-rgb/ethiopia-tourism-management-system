const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/customRequests.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();
const idParam = param('id').isInt({ min: 1 }).withMessage('Valid request id is required');

router.post(
  '/',
  verifyToken,
  requireRole('tourist'),
  body('destination_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
  body('title').trim().notEmpty().isLength({ max: 180 }).withMessage('Trip title is required'),
  body('preferred_start').isISO8601().withMessage('Valid preferred_start date is required'),
  body('duration_days').isInt({ min: 1, max: 60 }),
  body('guests').isInt({ min: 1, max: 100 }),
  body('budget_etb').isFloat({ min: 0 }),
  body('interests').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
  body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }),
  validate,
  controller.create
);

router.get('/my', verifyToken, requireRole('tourist'), controller.listMy);

router.patch(
  '/:id/decide',
  verifyToken,
  requireRole('tourist'),
  idParam,
  body('action').isIn(['accepted', 'declined']).withMessage('action must be accepted or declined'),
  validate,
  controller.decide
);

router.get(
  '/',
  verifyToken,
  requireRole('admin'),
  query('status')
    .optional({ values: 'falsy' })
    .isIn(['submitted', 'reviewing', 'quoted', 'accepted', 'declined']),
  validate,
  controller.listAll
);

router.patch(
  '/:id/respond',
  verifyToken,
  requireRole('admin'),
  idParam,
  body('status').isIn(['reviewing', 'quoted', 'accepted', 'declined']),
  body('admin_quote_etb').optional({ values: 'falsy' }).isFloat({ min: 0 }),
  body('admin_response').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }),
  validate,
  controller.respond
);

module.exports = router;
