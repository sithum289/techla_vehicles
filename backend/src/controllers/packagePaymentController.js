const crypto = require('crypto');
const { db } = require('../firebase');
const { newId, serializeDoc, serializeSnap, getCollectionMap } = require('../utils/firestoreHelpers');
const { slugify } = require('../utils/sriLanka');
const { recordAuditLog } = require('../utils/audit');

// ==================== PACKAGES ====================
exports.getPackages = async (req, res) => {
  try {
    const includeInactive = req.query.all === 'true';
    const snap = await db.collection('packages').get();
    let pkgs = serializeSnap(snap);
    if (!includeInactive) pkgs = pkgs.filter((p) => p.isActive !== false);
    pkgs.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || (a.priceLkr || 0) - (b.priceLkr || 0));
    res.json(pkgs);
  } catch (error) {
    console.error('[Packages] getPackages error:', error);
    res.status(500).json({ error: 'Failed to load advertisement packages' });
  }
};

exports.createPackage = async (req, res) => {
  try {
    const {
      name, slug, description, priceLkr = 0, durationDays = 30, maxImages = 5,
      isFeatured = false, isHomepage = false, isTopListing = false, bumpUpsCount = 0,
      badgeColor = '#0072ff', isActive = true, sortOrder = 0,
    } = req.body;

    if (!name || String(name).trim().length < 2) return res.status(400).json({ error: 'Package name is required' });
    const cleanSlug = slugify(slug || name);
    const existing = await db.collection('packages').where('slug', '==', cleanSlug).limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'Package slug already exists' });

    const now = new Date().toISOString();
    const id = newId();
    const pkg = {
      id,
      name: String(name).trim(),
      slug: cleanSlug,
      description: description || null,
      priceLkr: cleanSlug === 'free' ? 0 : Math.max(0, Number(priceLkr) || 0),
      durationDays: Math.max(1, Number(durationDays) || 30),
      maxImages: Math.max(1, Math.min(30, Number(maxImages) || 5)),
      isFeatured: Boolean(isFeatured),
      isHomepage: Boolean(isHomepage),
      isTopListing: Boolean(isTopListing),
      bumpUpsCount: Math.max(0, Number(bumpUpsCount) || 0),
      badgeColor,
      isActive: Boolean(isActive),
      sortOrder: Number(sortOrder) || 0,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection('packages').doc(id).set(pkg);
    await recordAuditLog({ req, action: 'CREATE_PACKAGE', entityType: 'AdvertisementPackage', entityId: id, details: { name: pkg.name, priceLkr: pkg.priceLkr } });
    res.status(201).json(pkg);
  } catch {
    res.status(500).json({ error: 'Failed to create package' });
  }
};

exports.updatePackage = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await db.collection('packages').doc(id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Package not found' });
    const existing = serializeDoc(doc);

    const b = req.body;
    const updates = { updatedAt: new Date().toISOString() };
    if (b.name !== undefined) updates.name = String(b.name).trim();
    if (b.description !== undefined) updates.description = b.description;
    if (existing.slug === 'free') updates.priceLkr = 0;
    else if (b.priceLkr !== undefined) updates.priceLkr = Math.max(0, Number(b.priceLkr) || 0);
    if (b.durationDays !== undefined) updates.durationDays = Math.max(1, Number(b.durationDays));
    if (b.maxImages !== undefined) updates.maxImages = Math.max(1, Math.min(30, Number(b.maxImages)));
    if (b.isFeatured !== undefined) updates.isFeatured = Boolean(b.isFeatured);
    if (b.isHomepage !== undefined) updates.isHomepage = Boolean(b.isHomepage);
    if (b.isTopListing !== undefined) updates.isTopListing = Boolean(b.isTopListing);
    if (b.bumpUpsCount !== undefined) updates.bumpUpsCount = Math.max(0, Number(b.bumpUpsCount));
    if (b.badgeColor !== undefined) updates.badgeColor = b.badgeColor;
    if (b.isActive !== undefined) updates.isActive = Boolean(b.isActive);
    if (b.sortOrder !== undefined) updates.sortOrder = Number(b.sortOrder);

    await doc.ref.update(updates);
    await recordAuditLog({ req, action: 'UPDATE_PACKAGE', entityType: 'AdvertisementPackage', entityId: id, details: { priceLkr: updates.priceLkr } });
    res.json({ ...existing, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update package' });
  }
};

exports.deletePackage = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await db.collection('packages').doc(id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Package not found' });
    if (doc.data().slug === 'free') return res.status(400).json({ error: 'Cannot delete the Free Advertisement package' });

    const linked = await db.collection('payments').where('packageId', '==', id).limit(1).get();
    if (!linked.empty) return res.status(400).json({ error: 'Package has payment history. Deactivate it instead of deleting.' });

    await doc.ref.delete();
    await recordAuditLog({ req, action: 'DELETE_PACKAGE', entityType: 'AdvertisementPackage', entityId: id });
    res.json({ message: 'Package deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete package' });
  }
};

// ==================== PAYMENTS ====================
exports.getMyPayments = async (req, res) => {
  try {
    const [pSnap, pkgMap] = await Promise.all([
      db.collection('payments').where('userId', '==', req.user.id).get(),
      getCollectionMap('packages'),
    ]);

    const items = serializeSnap(pSnap).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const hydrated = await Promise.all(
      items.map(async (p) => {
        const vDoc = await db.collection('vehicles').doc(String(p.vehicleId)).get();
        const v = vDoc.exists ? serializeDoc(vDoc) : null;
        return {
          ...p,
          package: pkgMap.get(p.packageId) || null,
          vehicle: v ? { id: Number(v.id), title: v.title, slug: v.slug, status: v.status } : null,
        };
      })
    );
    res.json(hydrated);
  } catch (error) {
    console.error('[Payments] getMyPayments error:', error);
    res.status(500).json({ error: 'Failed to load payment history' });
  }
};

exports.createPayment = async (req, res) => {
  try {
    const { vehicleId, packageId, paymentMethod = 'BANK_TRANSFER', bankReference, bankSlipUrl, notes } = req.body;
    const vId = Number(vehicleId);
    if (!Number.isInteger(vId) || !packageId) return res.status(400).json({ error: 'Vehicle ID and Package ID are required' });

    const [vDoc, pkgDoc] = await Promise.all([
      db.collection('vehicles').doc(String(vId)).get(),
      db.collection('packages').doc(packageId).get(),
    ]);

    if (!vDoc.exists || vDoc.data().userId !== req.user.id) return res.status(404).json({ error: 'Vehicle advertisement not found' });
    if (!pkgDoc.exists || pkgDoc.data().isActive === false) return res.status(404).json({ error: 'Package not found or inactive' });

    const pkg = serializeDoc(pkgDoc);
    const isFree = Number(pkg.priceLkr) === 0;
    const now = new Date().toISOString();
    const id = newId();
    const refCode = `TV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const payment = {
      id,
      referenceCode: refCode,
      userId: req.user.id,
      vehicleId: vId,
      packageId: pkg.id,
      amountLkr: isFree ? 0 : Number(pkg.priceLkr),
      currency: 'LKR',
      paymentMethod: isFree ? 'FREE' : paymentMethod === 'GATEWAY' ? 'GATEWAY' : 'BANK_TRANSFER',
      status: isFree ? 'PAID' : 'PENDING',
      bankReference: bankReference || null,
      bankSlipUrl: bankSlipUrl || null,
      notes: notes || null,
      verifiedById: null,
      verifiedAt: isFree ? now : null,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection('payments').doc(id).set(payment);
    res.status(201).json({
      message: isFree ? 'Free package recorded (Rs. 0)' : 'Payment record created. Awaiting verification.',
      payment: { ...payment, package: pkg, vehicle: { id: vId, title: vDoc.data().title } },
    });
  } catch (error) {
    console.error('[Payments] createPayment error:', error);
    res.status(500).json({ error: 'Failed to create payment record' });
  }
};

exports.uploadBankSlip = async (req, res) => {
  try {
    const { id } = req.params;
    const { bankReference, bankSlipUrl, notes } = req.body;
    const doc = await db.collection('payments').doc(id).get();
    if (!doc.exists || doc.data().userId !== req.user.id) return res.status(404).json({ error: 'Payment record not found' });
    if (doc.data().status === 'PAID') return res.status(400).json({ error: 'Payment is already verified' });

    const updates = {
      bankReference: bankReference || doc.data().bankReference || null,
      bankSlipUrl: bankSlipUrl || doc.data().bankSlipUrl || null,
      notes: notes || doc.data().notes || null,
      paymentMethod: 'BANK_TRANSFER',
      updatedAt: new Date().toISOString(),
    };
    await doc.ref.update(updates);
    res.json({ message: 'Bank transfer slip submitted for admin verification', payment: { ...serializeDoc(doc), ...updates } });
  } catch {
    res.status(500).json({ error: 'Failed to upload bank slip' });
  }
};

exports.prepareGatewayCheckout = async (req, res) => {
  res.status(501).json({
    ready: false,
    supportedProviders: ['PayHere', 'WebXPay', 'Dialog Genie', 'Sampath PayCorp'],
    message:
      'Online payment gateway is architecturally ready but not yet connected to live credentials. Please use Bank Transfer verification or configure gateway credentials with administrator approval.',
  });
};
