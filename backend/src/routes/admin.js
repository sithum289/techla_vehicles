const express = require('express');
const router = express.Router();
const admin = require('../controllers/adminController');
const { requireAdminPanel, requirePermission } = require('../middleware/auth');

router.get('/overview', requireAdminPanel, admin.getOverview);

router.get('/users', requirePermission('users', 'canView'), admin.listUsers);
router.patch('/users/:id', requirePermission('users', 'canEdit'), admin.updateUser);

router.get('/dealers', requirePermission('dealers', 'canView'), admin.listDealers);
router.patch('/dealers/:id', requirePermission('dealers', 'canEdit'), admin.updateDealer);

router.get('/vehicles', requirePermission('vehicles', 'canView'), admin.listVehicles);
router.patch('/vehicles/:id/approve', requirePermission('approvals', 'canEdit'), admin.approveVehicle);
router.patch('/vehicles/:id/reject', requirePermission('approvals', 'canEdit'), admin.rejectVehicle);
router.patch('/vehicles/:id', requirePermission('vehicles', 'canEdit'), admin.updateVehicleStatus);

router.get('/payments', requirePermission('payments', 'canView'), admin.listPayments);
router.patch('/payments/:id', requirePermission('payments', 'canEdit'), admin.updatePayment);

router.get('/reports', requirePermission('reports', 'canView'), admin.listReports);
router.patch('/reports/:id', requirePermission('reports', 'canEdit'), admin.updateReport);

router.get('/settings', requirePermission('settings', 'canView'), admin.getSettings);
router.put('/settings', requirePermission('settings', 'canEdit'), admin.updateSettings);

router.get('/admin-users', requirePermission('admin_users', 'canView'), admin.listAdminUsers);
router.post('/admin-users', requirePermission('admin_users', 'canCreate'), admin.createAdminUser);
router.patch('/admin-users/:id', requirePermission('admin_users', 'canEdit'), admin.updateAdminUser);
router.delete('/admin-users/:id', requirePermission('admin_users', 'canDelete'), admin.deleteAdminUser);

router.get('/roles', requirePermission('roles', 'canView'), admin.listRoles);
router.put('/roles/:id/permissions', requirePermission('roles', 'canEdit'), admin.updateRolePermissions);

router.get('/audit-logs', requirePermission('audit_logs', 'canView'), admin.listAuditLogs);

module.exports = router;
