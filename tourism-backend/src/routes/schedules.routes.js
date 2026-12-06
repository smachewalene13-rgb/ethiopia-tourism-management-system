const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/schedules.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

const idParamValidation = param('id').isInt({ min: 1 }).withMessage('Valid schedule id is required');

router.get(
  '/',
  query('package_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
  validate,
  controller.list
);

router.get('/guides', verifyToken, requireRole('admin'), controller.listGuides);
router.get('/assigned', verifyToken, requireRole('guide', 'admin'), controller.listAssigned);
router.get(
  '/:id/guests',
  verifyToken,
  requireRole('guide', 'admin'),
  idParamValidation,
  validate,
  controller.getGuests
);

router.post(
  '/',
  verifyToken,
  requireRole('admin'),
  body('package_id').isInt({ min: 1 }).withMessage('Valid package_id is required'),
  body('guide_id').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('Valid guide_id is required'),
  body('start_date').isISO8601().withMessage('Valid start_date (YYYY-MM-DD) is required'),
  body('end_date').isISO8601().withMessage('Valid end_date (YYYY-MM-DD) is required'),
  body('available_seats').isInt({ min: 0 }).withMessage('available_seats must be >= 0'),
  validate,
  controller.create
);

router.put(
  '/:id',
  verifyToken,
  requireRole('admin'),
  idParamValidation,
  body('package_id').optional().isInt({ min: 1 }),
  body('guide_id').optional({ values: 'null' }).isInt({ min: 1 }),
  body('start_date').optional().isISO8601(),
  body('end_date').optional().isISO8601(),
  body('available_seats').optional().isInt({ min: 0 }),
  validate,
  controller.update
);

router.delete(
  '/:id',
  verifyToken,
  requireRole('admin'),
  idParamValidation,
  validate,
  controller.remove
);

module.exports = router;
