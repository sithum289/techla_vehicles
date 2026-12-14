const bcrypt = require('bcrypt');
const prisma = require('../db');
const { recordAuditLog } = require('../utils/audit');
const { createNotification } = require('../utils/notifications');

// ==================== OVERVIEW ====================
exports.getOverview = async (req, res) => {
  try {
    const [
      totalUsers,
      totalDealers,
      adCountsRaw,
      paidRevenueAgg,
      pendingPaymentsCount,
      openReportsCount,
      recentAds,
      recentPayments,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.dealer.count(),
      prisma.vehicle.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.advertisementPayment.aggregate({
        where: { status: 'PAID' },
        _sum: { amountLkr: true },
      }),
      prisma.advertisementPayment.count({ where: { status: 'PENDING', amountLkr: { gt: 0 } } }),
      prisma.reportedAdvertisement.count({ where: { status: { in: ['OPEN', 'INVESTIGATING'] } } }),
      prisma.vehicle.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          title: true,
          price: true,
          status: true,
          district: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
      }),
      prisma.advertisementPayment.findMany({
        where: { amountLkr: { gt: 0 } },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: {
          user: { select: { name: true, email: true } },
          package: { select: { name: true } },
          vehicle: { select: { id: true, title: true } },
        },
      }),
    ]);

    const adCounts = {
      PUBLISHED: 0,
      PENDING_APPROVAL: 0,
      REJECTED: 0,
      EXPIRED: 0,
      SOLD: 0,
    };
    let totalAds = 0;
    for (const r of adCountsRaw) {
      adCounts[r.status] = r._count._all;
      totalAds += r._count._all;
    }

    res.json({
      totalUsers,
      totalDealers,
      totalAdvertisements: totalAds,
      activeAdvertisements: adCounts.PUBLISHED,
      pendingAdvertisements: adCounts.PENDING_APPROVAL,
      rejectedAdvertisements: adCounts.REJECTED,
      soldAdvertisements: adCounts.SOLD,
      expiredAdvertisements: adCounts.EXPIRED,
      totalRevenueLkr: paidRevenueAgg._sum.amountLkr || 0,
      pendingPayments: pendingPaymentsCount,
      openReports: openReportsCount,
      recentAds,
      recentPayments,
    });
  } catch (error) {
    console.error('[Admin] getOverview error:', error);
    res.status(500).json({ error: 'Failed to load admin overview' });
  }
};

// ==================== USERS ====================
exports.listUsers = async (req, res) => {
  try {
    const { q, role, page = 1, limit = 25 } = req.query;
    const take = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;

    const where = {};
    if (role && role !== 'ALL') where.role = role;
    if (q) {
      where.OR = [
        { email: { contains: String(q).trim(), mode: 'insensitive' } },
        { name: { contains: String(q).trim(), mode: 'insensitive' } },
        { phone: { contains: String(q).trim(), mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          isEmailVerified: true,
          isActive: true,
          isBanned: true,
          banReason: true,
          lastLoginAt: true,
          createdAt: true,
          profile: { select: { nicNumber: true, district: true } },
          _count: { select: { vehicles: true, payments: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ items, total, page: Number(page) || 1, totalPages: Math.ceil(total / take) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to list users' });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive, isBanned, banReason, isEmailVerified, role } = req.body;

    if (id === req.user.id && (isBanned === true || isActive === false)) {
      return res.status(400).json({ error: 'You cannot suspend your own account' });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(isBanned !== undefined ? { isBanned: Boolean(isBanned) } : {}),
        ...(banReason !== undefined ? { banReason } : {}),
        ...(isEmailVerified !== undefined ? { isEmailVerified: Boolean(isEmailVerified) } : {}),
        ...(role !== undefined && req.user.role === 'SUPER_ADMIN' ? { role } : {}),
      },
      select: { id: true, email: true, name: true, role: true, isActive: true, isBanned: true, isEmailVerified: true },
    });

    await recordAuditLog({ req, action: 'UPDATE_USER', entityType: 'User', entityId: id, details: { isActive, isBanned, role } });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update user' });
  }
};

// ==================== DEALERS ====================
exports.listDealers = async (req, res) => {
  try {
    const { status, q, page = 1, limit = 25 } = req.query;
    const take = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;

    const where = {};
    if (status && status !== 'ALL') where.status = status;
    if (q) {
      where.OR = [
        { businessName: { contains: String(q).trim(), mode: 'insensitive' } },
        { district: { contains: String(q).trim(), mode: 'insensitive' } },
        { email: { contains: String(q).trim(), mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.dealer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          user: { select: { id: true, name: true, email: true, profile: { select: { nicNumber: true } } } },
          _count: { select: { vehicles: true } },
        },
      }),
      prisma.dealer.count({ where }),
    ]);

    res.json({ items, total, page: Number(page) || 1, totalPages: Math.ceil(total / take) });
  } catch {
    res.status(500).json({ error: 'Failed to list dealers' });
  }
};

exports.updateDealer = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, isVerified } = req.body;
    const updated = await prisma.dealer.update({
      where: { id },
      data: {
        ...(status !== undefined ? { status } : {}),
        ...(isVerified !== undefined
          ? { isVerified: Boolean(isVerified), verifiedAt: isVerified ? new Date() : null }
          : {}),
      },
    });
    await recordAuditLog({ req, action: 'UPDATE_DEALER', entityType: 'Dealer', entityId: id, details: { status, isVerified } });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update dealer' });
  }
};

// ==================== ADVERTISEMENTS & APPROVALS ====================
exports.listVehicles = async (req, res) => {
  try {
    const { status, q, page = 1, limit = 25 } = req.query;
    const take = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;

    const where = {};
    if (status && status !== 'ALL') where.status = status;
    if (q) {
      where.OR = [
        { title: { contains: String(q).trim(), mode: 'insensitive' } },
        { district: { contains: String(q).trim(), mode: 'insensitive' } },
        { sellerName: { contains: String(q).trim(), mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          category: { select: { name: true } },
          brand: { select: { name: true } },
          model: { select: { name: true } },
          package: { select: { name: true, priceLkr: true } },
          user: { select: { id: true, name: true, email: true, profile: { select: { nicNumber: true } } } },
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
          payments: { orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, status: true, amountLkr: true, referenceCode: true } },
        },
      }),
      prisma.vehicle.count({ where }),
    ]);

    res.json({ items, total, page: Number(page) || 1, totalPages: Math.ceil(total / take) });
  } catch (error) {
    console.error('[Admin] listVehicles error:', error);
    res.status(500).json({ error: 'Failed to list advertisements' });
  }
};

exports.approveVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const vehicle = await prisma.vehicle.findUnique({ where: { id }, include: { package: true } });
    if (!vehicle) return res.status(404).json({ error: 'Advertisement not found' });

    const days = vehicle.package?.durationDays || 30;
    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        rejectionReason: null,
        approvedAt: new Date(),
        approvedById: req.user.id,
        expiresAt: vehicle.expiresAt || new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      },
    });

    await createNotification({
      userId: vehicle.userId,
      title: 'Advertisement Approved & Live!',
      message: `Your vehicle "${vehicle.title}" is now published on Techla Vehicles.`,
      type: 'APPROVAL',
      link: `/vehicles/${vehicle.slug}/${vehicle.id}`,
    });

    await recordAuditLog({ req, action: 'APPROVE_VEHICLE', entityType: 'Vehicle', entityId: id, details: { title: vehicle.title } });
    res.json({ message: 'Advertisement approved and published', vehicle: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to approve advertisement' });
  }
};

exports.rejectVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { reason } = req.body;
    const vehicle = await prisma.vehicle.findUnique({ where: { id } });
    if (!vehicle) return res.status(404).json({ error: 'Advertisement not found' });

    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionReason: reason || 'Does not meet marketplace guidelines',
      },
    });

    await createNotification({
      userId: vehicle.userId,
      title: 'Advertisement Rejected',
      message: `Your ad "${vehicle.title}" was rejected: ${updated.rejectionReason}`,
      type: 'ALERT',
      link: '/dashboard',
    });

    await recordAuditLog({ req, action: 'REJECT_VEHICLE', entityType: 'Vehicle', entityId: id, details: { reason } });
    res.json({ message: 'Advertisement rejected', vehicle: updated });
  } catch {
    res.status(500).json({ error: 'Failed to reject advertisement' });
  }
};

exports.updateVehicleStatus = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, isFeatured, isHomepage, isTopAd } = req.body;
    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        ...(status !== undefined ? { status } : {}),
        ...(isFeatured !== undefined ? { isFeatured: Boolean(isFeatured) } : {}),
        ...(isHomepage !== undefined ? { isHomepage: Boolean(isHomepage) } : {}),
        ...(isTopAd !== undefined ? { isTopAd: Boolean(isTopAd) } : {}),
      },
    });
    await recordAuditLog({ req, action: 'UPDATE_VEHICLE_ADMIN', entityType: 'Vehicle', entityId: id, details: { status, isFeatured, isHomepage, isTopAd } });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update advertisement' });
  }
};

// ==================== PAYMENTS ====================
exports.listPayments = async (req, res) => {
  try {
    const { status, page = 1, limit = 25 } = req.query;
    const take = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;

    const where = {};
    if (status && status !== 'ALL') where.status = status;

    const [items, total] = await Promise.all([
      prisma.advertisementPayment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          package: { select: { id: true, name: true, priceLkr: true } },
          vehicle: { select: { id: true, title: true, slug: true, status: true } },
        },
      }),
      prisma.advertisementPayment.count({ where }),
    ]);

    res.json({ items, total, page: Number(page) || 1, totalPages: Math.ceil(total / take) });
  } catch {
    res.status(500).json({ error: 'Failed to list payments' });
  }
};

exports.updatePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const payment = await prisma.advertisementPayment.findUnique({
      where: { id },
      include: { package: true, vehicle: true },
    });
    if (!payment) return res.status(404).json({ error: 'Payment not found' });

    const updated = await prisma.advertisementPayment.update({
      where: { id },
      data: {
        ...(status !== undefined ? { status } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(status === 'PAID' ? { verifiedById: req.user.id, verifiedAt: new Date() } : {}),
      },
    });

    // Activate package perks & publish vehicle when payment is marked PAID
    if (status === 'PAID' && payment.vehicle && payment.package) {
      const pkg = payment.package;
      await prisma.vehicle.update({
        where: { id: payment.vehicleId },
        data: {
          packageId: pkg.id,
          isFeatured: pkg.isFeatured,
          isHomepage: pkg.isHomepage,
          isTopAd: pkg.isTopListing,
          bumpUpsRemaining: pkg.bumpUpsCount,
          expiresAt: new Date(Date.now() + pkg.durationDays * 24 * 60 * 60 * 1000),
          status: 'PUBLISHED',
          approvedAt: new Date(),
          approvedById: req.user.id,
        },
      });

      await createNotification({
        userId: payment.userId,
        title: 'Payment Verified & Package Activated!',
        message: `Your payment (${payment.referenceCode}) for ${pkg.name} has been verified. Your vehicle ad is now live!`,
        type: 'PAYMENT',
        link: `/vehicles/${payment.vehicle.slug}/${payment.vehicle.id}`,
      });
    }

    await recordAuditLog({ req, action: 'UPDATE_PAYMENT', entityType: 'AdvertisementPayment', entityId: id, details: { status } });
    res.json({ message: 'Payment updated', payment: updated });
  } catch (error) {
    console.error('[Admin] updatePayment error:', error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
};

// ==================== REPORTS & COMPLAINTS ====================
exports.listReports = async (req, res) => {
  try {
    const { type, status } = req.query;
    const where = {};
    if (type && type !== 'ALL') where.type = type;
    if (status && status !== 'ALL') where.status = status;

    const items = await prisma.reportedAdvertisement.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        vehicle: { select: { id: true, title: true, slug: true, status: true } },
        reporter: { select: { id: true, name: true, email: true } },
      },
    });
    res.json(items);
  } catch {
    res.status(500).json({ error: 'Failed to list reports' });
  }
};

exports.updateReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    const updated = await prisma.reportedAdvertisement.update({
      where: { id },
      data: {
        ...(status !== undefined ? { status } : {}),
        ...(adminNotes !== undefined ? { adminNotes } : {}),
        ...(status === 'RESOLVED' || status === 'DISMISSED'
          ? { resolvedById: req.user.id, resolvedAt: new Date() }
          : {}),
      },
    });
    await recordAuditLog({ req, action: 'UPDATE_REPORT', entityType: 'ReportedAdvertisement', entityId: id, details: { status } });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update report' });
  }
};

// ==================== WEBSITE SETTINGS ====================
exports.getSettings = async (req, res) => {
  try {
    const settings = await prisma.websiteSetting.upsert({
      where: { id: 'global_settings' },
      update: {},
      create: { id: 'global_settings' },
    });
    res.json(settings);
  } catch {
    res.status(500).json({ error: 'Failed to load settings' });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const allowed = [
      'siteName', 'siteUrl', 'tagline', 'hotlinePhone', 'whatsappNumber', 'supportEmail',
      'address', 'maxImagesFree', 'defaultAdDurationDays', 'requireAdApproval',
      'enableBankTransfer', 'bankName', 'bankAccountName', 'bankAccountNumber',
      'bankBranch', 'bankInstructions', 'smtpHost', 'smtpPort', 'smtpUser', 'smtpPass',
      'smtpFrom', 'seoTitle', 'seoDescription', 'maintenanceMode',
    ];
    const data = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) data[k] = req.body[k];
    }
    if (data.maxImagesFree !== undefined) data.maxImagesFree = Number(data.maxImagesFree);
    if (data.defaultAdDurationDays !== undefined) data.defaultAdDurationDays = Number(data.defaultAdDurationDays);
    if (data.smtpPort !== undefined && data.smtpPort !== '') data.smtpPort = Number(data.smtpPort);

    const updated = await prisma.websiteSetting.upsert({
      where: { id: 'global_settings' },
      update: data,
      create: { id: 'global_settings', ...data },
    });
    await recordAuditLog({ req, action: 'UPDATE_SETTINGS', entityType: 'WebsiteSetting', entityId: 'global_settings' });
    res.json({ message: 'Website settings saved', settings: updated });
  } catch (error) {
    console.error('[Admin] updateSettings error:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
};

// ==================== ADMIN USERS & ROLES ====================
exports.listAdminUsers = async (req, res) => {
  try {
    const items = await prisma.adminUser.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, email: true, name: true, phone: true, role: true, isActive: true, lastLoginAt: true } },
        role: true,
      },
    });
    res.json(items);
  } catch {
    res.status(500).json({ error: 'Failed to list admin users' });
  }
};

exports.createAdminUser = async (req, res) => {
  try {
    const { email, name, password, roleId, department } = req.body;
    if (!email || !roleId) {
      return res.status(400).json({ error: 'Email and role are required' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const role = await prisma.adminRole.findUnique({ where: { id: roleId } });
    if (!role) return res.status(404).json({ error: 'Role not found' });

    let user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user) {
      if (!password || String(password).length < 6) {
        return res.status(400).json({ error: 'Password (min 6 chars) is required for a new admin user' });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      user = await prisma.user.create({
        data: {
          email: cleanEmail,
          name: name || cleanEmail.split('@')[0],
          password: hashedPassword,
          role: role.name,
          isEmailVerified: true,
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { role: role.name },
      });
    }

    const adminUser = await prisma.adminUser.upsert({
      where: { userId: user.id },
      update: { roleId: role.id, department: department || null, isActive: true },
      create: { userId: user.id, roleId: role.id, department: department || null, isActive: true },
      include: { user: { select: { id: true, email: true, name: true, role: true } }, role: true },
    });

    await recordAuditLog({ req, action: 'CREATE_ADMIN_USER', entityType: 'AdminUser', entityId: adminUser.id, details: { email: cleanEmail, role: role.name } });
    res.status(201).json(adminUser);
  } catch (error) {
    console.error('[Admin] createAdminUser error:', error);
    res.status(500).json({ error: 'Failed to create admin user' });
  }
};

exports.updateAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { roleId, department, isActive } = req.body;
    const existing = await prisma.adminUser.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Admin user not found' });

    let roleName;
    if (roleId) {
      const r = await prisma.adminRole.findUnique({ where: { id: roleId } });
      if (r) roleName = r.name;
    }

    const updated = await prisma.adminUser.update({
      where: { id },
      data: {
        ...(roleId ? { roleId } : {}),
        ...(department !== undefined ? { department } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
      include: { user: { select: { id: true, email: true, name: true, role: true } }, role: true },
    });

    if (roleName) {
      await prisma.user.update({ where: { id: existing.userId }, data: { role: roleName } });
    }

    await recordAuditLog({ req, action: 'UPDATE_ADMIN_USER', entityType: 'AdminUser', entityId: id, details: { roleId, isActive } });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update admin user' });
  }
};

exports.deleteAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.adminUser.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Admin user not found' });
    if (existing.userId === req.user.id) {
      return res.status(400).json({ error: 'You cannot remove your own admin access' });
    }
    await prisma.adminUser.delete({ where: { id } });
    await prisma.user.update({ where: { id: existing.userId }, data: { role: 'USER' } });
    await recordAuditLog({ req, action: 'REMOVE_ADMIN_USER', entityType: 'AdminUser', entityId: id });
    res.json({ message: 'Admin privileges removed' });
  } catch {
    res.status(500).json({ error: 'Failed to remove admin user' });
  }
};

exports.listRoles = async (req, res) => {
  try {
    const roles = await prisma.adminRole.findMany({
      orderBy: { name: 'asc' },
      include: {
        permissions: { orderBy: { module: 'asc' } },
        _count: { select: { adminUsers: true } },
      },
    });
    res.json(roles);
  } catch {
    res.status(500).json({ error: 'Failed to list roles' });
  }
};

exports.updateRolePermissions = async (req, res) => {
  try {
    const { id } = req.params;
    const { permissions } = req.body;
    if (!Array.isArray(permissions)) {
      return res.status(400).json({ error: 'Permissions array is required' });
    }

    for (const p of permissions) {
      if (!p.module) continue;
      await prisma.adminPermission.upsert({
        where: { roleId_module: { roleId: id, module: p.module } },
        update: {
          canView: Boolean(p.canView),
          canCreate: Boolean(p.canCreate),
          canEdit: Boolean(p.canEdit),
          canDelete: Boolean(p.canDelete),
        },
        create: {
          roleId: id,
          module: p.module,
          canView: Boolean(p.canView),
          canCreate: Boolean(p.canCreate),
          canEdit: Boolean(p.canEdit),
          canDelete: Boolean(p.canDelete),
        },
      });
    }

    await recordAuditLog({ req, action: 'UPDATE_ROLE_PERMISSIONS', entityType: 'AdminRole', entityId: id });
    const updated = await prisma.adminRole.findUnique({
      where: { id },
      include: { permissions: { orderBy: { module: 'asc' } } },
    });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update role permissions' });
  }
};

// ==================== AUDIT LOGS ====================
exports.listAuditLogs = async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
    res.json(logs);
  } catch {
    res.status(500).json({ error: 'Failed to list audit logs' });
  }
};
