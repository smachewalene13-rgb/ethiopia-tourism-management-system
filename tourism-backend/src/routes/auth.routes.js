const express = require('express');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const controller = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const { verifyToken } = require('../middleware/auth');

const env = require('../config/env');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { message: 'Too many authentication attempts, please try again later.' },
});

router.post(
  '/register',
  authLimiter,
  body('full_name').trim().notEmpty().withMessage('Full name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }),
  validate,
  controller.register
);

router.post(
  '/login',
  authLimiter,
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
  controller.login
);

router.post(
  '/google',
  authLimiter,
  body('id_token').optional({ values: 'falsy' }).isString(),
  body('email').optional({ values: 'falsy' }).isEmail().withMessage('Valid Google email is required'),
  body('full_name').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
  validate,
  controller.googleSignIn
);

router.get('/me', verifyToken, controller.me);

router.patch(
  '/profile',
  verifyToken,
  body('full_name').trim().notEmpty().withMessage('Full name is required'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }),
  body('bio').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }),
  body('languages').optional({ values: 'falsy' }).trim().isLength({ max: 250 }),
  validate,
  controller.updateProfile
);

router.patch(
  '/password',
  verifyToken,
  body('current_password').notEmpty().withMessage('Current password is required'),
  body('new_password')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long'),
  validate,
  controller.changePassword
);

router.post(
  '/forgot-password',
  authLimiter,
  body('email').isEmail().withMessage('Valid email is required'),
  validate,
  controller.forgotPassword
);

router.post(
  '/reset-password',
  authLimiter,
  body('token').trim().notEmpty().withMessage('Reset token is required'),
  body('new_password')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long'),
  validate,
  controller.resetPassword
);

module.exports = router;
