const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/engagementController');
const { verifyToken } = require('../middleware/auth');

router.get('/', verifyToken, ctrl.getFavourites);
router.post('/:vehicleId/toggle', verifyToken, ctrl.toggleFavourite);
router.delete('/:vehicleId', verifyToken, ctrl.removeFavourite);

module.exports = router;
