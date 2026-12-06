const express = require('express');
const { body, param } = require('express-validator');
const controller = require('../controllers/admin.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(verifyToken, requireRole('admin'));

router.get('/stats', controller.stats);
router.get('/users', controller.listUsers);
router.patch(
  '/users/:id/role',
  param('id').isInt({ min: 1 }).withMessage('Valid user id is required'),
  body('role')
    .isIn(['tourist', 'guide', 'admin'])
    .withMessage('role must be tourist, guide, or admin'),
  body('bio').optional({ values: 'falsy' }).trim(),
  body('languages').optional({ values: 'falsy' }).trim(),
  validate,
  controller.updateUserRole
);

router.post(
  '/maintenance',
  body('pending_ttl_hours')
    .optional()
    .isInt({ min: 1, max: 720 })
    .withMessage('pending_ttl_hours must be between 1 and 720'),
  validate,
  controller.runMaintenance
);

router.get('/export/bookings.csv', controller.exportBookingsCsv);
router.get('/export/payments.csv', controller.exportPaymentsCsv);

module.exports = router;
