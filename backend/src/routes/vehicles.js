const express = require('express');
const router = express.Router();
const vehicleController = require('../controllers/vehicleController');
const { verifyToken, optionalAuth } = require('../middleware/auth');

router.get('/meta', vehicleController.getMeta);
router.get('/home', vehicleController.getHomepageData);
router.get('/', vehicleController.searchVehicles);
router.get('/:id', optionalAuth, vehicleController.getVehicleById);
router.post('/:id/track', vehicleController.trackContactClick);

router.post('/', verifyToken, vehicleController.createVehicle);
router.put('/:id', verifyToken, vehicleController.updateVehicle);
router.delete('/:id', verifyToken, vehicleController.deleteVehicle);
router.patch('/:id/mark-sold', verifyToken, vehicleController.markAsSold);
router.patch('/:id/renew', verifyToken, vehicleController.renewVehicle);
router.patch('/:id/bump', verifyToken, vehicleController.bumpVehicle);

module.exports = router;
