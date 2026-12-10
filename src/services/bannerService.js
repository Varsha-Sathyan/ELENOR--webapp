const Banner = require('../models/Banner');
const slots = [
  {
    "key": "image-0",
    "label": "Main banner / collection feature",
    "fallback": "/images/home/paris-hero.jpg"
  },
  {
    "key": "image-1",
    "label": "Floating hero card: serum",
    "fallback": "/images/home/radiance-serum.jpg"
  },
  {
    "key": "image-2",
    "label": "Floating hero card: cream",
    "fallback": "/images/home/restorative-cream.jpg"
  },
  {
    "key": "image-3",
    "label": "Ritual editorial photograph",
    "fallback": "/images/home/beauty-atelier.jpg"
  },
  {
    "key": "image-4",
    "label": "Floating hero card: perfume",
    "fallback": "/images/home/signature-parfum.jpg"
  },
  {
    "key": "image-5",
    "label": "Gallery 2",
    "fallback": "/images/home/radiance-serum.jpg"
  },
  {
    "key": "image-6",
    "label": "Gallery 3",
    "fallback": "/images/home/restorative-cream.jpg"
  },
  {
    "key": "image-7",
    "label": "Gallery 4",
    "fallback": "/images/home/beauty-atelier.jpg"
  },
  {
    "key": "image-8",
    "label": "Morning ritual",
    "fallback": "/images/home/paris-hero.jpg"
  },
  {
    "key": "image-9",
    "label": "Evening ritual",
    "fallback": "/images/home/restorative-cream.jpg"
  },
  {
    "key": "image-10",
    "label": "Weekend ritual",
    "fallback": "/images/home/signature-parfum.jpg"
  }
];
const defaults = { eyebrow: 'THE ELENOR EDIT', title: 'Your skin.\nYour ritual.', quote: 'Beauty, on your terms.', description: 'Serums, cleansers, toners, night creams and perfumes. Find the little luxuries that make every day feel like you.' };
async function getHomepage() {
  const documents = await Banner.find({ key: { $in: [...slots.map(s => s.key), 'hero-copy', 'slide-2-copy', 'slide-3-copy'] } }).lean();
  const saved = Object.fromEntries(documents.map(doc => [doc.key, doc]));
  const copy = { ...defaults, ...(saved['hero-copy'] || {}) };
  const second = { eyebrow: 'THE EVERYDAY EDIT', title: 'Less routine.\nMore ritual.', quote: 'A moment, just for you.', description: 'A little time for yourself. A collection to make it yours. Explore ELENOR skincare, one daily ritual at a time.', ...(saved['slide-2-copy'] || {}) };
  const third = { eyebrow: 'SIGNATURE SCENTS', title: 'Leave an\nimpression.', quote: 'Make it your signature.', description: 'The finishing touch to your everyday. Discover the world of ELENOR perfumes.', ...(saved['slide-3-copy'] || {}) };
  return { images: Object.fromEntries(slots.map(slot => [slot.key, saved[slot.key]?.image || slot.fallback])), copy, slides: [copy, second, third] };
}
function validImage(image) {
  if (typeof image !== 'string' || image.length > 2800000) return false;
  const match = image.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/);
  if (!match) return false;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 2 * 1024 * 1024 || bytes.length < 12) return false;
  return match[1] === 'jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : match[1] === 'png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP';
}
module.exports = { slots, defaults, getHomepage, validImage };
