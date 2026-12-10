const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  description: { type: String, required: true, maxlength: 3000 },
  price: { type: Number, required: true, min: 0.01, max: 10000000 },
  skinTypes: { type: [String], enum: ['all','combination','oily','dry','sensitive'], default: [] },
  brand: { type: String, default: '', trim: true, maxlength: 80 },
  discountPercent: { type: Number, default: 0, min: 0, max: 90 },
  highlights: { type: [String], default: [] },
  couponCode: { type: String, default: '' },
  couponPercent: { type: Number, default: 0, min: 0, max: 90 },
  couponExpiresAt: { type: Date, default: null },
  isListed: { type: Boolean, default: true, index: true },
  isBlocked: { type: Boolean, default: false },
  variants: { type: [new mongoose.Schema({ key: { type: String, enum: ['travel','standard','large'], required: true }, price: { type: Number, default: null, min: 0.01, max: 10000000 }, stock: { type: Number, default: null, min: 0, max: 1000000 }, enabled: { type: Boolean, default: true } }, { _id: false })], default: require('../services/variantService').defaultVariants },
  demoReviews: { type: [new mongoose.Schema({ author: String, rating: { type: Number, min: 1, max: 5 }, comment: String }, { _id: false })], default: require('../services/demoReviews').demoReviews },
  stock: { type: Number, required: true, min: 0, max: 1000000 },
  // Image data is excluded from normal queries; public pages use image endpoints.
  images: { type: [String], select: false, required: true },
  imageCount: { type: Number, default: 0 },
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: { type: Date, default: null }
}, { timestamps: true });
schema.index({ isDeleted: 1, createdAt: -1, _id: -1 });
schema.index({ isDeleted: 1, isListed: 1, isBlocked: 1, price: 1, _id: 1 });
module.exports = mongoose.models.Product || mongoose.model('Product', schema);
