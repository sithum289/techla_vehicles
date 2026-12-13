const express = require('express');
const router = express.Router();
const dealerController = require('../controllers/dealerController');
const { verifyToken } = require('../middleware/auth');

router.get('/', dealerController.listDealers);
router.post('/register', verifyToken, dealerController.registerDealer);
router.get('/me/profile', verifyToken, dealerController.getMyDealerProfile);
router.put('/me/profile', verifyToken, dealerController.updateMyDealerProfile);
router.get('/me/stats', verifyToken, dealerController.getMyDealerStats);
router.get('/:slug', dealerController.getDealerBySlug);

module.exports = router;
