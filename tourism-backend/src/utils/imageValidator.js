const { body } = require('express-validator');

function isValidImageUrlOrPath(value) {
  const val = String(value || '').trim();
  if (!val || /\s/.test(val)) return false;

  if (/^\/uploads\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(jpg|jpeg|png|webp|gif)$/i.test(val)) {
    return true;
  }

  try {
    const parsed = new URL(val);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

exports.imageUrlValidator = (field = 'image_url') =>
  body(field)
    .optional({ values: 'falsy' })
    .trim()
    .custom(isValidImageUrlOrPath)
    .withMessage(`${field} must be a valid http/https URL or uploaded /uploads/ image path`);
