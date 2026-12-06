const express = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/packages.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

const idParamValidation = param('id').isInt({ min: 1 }).withMessage('Valid package id is required');

router.get(
  '/',
  query('min').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('min must be >= 0'),
  query('max').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('max must be >= 0'),
  query('duration')
    .optional({ values: 'falsy' })
    .isIn(['short', 'medium', 'long'])
    .withMessage('duration must be short, medium, or long'),
  query('difficulty')
    .optional({ values: 'falsy' })
    .isIn(['easy', 'moderate', 'challenging'])
    .withMessage('difficulty must be easy, moderate, or challenging'),
  validate,
  controller.list
);

router.get('/:id', idParamValidation, validate, controller.getById);

router.post(
  '/',
  verifyToken,
  requireRole('admin'),
  body('destination_id').isInt({ min: 1 }).withMessage('Valid destination_id is required'),
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be >= 0'),
  body('duration_days').isInt({ min: 1 }).withMessage('duration_days must be >= 1'),
  body('max_group_size').optional().isInt({ min: 1 }).withMessage('max_group_size must be >= 1'),
  body('difficulty')
    .optional({ values: 'falsy' })
    .isIn(['easy', 'moderate', 'challenging'])
    .withMessage('difficulty must be easy, moderate, or challenging'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  validate,
  controller.create
);

router.put(
  '/:id',
  verifyToken,
  requireRole('admin'),
  idParamValidation,
  body('destination_id').optional().isInt({ min: 1 }).withMessage('Valid destination_id is required'),
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Price must be >= 0'),
  body('duration_days').optional().isInt({ min: 1 }).withMessage('duration_days must be >= 1'),
  body('max_group_size').optional().isInt({ min: 1 }).withMessage('max_group_size must be >= 1'),
  body('difficulty')
    .optional({ values: 'falsy' })
    .isIn(['easy', 'moderate', 'challenging'])
    .withMessage('difficulty must be easy, moderate, or challenging'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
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
