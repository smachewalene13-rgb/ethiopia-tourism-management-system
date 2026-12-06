const AppError = require('../utils/AppError');

exports.uploadImage = (req, res, next) => {
  if (!req.file) {
    return next(new AppError('Please select an image file (jpg, png, webp, gif)', 400));
  }

  const relativeUrl = `/uploads/${req.file.filename}`;
  return res.status(201).json({
    url: relativeUrl,
    filename: req.file.filename,
    mimetype: req.file.mimetype,
    size: req.file.size,
  });
};
