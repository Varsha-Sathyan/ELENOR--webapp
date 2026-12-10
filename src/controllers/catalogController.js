const Category = require('../models/Category');
const Product = require('../models/Product');
const service = require('../services/catalogService');
const { CatalogError, validId } = require('../services/catalogValidation');
exports.prepare = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.locals.token = req.session.adminToken;
  if (req.method === 'POST' && (!req.session.adminToken || req.body._csrf !== req.session.adminToken)) return res.sendStatus(403);
  if (req.params.id && !validId(req.params.id)) return res.sendStatus(404);
  next();
};
for (const [kind, Model] of [['categories', Category], ['products', Product]]) {
  const product = kind === 'products';
  exports[kind + 'List'] = async (req, res, next) => {
    try { res.render('admin/catalogList', { kind, ...await service.list(Model, req.query) }); } catch (error) { next(error); }
  };
  async function renderForm(req, res, item, error = null, status = 200) {
    const categories = product ? await Category.find({ isDeleted: false }).sort({ name: 1 }).lean() : [];
    res.status(status).render('admin/catalogForm', { kind, item, categories, error, editing: Boolean(req.params.id), id: req.params.id || '' });
  }
  exports[kind + 'New'] = (req, res, next) => renderForm(req, res, {}).catch(next);
  exports[kind + 'Edit'] = async (req, res, next) => {
    try {
      const query = Model.findOne({ _id: req.params.id, isDeleted: false });
      if (product) query.select('+images');
      const item = await query.lean();
      if (!item) return res.sendStatus(404);
      await renderForm(req, res, item);
    } catch (error) { next(error); }
  };
  exports[kind + 'Save'] = async (req, res, next) => {
    try {
      const saved = await (product ? service.saveProduct : service.saveCategory)(req.params.id, req.body);
      if (!saved) return res.status(409).send('This record changed or was deleted. Reload the list and try again.');
      req.session.toast = (product ? 'Product' : 'Category') + (req.params.id ? ' updated successfully.' : ' added successfully.');
      res.redirect(303, '/admin/' + kind);
    } catch (error) {
      if (error instanceof CatalogError || error.code === 11000 || error.name === 'ValidationError') {
        try {
          let item = { ...req.body };
          if (product) {
            const current = req.params.id ? await Product.findOne({ _id: req.params.id, isDeleted: false }).select('+images').lean() : null;
            item.images = current?.images || [];
          }
          await renderForm(req, res, item, error.code === 11000 ? 'An active category with this name already exists.' : error.message, 400);
        } catch (renderError) { next(renderError); }
      } else next(error);
    }
  };
  exports[kind + 'Delete'] = async (req, res, next) => {
    try {
      const result = await service.softDelete(Model, req.params.id);
      if (!result.matchedCount) return res.sendStatus(404);
      req.session.toast = (product ? 'Product' : 'Category') + ' deleted successfully.';
      res.redirect(303, '/admin/' + kind);
    } catch (error) { next(error); }
  };
}
