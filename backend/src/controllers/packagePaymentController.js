const crypto = require('crypto');
const prisma = require('../db');
const { slugify } = require('../utils/sriLanka');
const { recordAuditLog } = require('../utils/audit');

// ==================== PACKAGES ====================
exports.getPackages = async (req, res) => {
  try {
    const includeInactive = req.query.all === 'true';
    const packages = await prisma.advertisementPackage.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { priceLkr: 'asc' }],
    });
    res.json(packages);
  } catch (error) {
    console.error('[Packages] getPackages error:', error);
    res.status(500).json({ error: 'Failed to load advertisement packages' });
  }
};

exports.createPackage = async (req, res) => {
  try {
    const {
      name,
      slug,
      description,
      priceLkr = 0,
      durationDays = 30,
      maxImages = 5,
      isFeatured = false,
      isHomepage = false,
      isTopListing = false,
      bumpUpsCount = 0,
      badgeColor = '#0072ff',
      isActive = true,
      sortOrder = 0,
    } = req.body;

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Package name is required' });
    }
    const cleanSlug = slugify(slug || name);
    const resolvedPrice = cleanSlug === 'free' ? 0 : Math.max(0, Number(priceLkr) || 0);

    const pkg = await prisma.advertisementPackage.create({
      data: {
        name: String(name).trim(),
        slug: cleanSlug,
        description: description || null,
        priceLkr: resolvedPrice,
        durationDays: Math.max(1, Number(durationDays) || 30),
        maxImages: Math.max(1, Math.min(30, Number(maxImages) || 5)),
        isFeatured: Boolean(isFeatured),
        isHomepage: Boolean(isHomepage),
        isTopListing: Boolean(isTopListing),
        bumpUpsCount: Math.max(0, Number(bumpUpsCount) || 0),
        badgeColor,
        isActive: Boolean(isActive),
        sortOrder: Number(sortOrder) || 0,
      },
    });
    await recordAuditLog({ req, action: 'CREATE_PACKAGE', entityType: 'AdvertisementPackage', entityId: pkg.id, details: { name: pkg.name, priceLkr: pkg.priceLkr } });
    res.status(201).json(pkg);
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Package name or slug already exists' });
    res.status(500).json({ error: 'Failed to create package' });
  }
};

exports.updatePackage = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.advertisementPackage.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Package not found' });

    const b = req.body;
    // Business rule: Free package must always remain Rs. 0
    const nextPrice =
      existing.slug === 'free'
        ? 0
        : b.priceLkr !== undefined
        ? Math.max(0, Number(b.priceLkr) || 0)
        : undefined;

    const updated = await prisma.advertisementPackage.update({
      where: { id },
      data: {
        ...(b.name !== undefined ? { name: String(b.name).trim() } : {}),
        ...(b.description !== undefined ? { description: b.description } : {}),
        ...(nextPrice !== undefined ? { priceLkr: nextPrice } : {}),
        ...(b.durationDays !== undefined ? { durationDays: Math.max(1, Number(b.durationDays)) } : {}),
        ...(b.maxImages !== undefined ? { maxImages: Math.max(1, Math.min(30, Number(b.maxImages))) } : {}),
        ...(b.isFeatured !== undefined ? { isFeatured: Boolean(b.isFeatured) } : {}),
        ...(b.isHomepage !== undefined ? { isHomepage: Boolean(b.isHomepage) } : {}),
        ...(b.isTopListing !== undefined ? { isTopListing: Boolean(b.isTopListing) } : {}),
        ...(b.bumpUpsCount !== undefined ? { bumpUpsCount: Math.max(0, Number(b.bumpUpsCount)) } : {}),
        ...(b.badgeColor !== undefined ? { badgeColor: b.badgeColor } : {}),
        ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {}),
        ...(b.sortOrder !== undefined ? { sortOrder: Number(b.sortOrder) } : {}),
      },
    });
    await recordAuditLog({ req, action: 'UPDATE_PACKAGE', entityType: 'AdvertisementPackage', entityId: updated.id, details: { priceLkr: updated.priceLkr } });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update package' });
  }
};

exports.deletePackage = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.advertisementPackage.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Package not found' });
    if (existing.slug === 'free') {
      return res.status(400).json({ error: 'Cannot delete the Free Advertisement package' });
    }
    const linked = await prisma.advertisementPayment.count({ where: { packageId: id } });
    if (linked > 0) {
      return res.status(400).json({ error: 'Package has payment history. Deactivate it instead of deleting.' });
    }
    await prisma.advertisementPackage.delete({ where: { id } });
    await recordAuditLog({ req, action: 'DELETE_PACKAGE', entityType: 'AdvertisementPackage', entityId: id });
    res.json({ message: 'Package deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete package' });
  }
};

// ==================== PAYMENTS ====================
exports.getMyPayments = async (req, res) => {
  try {
    const payments = await prisma.advertisementPayment.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        package: { select: { id: true, name: true, slug: true, priceLkr: true } },
        vehicle: { select: { id: true, title: true, slug: true, status: true } },
      },
    });
    res.json(payments);
  } catch (error) {
    console.error('[Payments] getMyPayments error:', error);
    res.status(500).json({ error: 'Failed to load payment history' });
  }
};

exports.createPayment = async (req, res) => {
  try {
    const { vehicleId, packageId, paymentMethod = 'BANK_TRANSFER', bankReference, bankSlipUrl, notes } = req.body;
    const vId = Number(vehicleId);
    if (!Number.isInteger(vId) || !packageId) {
      return res.status(400).json({ error: 'Vehicle ID and Package ID are required' });
    }

    const [vehicle, pkg] = await Promise.all([
      prisma.vehicle.findUnique({ where: { id: vId } }),
      prisma.advertisementPackage.findFirst({ where: { id: packageId, isActive: true } }),
    ]);

    if (!vehicle || vehicle.userId !== req.user.id) {
      return res.status(404).json({ error: 'Vehicle advertisement not found' });
    }
    if (!pkg) return res.status(404).json({ error: 'Package not found or inactive' });

    const isFree = pkg.priceLkr === 0;
    const refCode = `TV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const payment = await prisma.advertisementPayment.create({
      data: {
        referenceCode: refCode,
        userId: req.user.id,
        vehicleId: vehicle.id,
        packageId: pkg.id,
        amountLkr: isFree ? 0 : pkg.priceLkr,
        paymentMethod: isFree ? 'FREE' : paymentMethod === 'GATEWAY' ? 'GATEWAY' : 'BANK_TRANSFER',
        status: isFree ? 'PAID' : 'PENDING',
        bankReference: bankReference || null,
        bankSlipUrl: bankSlipUrl || null,
        notes: notes || null,
        verifiedAt: isFree ? new Date() : null,
      },
      include: {
        package: true,
        vehicle: { select: { id: true, title: true } },
      },
    });

    res.status(201).json({
      message: isFree ? 'Free package recorded (Rs. 0)' : 'Payment record created. Awaiting verification.',
      payment,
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

    const payment = await prisma.advertisementPayment.findUnique({ where: { id } });
    if (!payment || payment.userId !== req.user.id) {
      return res.status(404).json({ error: 'Payment record not found' });
    }
    if (payment.status === 'PAID') {
      return res.status(400).json({ error: 'Payment is already verified' });
    }

    const updated = await prisma.advertisementPayment.update({
      where: { id },
      data: {
        bankReference: bankReference || payment.bankReference,
        bankSlipUrl: bankSlipUrl || payment.bankSlipUrl,
        notes: notes || payment.notes,
        paymentMethod: 'BANK_TRANSFER',
      },
    });
    res.json({ message: 'Bank transfer slip submitted for admin verification', payment: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload bank slip' });
  }
};

// Future Sri Lankan Payment Gateway Interface (PayHere / WebXPay / Genie ready)
exports.prepareGatewayCheckout = async (req, res) => {
  res.status(501).json({
    ready: false,
    supportedProviders: ['PayHere', 'WebXPay', 'Dialog Genie', 'Sampath PayCorp'],
    message:
      'Online payment gateway is architecturally ready but not yet connected to live credentials. Please use Bank Transfer verification or configure gateway credentials with administrator approval.',
  });
};
