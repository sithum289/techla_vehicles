const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/packagePaymentController');
const { requirePermission } = require('../middleware/auth');

router.get('/', ctrl.getPackages);
router.post('/', requirePermission('packages', 'canCreate'), ctrl.createPackage);
router.put('/:id', requirePermission('packages', 'canEdit'), ctrl.updatePackage);
router.delete('/:id', requirePermission('packages', 'canDelete'), ctrl.deletePackage);

module.exports = router;
