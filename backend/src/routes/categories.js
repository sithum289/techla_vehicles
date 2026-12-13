const express = require('express');
const router = express.Router();
const taxonomy = require('../controllers/taxonomyController');
const { requirePermission } = require('../middleware/auth');

router.get('/', taxonomy.getCategories);
router.post('/', requirePermission('categories', 'canCreate'), taxonomy.createCategory);
router.put('/:id', requirePermission('categories', 'canEdit'), taxonomy.updateCategory);
router.delete('/:id', requirePermission('categories', 'canDelete'), taxonomy.deleteCategory);

module.exports = router;
