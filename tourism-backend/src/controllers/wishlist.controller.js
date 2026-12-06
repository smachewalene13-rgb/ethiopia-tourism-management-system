const wishlistService = require('../services/wishlist.service');
const asyncHandler = require('../utils/asyncHandler');

exports.listMy = asyncHandler(async (req, res) => {
  const result = await wishlistService.listMyWishlist(req.user.id);
  res.json(result);
});

exports.toggle = asyncHandler(async (req, res) => {
  const result = await wishlistService.toggleWishlist(req.user.id, {
    item_type: req.body.item_type,
    item_id: Number(req.body.item_id),
  });
  res.json(result);
});

exports.remove = asyncHandler(async (req, res) => {
  const result = await wishlistService.removeWishlistItem(
    req.user.id,
    req.params.item_type,
    Number(req.params.item_id)
  );
  res.json(result);
});
