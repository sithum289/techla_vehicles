const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/engagementController');
const { optionalAuth } = require('../middleware/auth');

router.post('/', optionalAuth, ctrl.createReport);

module.exports = router;
