const router = require('express').Router();
const controller = require('../controllers/catalogController');
for (const kind of ['categories', 'products']) {
  router.get('/' + kind, controller.prepare, controller[kind + 'List']);
  router.get('/' + kind + '/new', controller.prepare, controller[kind + 'New']);
  router.get('/' + kind + '/:id/edit', controller.prepare, controller[kind + 'Edit']);
  router.post('/' + kind, controller.prepare, controller[kind + 'Save']);
  router.post('/' + kind + '/:id', controller.prepare, controller[kind + 'Save']);
  router.post('/' + kind + '/:id/delete', controller.prepare, controller[kind + 'Delete']);
}
module.exports = router;
