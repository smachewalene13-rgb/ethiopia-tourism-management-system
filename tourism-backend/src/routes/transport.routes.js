const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/transport.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

const idParam = param('id').isInt({ min: 1 }).withMessage('Valid id is required');

// Transfer booking endpoints (before /:id)
router.post(
  '/bookings',
  verifyToken,
  requireRole('tourist'),
  body('route_id').isInt({ min: 1 }).withMessage('Valid route_id is required'),
  body('travel_date').isISO8601().withMessage('Valid travel_date is required'),
  body('passengers').isInt({ min: 1 }).withMessage('passengers must be >= 1'),
  body('pickup_location').optional({ values: 'falsy' }).trim().isLength({ max: 200 }),
  validate,
  controller.createBooking
);

router.get('/bookings/my', verifyToken, requireRole('tourist'), controller.listMyBookings);

router.get(
  '/bookings/all',
  verifyToken,
  requireRole('admin'),
  query('status')
    .optional({ values: 'falsy' })
    .isIn(['pending', 'confirmed', 'cancelled', 'completed']),
  validate,
  controller.listAllBookings
);

router.patch('/bookings/:id/pay', verifyToken, requireRole('tourist'), idParam, validate, controller.payBooking);
router.patch(
  '/bookings/:id/cancel',
  verifyToken,
  requireRole('tourist', 'admin'),
  idParam,
  validate,
  controller.cancelBooking
);
router.patch(
  '/bookings/:id/status',
  verifyToken,
  requireRole('admin'),
  idParam,
  body('status').isIn(['confirmed', 'completed', 'cancelled']),
  validate,
  controller.updateBookingStatus
);

// Public routes
router.get(
  '/',
  query('max').optional({ values: 'falsy' }).isFloat({ min: 0 }),
  validate,
  controller.list
);
router.get('/:id', idParam, validate, controller.getById);

// Admin route CRUD
router.post(
  '/',
  verifyToken,
  requireRole('admin'),
  body('destination_id').isInt({ min: 1 }).withMessage('Valid destination_id is required'),
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('vehicle_type').trim().notEmpty().withMessage('vehicle_type is required'),
  body('origin').trim().notEmpty().withMessage('origin is required'),
  body('dropoff').trim().notEmpty().withMessage('dropoff is required'),
  body('price').isFloat({ min: 0 }).withMessage('price must be >= 0'),
  body('capacity').optional().isInt({ min: 1 }),
  body('image_url')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true }),
  validate,
  controller.create
);

router.put(
  '/:id',
  verifyToken,
  requireRole('admin'),
  idParam,
  body('destination_id').optional().isInt({ min: 1 }),
  body('title').optional().trim().notEmpty(),
  body('price').optional().isFloat({ min: 0 }),
  body('capacity').optional().isInt({ min: 1 }),
  body('image_url')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true }),
  validate,
  controller.update
);

router.delete('/:id', verifyToken, requireRole('admin'), idParam, validate, controller.remove);

module.exports = router;
