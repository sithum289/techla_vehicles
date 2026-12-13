const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/packagePaymentController');
const { verifyToken } = require('../middleware/auth');

router.get('/my', verifyToken, ctrl.getMyPayments);
router.post('/', verifyToken, ctrl.createPayment);
router.post('/:id/bank-slip', verifyToken, ctrl.uploadBankSlip);
router.post('/gateway/prepare', verifyToken, ctrl.prepareGatewayCheckout);

module.exports = router;
