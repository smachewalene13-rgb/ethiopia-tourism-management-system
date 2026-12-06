const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/hotels.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

const idParam = param('id').isInt({ min: 1 }).withMessage('Valid id is required');

// Hotel booking routes (declared before /:id)
router.post(
  '/bookings',
  verifyToken,
  requireRole('tourist'),
  body('hotel_id').isInt({ min: 1 }).withMessage('Valid hotel_id is required'),
  body('check_in').isISO8601().withMessage('Valid check_in date is required'),
  body('check_out').isISO8601().withMessage('Valid check_out date is required'),
  body('rooms').isInt({ min: 1 }).withMessage('rooms must be >= 1'),
  body('guests').isInt({ min: 1 }).withMessage('guests must be >= 1'),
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

router.patch(
  '/bookings/:id/pay',
  verifyToken,
  requireRole('tourist'),
  idParam,
  validate,
  controller.payBooking
);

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

// Public hotel catalog
router.get(
  '/',
  query('min').optional({ values: 'falsy' }).isFloat({ min: 0 }),
  query('max').optional({ values: 'falsy' }).isFloat({ min: 0 }),
  query('stars').optional({ values: 'falsy' }).isInt({ min: 1, max: 5 }),
  validate,
  controller.list
);

router.get('/:id', idParam, validate, controller.getById);

// Admin hotel CRUD
router.post(
  '/',
  verifyToken,
  requireRole('admin'),
  body('destination_id').isInt({ min: 1 }).withMessage('Valid destination_id is required'),
  body('name').trim().notEmpty().withMessage('Hotel name is required'),
  body('price_per_night').isFloat({ min: 0 }).withMessage('price_per_night must be >= 0'),
  body('star_rating').optional().isInt({ min: 1, max: 5 }),
  body('total_rooms').optional().isInt({ min: 0 }),
  body('image_url')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('image_url must be a valid http/https URL'),
  validate,
  controller.create
);

router.put(
  '/:id',
  verifyToken,
  requireRole('admin'),
  idParam,
  body('destination_id').optional().isInt({ min: 1 }),
  body('name').optional().trim().notEmpty(),
  body('price_per_night').optional().isFloat({ min: 0 }),
  body('star_rating').optional().isInt({ min: 1, max: 5 }),
  body('total_rooms').optional().isInt({ min: 0 }),
  body('image_url')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true }),
  validate,
  controller.update
);

router.delete('/:id', verifyToken, requireRole('admin'), idParam, validate, controller.remove);

module.exports = router;
