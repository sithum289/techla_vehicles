const express = require('express');
const router = express.Router();
const taxonomy = require('../controllers/taxonomyController');
const { requirePermission } = require('../middleware/auth');

router.get('/', taxonomy.getBrands);
router.post('/', requirePermission('brands', 'canCreate'), taxonomy.createBrand);
router.put('/:id', requirePermission('brands', 'canEdit'), taxonomy.updateBrand);
router.delete('/:id', requirePermission('brands', 'canDelete'), taxonomy.deleteBrand);

module.exports = router;
