const Product = require('../models/Product');
const Category = require('../models/Category');
const { validId } = require('../services/catalogValidation');
exports.show = async (req, res, next) => {
  try {
    if (!validId(req.params.id) || !/^[0-7]$/.test(req.params.index)) return res.sendStatus(404);
    const product = await Product.findOne({ _id: req.params.id, isDeleted: false, isBlocked: { $ne: true }, isListed: { $ne: false } }).select('+images category').lean();
    if (!product || !await Category.exists({ _id: product.category, isDeleted: false, isBlocked: { $ne: true }, isListed: { $ne: false } })) return res.sendStatus(404);
    const image = product.images[Number(req.params.index)];
    if (!image) return res.sendStatus(404);
    res.set('Cache-Control', 'no-store');
    if (/^\/images\/(?:home\/[a-z-]+\.jpg|catalog\/[a-z-]+\.png)$/.test(image)) return res.redirect(image);
    if (!image.startsWith('data:image/jpeg;base64,')) return res.sendStatus(404);
    res.set('X-Content-Type-Options', 'nosniff');
    res.type('image/jpeg').send(Buffer.from(image.slice(image.indexOf(',') + 1), 'base64'));
  } catch (error) { next(error); }
};
