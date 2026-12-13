const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/engagementController');
const { verifyToken } = require('../middleware/auth');

router.get('/', verifyToken, ctrl.getNotifications);
router.patch('/read-all', verifyToken, ctrl.markAllRead);
router.patch('/:id/read', verifyToken, ctrl.markNotificationRead);

module.exports = router;
