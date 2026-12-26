const express = require('express')
const router = express.Router()
const admin = require('../../../middleware/adminMiddleware');

const dashboardService = require("./service/dashboard")

router.get("/stats", admin.requirePermission("overview", "view"), dashboardService.onGetStats);

module.exports = router;
