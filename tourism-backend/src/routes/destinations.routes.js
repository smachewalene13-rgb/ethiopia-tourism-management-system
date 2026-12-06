const express = require('express');
const { body, param } = require('express-validator');
const controller = require('../controllers/destinations.controller');
const validate = require('../middleware/validate');
const { verifyToken, requireRole } = require('../middleware/auth');
const { imageUrlValidator } = require('../utils/imageValidator');

const router = express.Router();

const idParamValidation = param('id').isInt({ min: 1 }).withMessage('Valid destination id is required');

router.get('/', controller.list);
router.get('/:id', idParamValidation, validate, controller.getById);

router.post(
  '/',
  verifyToken,
  requireRole('admin'),
  body('name').trim().notEmpty().withMessage('Destination name is required'),
  body('country').trim().notEmpty().withMessage('Country is required'),
  body('region').optional({ values: 'falsy' }).trim().isLength({ max: 80 }),
  body('description').optional({ values: 'falsy' }).trim(),
  imageUrlValidator(),
  validate,
  controller.create
);

router.put(
  '/:id',
  verifyToken,
  requireRole('admin'),
  idParamValidation,
  body('name').optional().trim().notEmpty().withMessage('Destination name cannot be empty'),
  body('country').optional().trim().notEmpty().withMessage('Country cannot be empty'),
  body('region').optional({ values: 'falsy' }).trim().isLength({ max: 80 }),
  body('description').optional({ values: 'falsy' }).trim(),
  imageUrlValidator(),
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
