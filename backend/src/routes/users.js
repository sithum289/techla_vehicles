const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyToken } = require('../middleware/auth');

router.get('/me/profile', verifyToken, userController.getMyProfile);
router.put('/me/profile', verifyToken, userController.updateMyProfile);
router.get('/me/dashboard', verifyToken, userController.getMyDashboard);
router.get('/me/vehicles', verifyToken, userController.getMyVehicles);

module.exports = router;
