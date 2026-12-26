const express = require('express');
const router = express.Router();
const admin = require('../../../middleware/adminMiddleware');

const message = require("./service/message");
const group = require("./service/group");
const status = require("./service/status");
const verification = require("./service/verification");
const role = require("./service/role");
const storage = require("./service/storage");
const adminSettings = require('./service/adminSettings');
const { auditChanges } = require('../../../helpers/auditLog');

router.use(auditChanges('settings_changed'));


router.get("/message", message.onQuerys);
router.post("/message", admin.requirePermission("settings", "edit"), message.onCreate);
router.put("/message", admin.requirePermission("settings", "edit"), message.onUpdate);
router.delete("/message", admin.requirePermission("settings", "edit"), message.onDelete);

router.get("/group", group.onQuerys);
router.get('/group/:id/impact', admin.requirePermission("settings", "view"), (req, res) => { req.params.resource = 'group'; return adminSettings.impact(req, res); });
router.post("/group", admin.requirePermission("settings", "edit"), adminSettings.groupCreate);
router.put("/group", admin.requirePermission("settings", "edit"), adminSettings.groupUpdate);
router.delete("/group", admin.requirePermission("settings", "edit"), (req, res) => { req.params.resource = 'group'; return adminSettings.delete(req, res); });

router.get("/status", status.onQuerys);
router.get('/status/:id/impact', admin.requirePermission("settings", "view"), (req, res) => { req.params.resource = 'status'; return adminSettings.impact(req, res); });
router.post("/status", admin.requirePermission("settings", "edit"), adminSettings.statusCreate);
router.put("/status", admin.requirePermission("settings", "edit"), adminSettings.statusUpdate);
router.delete("/status", admin.requirePermission("settings", "edit"), (req, res) => { req.params.resource = 'status'; return adminSettings.delete(req, res); });

router.get("/verification", verification.onQuerys);
router.post("/verification", admin.requirePermission("settings", "edit"), verification.onCreate);
router.put("/verification", admin.requirePermission("settings", "edit"), verification.onUpdate);
router.delete("/verification", admin.requirePermission("settings", "edit"), verification.onDelete);


router.get("/role", role.onQuerys);
router.post("/role/explore", role.onQuerys);
router.post("/role", admin.requirePermission("roles", "edit"), role.onCreate);
router.put("/role", admin.requirePermission("roles", "edit"), role.onUpdate);
router.delete("/role", admin.requirePermission("roles", "edit"), role.onDelete);

router.get("/storage", storage.onQuerys);
router.post("/storage", admin.requirePermission("settings", "edit"), storage.onCreate);
router.put("/storage", admin.requirePermission("settings", "edit"), storage.onUpdate);
router.delete("/storage", admin.requirePermission("settings", "edit"), storage.onDelete);


module.exports = router;
