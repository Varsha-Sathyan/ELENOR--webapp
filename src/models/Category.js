const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  nameKey: { type: String, required: true },
  description: { type: String, default: '', maxlength: 500 },
  isListed: { type: Boolean, default: true },
  isBlocked: { type: Boolean, default: false },
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: { type: Date, default: null }
}, { timestamps: true });
schema.index({ nameKey: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
schema.index({ isDeleted: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.models.Category || mongoose.model('Category', schema);
