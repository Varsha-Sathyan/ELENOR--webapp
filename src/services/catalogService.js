const crypto = require('node:crypto');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { CatalogError, escapeRegex, listOptions, categoryInput, productInput, productImages } = require('./catalogValidation');
async function list(Model, query) {
  const options = listOptions(query);
  const filter = { isDeleted: false };
  if (options.q) filter.name = { $regex: escapeRegex(options.q), $options: 'i' };
  const total = await Model.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / 10));
  options.page = Math.min(options.page, pages);
  let cursor = Model.find(filter).sort({ createdAt: -1, _id: -1 }).skip((options.page - 1) * 10).limit(10);
  if (Model === Product) cursor = cursor.populate('category', 'name isDeleted');
  return { rows: await cursor.lean(), total, pages, options };
}
async function saveCategory(id, body) {
  const values = categoryInput(body);
  if (!id) return Category.create(values);
  return Category.findOneAndUpdate({ _id: id, isDeleted: false }, { $set: values }, { returnDocument: 'after', runValidators: true });
}
async function saveProduct(id, body) {
  const values = productInput(body);
  if (!await Category.exists({ _id: values.category, isDeleted: false })) throw new CatalogError('This category is no longer available. Choose another category.');
  const current = id ? await Product.findOne({ _id: id, isDeleted: false }).select('+images') : null;
  if (id && !current) return null;
  const images = productImages(body, current?.images || []);
  const update = { ...values, images, imageCount: images.length };
  if (current) return Product.findOneAndUpdate({ _id: id, isDeleted: false, updatedAt: current.updatedAt }, { $set: update }, { returnDocument: 'after', runValidators: true });
  const slug = values.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90) || 'product';
  return Product.create({ ...update, slug: slug + '-' + crypto.randomBytes(5).toString('hex') });
}
async function softDelete(Model, id) {
  return Model.updateOne({ _id: id, isDeleted: false }, { $set: { isDeleted: true, deletedAt: new Date() } });
}
module.exports = { list, saveCategory, saveProduct, softDelete };
