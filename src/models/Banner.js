const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  image: { type: String, default: '' },
  eyebrow: { type: String, default: '' }, title: { type: String, default: '' },
  quote: { type: String, default: '' }, description: { type: String, default: '' }
}, { timestamps: true });
module.exports = mongoose.models.Banner || mongoose.model('Banner', schema);
