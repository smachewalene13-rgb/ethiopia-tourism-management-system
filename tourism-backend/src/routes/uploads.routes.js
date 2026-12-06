const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const AppError = require('../utils/AppError');
const controller = require('../controllers/uploads.controller');
const { verifyToken, requireRole } = require('../middleware/auth');

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TO_EXT[file.mimetype] || '.jpg';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
      return cb(new AppError('Only JPG, PNG, WebP, or GIF images are allowed', 400));
    }
    return cb(null, true);
  },
});

function handleSingleImageUpload(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('Image size must be 5 MB or smaller', 400));
      }
      return next(new AppError(err.message, 400));
    }
    return next(err);
  });
}

const router = express.Router();

router.post(
  '/image',
  verifyToken,
  requireRole('admin'),
  handleSingleImageUpload,
  controller.uploadImage
);

module.exports = router;
