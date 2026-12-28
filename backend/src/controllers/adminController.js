const bcrypt = require('bcrypt');
const { db } = require('../firebase');
const { newId, serializeDoc, serializeSnap, getCollectionMap } = require('../utils/firestoreHelpers');
const { recordAuditLog } = require('../utils/audit');
const { createNotification } = require('../utils/notifications');

// ==================== OVERVIEW ====================
exports.getOverview = async (req, res) => {
  try {
    const [uSnap, dSnap, vSnap, pSnap, rSnap] = await Promise.all([
      db.collection('users').get(),
      db.collection('dealers').get(),
      db.collection('vehicles').get(),
      db.collection('payments').get(),
      db.collection('reports').get(),
    ]);

    const adCounts = { PUBLISHED: 0, PENDING_APPROVAL: 0, REJECTED: 0, EXPIRED: 0, SOLD: 0 };
    const vehicles = serializeSnap(vSnap);
    for (const v of vehicles) {
      if (adCounts[v.status] !== undefined) adCounts[v.status]++;
    }

    const payments = serializeSnap(pSnap);
    let totalRevenueLkr = 0;
    let pendingPayments = 0;
    for (const p of payments) {
      if (p.status === 'PAID') totalRevenueLkr += Number(p.amountLkr || 0);
      if (p.status === 'PENDING' && Number(p.amountLkr || 0) > 0) pendingPayments++;
    }

    const openReports = serializeSnap(rSnap).filter((r) => r.status === 'OPEN' || r.status === 'INVESTIGATING').length;

    res.json({
      totalUsers: uSnap.size,
      totalDealers: dSnap.size,
      totalAdvertisements: vehicles.length,
      activeAdvertisements: adCounts.PUBLISHED,
      pendingAdvertisements: adCounts.PENDING_APPROVAL,
      rejectedAdvertisements: adCounts.REJECTED,
      soldAdvertisements: adCounts.SOLD,
      expiredAdvertisements: adCounts.EXPIRED,
      totalRevenueLkr,
      pendingPayments,
      openReports,
      recentAds: vehicles.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6),
      recentPayments: payments.filter((p) => Number(p.amountLkr || 0) > 0).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6),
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
    const currentPage = Math.max(1, Number(page) || 1);

    const [uSnap, pMap, vSnap] = await Promise.all([
      db.collection('users').get(),
      getCollectionMap('userProfiles'),
      db.collection('vehicles').get(),
    ]);

    const vCountByUser = {};
    for (const d of vSnap.docs) {
      const uid = d.data().userId;
      if (uid) vCountByUser[uid] = (vCountByUser[uid] || 0) + 1;
    }

    let items = serializeSnap(uSnap);
    if (role && role !== 'ALL') items = items.filter((u) => u.role === role);
    if (q) {
      const term = String(q).trim().toLowerCase();
      items = items.filter(
        (u) =>
          (u.email || '').toLowerCase().includes(term) ||
          (u.name || '').toLowerCase().includes(term) ||
          (u.phone || '').toLowerCase().includes(term)
      );
    }
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const total = items.length;
    const sliced = items.slice((currentPage - 1) * take, currentPage * take).map((u) => {
      const { password, ...safe } = u;
      const prof = pMap.get(u.id);
      return {
        ...safe,
        profile: prof ? { nicNumber: prof.nicNumber || null, district: prof.district || null } : null,
        _count: { vehicles: vCountByUser[u.id] || 0 },
      };
    });

    res.json({ items: sliced, total, page: currentPage, totalPages: Math.ceil(total / take) });
  } catch {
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

    const updates = { updatedAt: new Date().toISOString() };
    if (isActive !== undefined) updates.isActive = Boolean(isActive);
    if (isBanned !== undefined) updates.isBanned = Boolean(isBanned);
    if (banReason !== undefined) updates.banReason = banReason;
    if (isEmailVerified !== undefined) updates.isEmailVerified = Boolean(isEmailVerified);
    if (role !== undefined && req.user.role === 'SUPER_ADMIN') updates.role = role;

    await db.collection('users').doc(id).update(updates);
    await recordAuditLog({ req, action: 'UPDATE_USER', entityType: 'User', entityId: id, details: { isActive, isBanned, role } });
    res.json({ id, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update user' });
  }
};

// ==================== DEALERS ====================
exports.listDealers = async (req, res) => {
  try {
    const { status, q, page = 1, limit = 25 } = req.query;
    const take = Math.min(100, Math.max(1, Number(limit) || 25));
    const currentPage = Math.max(1, Number(page) || 1);

    const [dSnap, vSnap] = await Promise.all([db.collection('dealers').get(), db.collection('vehicles').get()]);
    const vCount = {};
    for (const d of vSnap.docs) {
      const did = d.data().dealerId;
      if (did) vCount[did] = (vCount[did] || 0) + 1;
    }

    let items = serializeSnap(dSnap);
    if (status && status !== 'ALL') items = items.filter((d) => d.status === status);
    if (q) {
      const term = String(q).trim().toLowerCase();
      items = items.filter(
        (d) => (d.businessName || '').toLowerCase().includes(term) || (d.district || '').toLowerCase().includes(term)
      );
    }
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const total = items.length;
    const sliced = items.slice((currentPage - 1) * take, currentPage * take).map((d) => ({
      ...d,
      _count: { vehicles: vCount[d.id] || 0 },
    }));
    res.json({ items: sliced, total, page: currentPage, totalPages: Math.ceil(total / take) });
  } catch {
    res.status(500).json({ error: 'Failed to list dealers' });
  }
};

exports.updateDealer = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, isVerified } = req.body;
    const updates = { updatedAt: new Date().toISOString() };
    if (status !== undefined) updates.status = status;
    if (isVerified !== undefined) {
      updates.isVerified = Boolean(isVerified);
      updates.verifiedAt = isVerified ? new Date().toISOString() : null;
    }
    await db.collection('dealers').doc(id).update(updates);
    await recordAuditLog({ req, action: 'UPDATE_DEALER', entityType: 'Dealer', entityId: id, details: { status, isVerified } });
    res.json({ id, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update dealer' });
  }
};

// ==================== ADVERTISEMENTS & APPROVALS ====================
exports.listVehicles = async (req, res) => {
  try {
    const { status, q, page = 1, limit = 25 } = req.query;
    const take = Math.min(100, Math.max(1, Number(limit) || 25));
    const currentPage = Math.max(1, Number(page) || 1);

    const [vSnap, userMap, profMap, catMap, brandMap, pkgMap] = await Promise.all([
      db.collection('vehicles').get(),
      getCollectionMap('users'),
      getCollectionMap('userProfiles'),
      getCollectionMap('categories'),
      getCollectionMap('brands'),
      getCollectionMap('packages'),
    ]);

    let items = serializeSnap(vSnap);
    if (status && status !== 'ALL') items = items.filter((v) => v.status === status);
    if (q) {
      const term = String(q).trim().toLowerCase();
      items = items.filter(
        (v) =>
          (v.title || '').toLowerCase().includes(term) ||
          (v.district || '').toLowerCase().includes(term) ||
          (v.sellerName || '').toLowerCase().includes(term)
      );
    }
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const total = items.length;
    const sliced = items.slice((currentPage - 1) * take, currentPage * take).map((v) => {
      const u = userMap.get(v.userId);
      const prof = profMap.get(v.userId);
      return {
        ...v,
        id: Number(v.id),
        category: catMap.get(v.categoryId) || null,
        brand: brandMap.get(v.brandId) || null,
        package: v.packageId ? pkgMap.get(v.packageId) || null : null,
        user: u ? { id: u.id, name: u.name, email: u.email, profile: { nicNumber: prof?.nicNumber || null } } : null,
        images: v.primaryImage ? [{ id: 'primary', url: v.primaryImage, isPrimary: true }] : [],
      };
    });

    res.json({ items: sliced, total, page: currentPage, totalPages: Math.ceil(total / take) });
  } catch (error) {
    console.error('[Admin] listVehicles error:', error);
    res.status(500).json({ error: 'Failed to list advertisements' });
  }
};

exports.approveVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const doc = await db.collection('vehicles').doc(String(id)).get();
    if (!doc.exists) return res.status(404).json({ error: 'Advertisement not found' });
    const v = serializeDoc(doc);

    const pkgDoc = v.packageId ? await db.collection('packages').doc(v.packageId).get() : null;
    const days = pkgDoc && pkgDoc.exists ? Number(pkgDoc.data().durationDays || 30) : 30;
    const now = new Date().toISOString();

    const updates = {
      status: 'PUBLISHED',
      rejectionReason: null,
      approvedAt: now,
      approvedById: req.user.id,
      expiresAt: v.expiresAt || new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: now,
    };
    await doc.ref.update(updates);

    await createNotification({
      userId: v.userId,
      title: 'Advertisement Approved & Live!',
      message: `Your vehicle "${v.title}" is now published on Techla Vehicles.`,
      type: 'APPROVAL',
      link: `/vehicles/${v.slug}/${id}`,
    });

    await recordAuditLog({ req, action: 'APPROVE_VEHICLE', entityType: 'Vehicle', entityId: id, details: { title: v.title } });
    res.json({ message: 'Advertisement approved and published', vehicle: { ...v, ...updates, id } });
  } catch {
    res.status(500).json({ error: 'Failed to approve advertisement' });
  }
};

exports.rejectVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { reason } = req.body;
    const doc = await db.collection('vehicles').doc(String(id)).get();
    if (!doc.exists) return res.status(404).json({ error: 'Advertisement not found' });
    const v = serializeDoc(doc);

    const rejectionReason = reason || 'Does not meet marketplace guidelines';
    await doc.ref.update({ status: 'REJECTED', rejectionReason, updatedAt: new Date().toISOString() });

    await createNotification({
      userId: v.userId,
      title: 'Advertisement Rejected',
      message: `Your ad "${v.title}" was rejected: ${rejectionReason}`,
      type: 'ALERT',
      link: '/dashboard',
    });

    await recordAuditLog({ req, action: 'REJECT_VEHICLE', entityType: 'Vehicle', entityId: id, details: { reason: rejectionReason } });
    res.json({ message: 'Advertisement rejected', vehicle: { ...v, id, status: 'REJECTED', rejectionReason } });
  } catch {
    res.status(500).json({ error: 'Failed to reject advertisement' });
  }
};

exports.updateVehicleStatus = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, isFeatured, isHomepage, isTopAd } = req.body;
    const updates = { updatedAt: new Date().toISOString() };
    if (status !== undefined) updates.status = status;
    if (isFeatured !== undefined) updates.isFeatured = Boolean(isFeatured);
    if (isHomepage !== undefined) updates.isHomepage = Boolean(isHomepage);
    if (isTopAd !== undefined) updates.isTopAd = Boolean(isTopAd);

    await db.collection('vehicles').doc(String(id)).update(updates);
    await recordAuditLog({ req, action: 'UPDATE_VEHICLE_ADMIN', entityType: 'Vehicle', entityId: id, details: updates });
    res.json({ id, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update advertisement' });
  }
};

// ==================== PAYMENTS ====================
exports.listPayments = async (req, res) => {
  try {
    const { status, page = 1, limit = 25 } = req.query;
    const take = Math.min(100, Math.max(1, Number(limit) || 25));
    const currentPage = Math.max(1, Number(page) || 1);

    const [pSnap, userMap, pkgMap, vMap] = await Promise.all([
      db.collection('payments').get(),
      getCollectionMap('users'),
      getCollectionMap('packages'),
      getCollectionMap('vehicles'),
    ]);

    let items = serializeSnap(pSnap);
    if (status && status !== 'ALL') items = items.filter((p) => p.status === status);
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const total = items.length;
    const sliced = items.slice((currentPage - 1) * take, currentPage * take).map((p) => {
      const u = userMap.get(p.userId);
      const v = vMap.get(String(p.vehicleId));
      return {
        ...p,
        user: u ? { id: u.id, name: u.name, email: u.email, phone: u.phone } : null,
        package: pkgMap.get(p.packageId) || null,
        vehicle: v ? { id: Number(v.id), title: v.title, slug: v.slug, status: v.status } : null,
      };
    });

    res.json({ items: sliced, total, page: currentPage, totalPages: Math.ceil(total / take) });
  } catch {
    res.status(500).json({ error: 'Failed to list payments' });
  }
};

exports.updatePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const doc = await db.collection('payments').doc(id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Payment not found' });
    const payment = serializeDoc(doc);

    const now = new Date().toISOString();
    const updates = { updatedAt: now };
    if (status !== undefined) updates.status = status;
    if (notes !== undefined) updates.notes = notes;
    if (status === 'PAID') {
      updates.verifiedById = req.user.id;
      updates.verifiedAt = now;
    }

    await doc.ref.update(updates);

    if (status === 'PAID') {
      const [vDoc, pkgDoc] = await Promise.all([
        db.collection('vehicles').doc(String(payment.vehicleId)).get(),
        db.collection('packages').doc(payment.packageId).get(),
      ]);
      if (vDoc.exists && pkgDoc.exists) {
        const pkg = serializeDoc(pkgDoc);
        const v = serializeDoc(vDoc);
        await vDoc.ref.update({
          packageId: pkg.id,
          isFeatured: Boolean(pkg.isFeatured),
          isHomepage: Boolean(pkg.isHomepage),
          isTopAd: Boolean(pkg.isTopListing),
          bumpUpsRemaining: Number(pkg.bumpUpsCount || 0),
          expiresAt: new Date(Date.now() + (pkg.durationDays || 30) * 24 * 60 * 60 * 1000).toISOString(),
          status: 'PUBLISHED',
          approvedAt: now,
          approvedById: req.user.id,
          updatedAt: now,
        });

        await createNotification({
          userId: payment.userId,
          title: 'Payment Verified & Package Activated!',
          message: `Your payment (${payment.referenceCode}) for ${pkg.name} has been verified. Your vehicle ad is now live!`,
          type: 'PAYMENT',
          link: `/vehicles/${v.slug}/${v.id}`,
        });
      }
    }

    await recordAuditLog({ req, action: 'UPDATE_PAYMENT', entityType: 'AdvertisementPayment', entityId: id, details: { status } });
    res.json({ message: 'Payment updated', payment: { ...payment, ...updates } });
  } catch (error) {
    console.error('[Admin] updatePayment error:', error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
};

// ==================== REPORTS & COMPLAINTS ====================
exports.listReports = async (req, res) => {
  try {
    const { type, status } = req.query;
    const [rSnap, vMap] = await Promise.all([db.collection('reports').get(), getCollectionMap('vehicles')]);
    let items = serializeSnap(rSnap);
    if (type && type !== 'ALL') items = items.filter((r) => r.type === type);
    if (status && status !== 'ALL') items = items.filter((r) => r.status === status);
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(
      items.slice(0, 100).map((r) => {
        const v = r.vehicleId ? vMap.get(String(r.vehicleId)) : null;
        return { ...r, vehicle: v ? { id: Number(v.id), title: v.title, slug: v.slug, status: v.status } : null };
      })
    );
  } catch {
    res.status(500).json({ error: 'Failed to list reports' });
  }
};

exports.updateReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    const now = new Date().toISOString();
    const updates = { updatedAt: now };
    if (status !== undefined) updates.status = status;
    if (adminNotes !== undefined) updates.adminNotes = adminNotes;
    if (status === 'RESOLVED' || status === 'DISMISSED') {
      updates.resolvedById = req.user.id;
      updates.resolvedAt = now;
    }
    await db.collection('reports').doc(id).update(updates);
    await recordAuditLog({ req, action: 'UPDATE_REPORT', entityType: 'ReportedAdvertisement', entityId: id, details: { status } });
    res.json({ id, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update report' });
  }
};

// ==================== WEBSITE SETTINGS ====================
exports.getSettings = async (req, res) => {
  try {
    const ref = db.collection('websiteSettings').doc('global_settings');
    const doc = await ref.get();
    if (!doc.exists) {
      const defaults = { id: 'global_settings', siteName: 'Techla Vehicles', siteUrl: 'https://techlavehicles.techla.lk', requireAdApproval: true, enableBankTransfer: true };
      await ref.set(defaults);
      return res.json(defaults);
    }
    res.json(serializeDoc(doc));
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
    const data = { id: 'global_settings', updatedAt: new Date().toISOString() };
    for (const k of allowed) {
      if (req.body[k] !== undefined) data[k] = req.body[k];
    }
    if (data.maxImagesFree !== undefined) data.maxImagesFree = Number(data.maxImagesFree);
    if (data.defaultAdDurationDays !== undefined) data.defaultAdDurationDays = Number(data.defaultAdDurationDays);
    if (data.smtpPort !== undefined && data.smtpPort !== '') data.smtpPort = Number(data.smtpPort);

    await db.collection('websiteSettings').doc('global_settings').set(data, { merge: true });
    await recordAuditLog({ req, action: 'UPDATE_SETTINGS', entityType: 'WebsiteSetting', entityId: 'global_settings' });
    res.json({ message: 'Website settings saved', settings: data });
  } catch {
    res.status(500).json({ error: 'Failed to update settings' });
  }
};

// ==================== ADMIN USERS & ROLES ====================
exports.listAdminUsers = async (req, res) => {
  try {
    const [auSnap, uMap, rMap] = await Promise.all([
      db.collection('adminUsers').get(),
      getCollectionMap('users'),
      getCollectionMap('adminRoles'),
    ]);
    const items = serializeSnap(auSnap).map((au) => {
      const u = uMap.get(au.userId);
      return {
        ...au,
        user: u ? { id: u.id, email: u.email, name: u.name, role: u.role, isActive: u.isActive, lastLoginAt: u.lastLoginAt } : null,
        role: rMap.get(au.roleId) || null,
      };
    });
    res.json(items);
  } catch {
    res.status(500).json({ error: 'Failed to list admin users' });
  }
};

exports.createAdminUser = async (req, res) => {
  try {
    const { email, name, password, roleId, department } = req.body;
    if (!email || !roleId) return res.status(400).json({ error: 'Email and role are required' });
    const cleanEmail = String(email).trim().toLowerCase();

    const roleDoc = await db.collection('adminRoles').doc(roleId).get();
    if (!roleDoc.exists) return res.status(404).json({ error: 'Role not found' });
    const role = serializeDoc(roleDoc);

    const now = new Date().toISOString();
    const uSnap = await db.collection('users').where('email', '==', cleanEmail).limit(1).get();
    let user;

    if (uSnap.empty) {
      if (!password || String(password).length < 6) {
        return res.status(400).json({ error: 'Password (min 6 chars) is required for a new admin user' });
      }
      const uid = newId();
      user = {
        id: uid,
        email: cleanEmail,
        name: name || cleanEmail.split('@')[0],
        password: await bcrypt.hash(password, 10),
        role: role.name,
        isEmailVerified: true,
        isActive: true,
        isBanned: false,
        createdAt: now,
        updatedAt: now,
      };
      await db.collection('users').doc(uid).set(user);
    } else {
      user = serializeDoc(uSnap.docs[0]);
      await uSnap.docs[0].ref.update({ role: role.name, updatedAt: now });
    }

    const existingAu = await db.collection('adminUsers').where('userId', '==', user.id).limit(1).get();
    const auId = existingAu.empty ? newId() : existingAu.docs[0].id;
    const auRecord = {
      id: auId,
      userId: user.id,
      roleId: role.id,
      department: department || null,
      isActive: true,
      createdAt: existingAu.empty ? now : existingAu.docs[0].data().createdAt,
      updatedAt: now,
    };
    await db.collection('adminUsers').doc(auId).set(auRecord, { merge: true });

    await recordAuditLog({ req, action: 'CREATE_ADMIN_USER', entityType: 'AdminUser', entityId: auId, details: { email: cleanEmail, role: role.name } });
    res.status(201).json({ ...auRecord, user: { id: user.id, email: user.email, name: user.name, role: role.name }, role });
  } catch (error) {
    console.error('[Admin] createAdminUser error:', error);
    res.status(500).json({ error: 'Failed to create admin user' });
  }
};

exports.updateAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { roleId, department, isActive } = req.body;
    const doc = await db.collection('adminUsers').doc(id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Admin user not found' });

    const updates = { updatedAt: new Date().toISOString() };
    if (roleId) {
      updates.roleId = roleId;
      const rDoc = await db.collection('adminRoles').doc(roleId).get();
      if (rDoc.exists) await db.collection('users').doc(doc.data().userId).update({ role: rDoc.data().name });
    }
    if (department !== undefined) updates.department = department;
    if (isActive !== undefined) updates.isActive = Boolean(isActive);

    await doc.ref.update(updates);
    await recordAuditLog({ req, action: 'UPDATE_ADMIN_USER', entityType: 'AdminUser', entityId: id, details: { roleId, isActive } });
    res.json({ id, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update admin user' });
  }
};

exports.deleteAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await db.collection('adminUsers').doc(id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Admin user not found' });
    if (doc.data().userId === req.user.id) return res.status(400).json({ error: 'You cannot remove your own admin access' });

    await doc.ref.delete();
    await db.collection('users').doc(doc.data().userId).update({ role: 'USER' });
    await recordAuditLog({ req, action: 'REMOVE_ADMIN_USER', entityType: 'AdminUser', entityId: id });
    res.json({ message: 'Admin privileges removed' });
  } catch {
    res.status(500).json({ error: 'Failed to remove admin user' });
  }
};

exports.listRoles = async (req, res) => {
  try {
    const [rSnap, pSnap, auSnap] = await Promise.all([
      db.collection('adminRoles').get(),
      db.collection('adminPermissions').get(),
      db.collection('adminUsers').get(),
    ]);
    const perms = serializeSnap(pSnap);
    const aus = serializeSnap(auSnap);
    const roles = serializeSnap(rSnap)
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      .map((r) => ({
        ...r,
        permissions: perms.filter((p) => p.roleId === r.id).sort((a, b) => (a.module || '').localeCompare(b.module || '')),
        _count: { adminUsers: aus.filter((a) => a.roleId === r.id).length },
      }));
    res.json(roles);
  } catch {
    res.status(500).json({ error: 'Failed to list roles' });
  }
};

exports.updateRolePermissions = async (req, res) => {
  try {
    const { id } = req.params;
    const { permissions } = req.body;
    if (!Array.isArray(permissions)) return res.status(400).json({ error: 'Permissions array is required' });

    const existingSnap = await db.collection('adminPermissions').where('roleId', '==', id).get();
    const byMod = new Map();
    existingSnap.docs.forEach((d) => byMod.set(d.data().module, d));

    const batch = db.batch();
    for (const p of permissions) {
      if (!p.module) continue;
      const existing = byMod.get(p.module);
      const docId = existing ? existing.id : newId();
      batch.set(
        db.collection('adminPermissions').doc(docId),
        {
          id: docId,
          roleId: id,
          module: p.module,
          canView: Boolean(p.canView),
          canCreate: Boolean(p.canCreate),
          canEdit: Boolean(p.canEdit),
          canDelete: Boolean(p.canDelete),
        },
        { merge: true }
      );
    }
    await batch.commit();

    await recordAuditLog({ req, action: 'UPDATE_ROLE_PERMISSIONS', entityType: 'AdminRole', entityId: id });
    const updatedPerms = await db.collection('adminPermissions').where('roleId', '==', id).get();
    res.json({ id, permissions: serializeSnap(updatedPerms) });
  } catch {
    res.status(500).json({ error: 'Failed to update role permissions' });
  }
};

// ==================== AUDIT LOGS ====================
exports.listAuditLogs = async (req, res) => {
  try {
    const snap = await db.collection('auditLogs').get();
    const logs = serializeSnap(snap)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 150);
    res.json(logs);
  } catch {
    res.status(500).json({ error: 'Failed to list audit logs' });
  }
};
