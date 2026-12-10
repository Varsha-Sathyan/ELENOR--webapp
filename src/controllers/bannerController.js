const Banner = require('../models/Banner');
const { slots, getHomepage, validImage } = require('../services/bannerService');
exports.show = async (req, res, next) => {
  try { res.set('Cache-Control', 'no-store'); res.render('admin/banners', { homepage: await getHomepage(), slots, token: req.session.adminToken, error: null }); } catch (error) { next(error); }
};
exports.save = async (req, res, next) => {
  try {
    if (!req.session.adminToken || req.body._csrf !== req.session.adminToken) return res.sendStatus(403);
    const fail = async message => res.status(400).render('admin/banners', { homepage: await getHomepage(), slots, token: req.session.adminToken, error: message });
    const key = req.params.key;
    if (['hero-copy','slide-2-copy','slide-3-copy'].includes(key)) {
      const copy = {};
      for (const [field, max] of Object.entries({ eyebrow: 80, title: 120, quote: 200, description: 600 })) {
        if (typeof req.body[field] !== 'string' || !req.body[field].trim() || req.body[field].length > max) return fail('Complete all banner text fields within the displayed limits.');
        copy[field] = req.body[field].trim();
      }
      await Banner.updateOne({ key }, { $set: copy }, { upsert: true, runValidators: true });
    } else {
      if (!slots.some(slot => slot.key === key)) return res.sendStatus(404);
      if (req.body.action === 'reset') await Banner.deleteOne({ key });
      else {
        if (!validImage(req.body.image)) return fail('Choose a valid JPEG, PNG or WebP image up to 2 MB.');
        await Banner.updateOne({ key }, { $set: { image: req.body.image } }, { upsert: true, runValidators: true });
      }
    }
    req.session.toast = 'Homepage banner updated successfully.';
    req.session.save(error => error ? next(error) : res.redirect(303, '/admin/banners'));
  } catch (error) { next(error); }
};
