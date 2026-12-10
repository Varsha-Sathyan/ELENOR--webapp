class CatalogError extends Error {}
const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function listOptions(query) {
  return {
    q: typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '',
    page: typeof query.page === 'string' && /^\d{1,8}$/.test(query.page) ? Math.max(1, Number(query.page)) : 1
  };
}
function categoryInput(body) {
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) throw new CatalogError('Enter a category name of 1–80 characters.');
  if (typeof body.description !== 'string' || body.description.trim().length > 500) throw new CatalogError('Category description must be 500 characters or fewer.');
  const name = body.name.trim().replace(/\s+/g, ' ');
  return { name, nameKey: name.toLocaleLowerCase('en'), description: body.description.trim(), isListed: body.isListed !== 'false', isBlocked: body.isBlocked === 'true' };
}
function productInput(body) {
  if (typeof body.name !== 'string' || body.name.trim().length < 3 || body.name.trim().length > 120) throw new CatalogError('Enter a product name of 3–120 characters.');
  if (typeof body.description !== 'string' || !body.description.trim() || body.description.trim().length > 3000) throw new CatalogError('Enter a description of 1–3000 characters.');
  if (!validId(body.category)) throw new CatalogError('Choose an available category.');
  if (typeof body.price !== 'string' || !/^\d{1,8}(?:\.\d{1,2})?$/.test(body.price) || Number(body.price) <= 0 || Number(body.price) > 10000000) throw new CatalogError('Enter a price greater than zero, with up to two decimal places.');
  if (typeof body.stock !== 'string' || !/^\d{1,7}$/.test(body.stock) || Number(body.stock) > 1000000) throw new CatalogError('Stock must be a whole number from 0 to 1,000,000.');
  let variants; try { variants = require('./variantService').adminVariants(body); } catch (error) { throw new CatalogError(error.message); }
  const skinTypes = body.skinTypes === undefined ? [] : Array.isArray(body.skinTypes) ? body.skinTypes : [body.skinTypes];
  if(skinTypes.length>5||skinTypes.some(value=>!['all','combination','oily','dry','sensitive'].includes(value)))throw new CatalogError('Choose valid skin types.');
  const brand = typeof body.brand === 'string' ? body.brand.trim() : '';
  if (brand.length > 80) throw new CatalogError('Brand must be 80 characters or fewer.');
  const discountPercent = Number(body.discountPercent || 0);
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 90) throw new CatalogError('Discount must be from 0 to 90 percent.');
  const highlights = typeof body.highlights === 'string' ? body.highlights.split(/\r?\n/).map(s=>s.trim()).filter(Boolean) : [];
  if (highlights.length > 6 || highlights.some(s=>s.length > 120)) throw new CatalogError('Use up to 6 highlights, each no longer than 120 characters.');
  const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';
  const couponPercent = couponCode ? Number(body.couponPercent) : 0;
  const expiry = typeof body.couponExpiresAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(body.couponExpiresAt) ? body.couponExpiresAt + ':00Z' : body.couponExpiresAt;
  const couponExpiresAt = couponCode ? new Date(expiry) : null;
  if (couponCode && (!/^[A-Z0-9-]{3,20}$/.test(couponCode) || !Number.isFinite(couponPercent) || couponPercent < 1 || couponPercent > 90 || !Number.isFinite(couponExpiresAt.getTime()) || couponExpiresAt.getTime() <= Date.now())) throw new CatalogError('Enter a 3–20 character coupon code, a 1–90 percent discount and a future expiry.');
  return { variants, skinTypes: [...new Set(skinTypes)], brand, discountPercent, highlights, couponCode, couponPercent, couponExpiresAt, isListed: body.isListed !== 'false', isBlocked: body.isBlocked === 'true', name: body.name.trim(), description: body.description.trim(), category: body.category, price: Number(body.price), stock: Number(body.stock) };
}
function jsonArray(value, label) {
  try { const result = JSON.parse(value || '[]'); if (!Array.isArray(result)) throw Error(); return result; }
  catch { throw new CatalogError('Invalid ' + label + '. Reload the form and try again.'); }
}
function validProductImage(image) {
  if (typeof image !== 'string' || image.length > 850000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)) return false;
  const data = Buffer.from(image.slice(image.indexOf(',') + 1), 'base64');
  if (data.length > 630000 || data.length < 10 || data[0] !== 255 || data[1] !== 216 || data[data.length - 2] !== 255 || data[data.length - 1] !== 217) return false;
  // Read the JPEG SOF marker to verify that client-side resizing actually occurred.
  let offset = 2;
  while (offset + 4 < data.length) {
    if (data[offset++] !== 255) return false;
    while (data[offset] === 255) offset++;
    const marker = data[offset++];
    if (marker === 218 || marker === 217) break;
    if (marker === 216 || marker === 1 || marker >= 208 && marker <= 215) continue;
    if (offset + 2 > data.length) return false;
    const length = data.readUInt16BE(offset);
    if (length < 2 || offset + length > data.length) return false;
    if ([192,193,194].includes(marker)) return length >= 8 && data.readUInt16BE(offset + 3) === 800 && data.readUInt16BE(offset + 5) === 800;
    offset += length;
  }
  return false;
}
function productImages(body, existing = []) {
  const keep = jsonArray(body.keepImages, 'saved image selection');
  const uploads = jsonArray(body.newImages, 'uploaded images');
  if (new Set(keep).size !== keep.length || keep.some(i => !Number.isInteger(i) || i < 0 || i >= existing.length)) throw new CatalogError('Invalid saved image selection.');
  if (uploads.some(image => !validProductImage(image))) throw new CatalogError('Crop each image before saving. Images must be 800 × 800 JPEGs below 630 KB.');
  const images = [...keep.map(i => existing[i]), ...uploads];
  if (images.length < 3 || images.length > 8) throw new CatalogError('Save at least 3 and at most 8 product images.');
  return images;
}
module.exports = { CatalogError, validId, escapeRegex, listOptions, categoryInput, productInput, productImages, validProductImage };
