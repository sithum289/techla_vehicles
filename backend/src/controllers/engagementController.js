const prisma = require('../db');

// ==================== FAVOURITES ====================
exports.getFavourites = async (req, res) => {
  try {
    const items = await prisma.favourite.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        vehicle: {
          include: {
            category: { select: { id: true, name: true, slug: true } },
            brand: { select: { id: true, name: true, slug: true } },
            model: { select: { id: true, name: true, slug: true } },
            dealer: { select: { id: true, businessName: true, slug: true, isVerified: true } },
            images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
          },
        },
      },
    });
    res.json(items.map((f) => ({ favouriteId: f.id, savedAt: f.createdAt, vehicle: f.vehicle })));
  } catch (error) {
    console.error('[Favourites] getFavourites error:', error);
    res.status(500).json({ error: 'Failed to load favourites' });
  }
};

exports.toggleFavourite = async (req, res) => {
  try {
    const vehicleId = Number(req.params.vehicleId);
    if (!Number.isInteger(vehicleId)) return res.status(400).json({ error: 'Invalid vehicle ID' });

    const existing = await prisma.favourite.findUnique({
      where: { userId_vehicleId: { userId: req.user.id, vehicleId } },
    });

    if (existing) {
      await prisma.favourite.delete({ where: { id: existing.id } });
      return res.json({ favourited: false, message: 'Removed from favourites' });
    }

    await prisma.favourite.create({
      data: { userId: req.user.id, vehicleId },
    });
    res.status(201).json({ favourited: true, message: 'Added to favourites' });
  } catch (error) {
    console.error('[Favourites] toggleFavourite error:', error);
    res.status(500).json({ error: 'Failed to update favourites' });
  }
};

exports.removeFavourite = async (req, res) => {
  try {
    const vehicleId = Number(req.params.vehicleId);
    await prisma.favourite.deleteMany({
      where: { userId: req.user.id, vehicleId },
    });
    res.json({ favourited: false, message: 'Removed from favourites' });
  } catch {
    res.status(500).json({ error: 'Failed to remove favourite' });
  }
};

// ==================== NOTIFICATIONS ====================
exports.getNotifications = async (req, res) => {
  try {
    const items = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    res.json(items);
  } catch {
    res.status(500).json({ error: 'Failed to load notifications' });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.user.id },
      data: { isRead: true },
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to update notification' });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true },
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to mark notifications read' });
  }
};

// ==================== REPORTS & COMPLAINTS ====================
exports.createReport = async (req, res) => {
  try {
    const { vehicleId, reason, details, type = 'REPORT', reporterName, reporterEmail } = req.body;
    if (!reason || String(reason).trim().length < 3) {
      return res.status(400).json({ error: 'Please specify a reason for your report' });
    }

    const report = await prisma.reportedAdvertisement.create({
      data: {
        vehicleId: vehicleId ? Number(vehicleId) : null,
        reporterId: req.user?.id || null,
        reporterName: reporterName || req.user?.name || 'Guest',
        reporterEmail: reporterEmail || req.user?.email || null,
        type: type === 'COMPLAINT' ? 'COMPLAINT' : 'REPORT',
        reason: String(reason).trim(),
        details: details ? String(details).trim() : null,
        status: 'OPEN',
      },
    });

    res.status(201).json({
      message: 'Thank you. Your report has been submitted to our moderation team.',
      report,
    });
  } catch (error) {
    console.error('[Reports] createReport error:', error);
    res.status(500).json({ error: 'Failed to submit report' });
  }
};
