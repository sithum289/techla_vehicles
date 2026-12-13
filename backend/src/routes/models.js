const express = require('express');
const router = express.Router();
const taxonomy = require('../controllers/taxonomyController');
const { requirePermission } = require('../middleware/auth');

router.get('/', taxonomy.getModels);
router.post('/', requirePermission('models', 'canCreate'), taxonomy.createModel);
router.put('/:id', requirePermission('models', 'canEdit'), taxonomy.updateModel);
router.delete('/:id', requirePermission('models', 'canDelete'), taxonomy.deleteModel);

module.exports = router;
