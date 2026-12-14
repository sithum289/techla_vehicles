const prisma = require('../db');
const { cleanPhone, cleanNic, isValidSriLankanPhone, isValidSriLankanNIC, isValidName } = require('../utils/validators');

exports.getMyProfile = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        whatsapp: true,
        avatar: true,
        role: true,
        isEmailVerified: true,
        createdAt: true,
        profile: true,
        dealer: true,
      },
    });
    res.json(user);
  } catch (error) {
    console.error('[Users] getMyProfile error:', error);
    res.status(500).json({ error: 'Failed to load profile' });
  }
};

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, phone, whatsapp, avatar, district, city, address, bio, nicNumber, preferredLang } = req.body;
    const cleanName = name !== undefined ? String(name).trim() : undefined;
    const cleanP = phone !== undefined && phone !== '' ? cleanPhone(phone) : phone === '' ? null : undefined;
    const cleanW = whatsapp !== undefined && whatsapp !== '' ? cleanPhone(whatsapp) : whatsapp === '' ? null : undefined;
    const cleanN = nicNumber !== undefined && nicNumber !== '' ? cleanNic(nicNumber) : nicNumber === '' ? null : undefined;

    if (cleanName !== undefined && !isValidName(cleanName)) {
      return res.status(400).json({ error: 'Name must be at least 2 characters' });
    }
    if (cleanP && !isValidSriLankanPhone(cleanP)) {
      return res.status(400).json({ error: 'Invalid Sri Lankan phone number' });
    }
    if (cleanW && !isValidSriLankanPhone(cleanW)) {
      return res.status(400).json({ error: 'Invalid Sri Lankan WhatsApp number' });
    }
    if (cleanN && !isValidSriLankanNIC(cleanN)) {
      return res.status(400).json({ error: 'Invalid Sri Lankan NIC number (e.g. 951234567V or 199512345678)' });
    }
    if (avatar && typeof avatar === 'string' && avatar.length > 350000) {
      return res.status(400).json({ error: 'Avatar image is too large (max ~250KB compressed)' });
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(cleanName !== undefined ? { name: cleanName } : {}),
        ...(cleanP !== undefined ? { phone: cleanP } : {}),
        ...(cleanW !== undefined ? { whatsapp: cleanW } : {}),
        ...(avatar !== undefined ? { avatar } : {}),
        profile: {
          upsert: {
            create: {
              district: district || null,
              city: city || null,
              address: address || null,
              whatsapp: cleanW || null,
              bio: bio || null,
              nicNumber: cleanN || null,
              preferredLang: preferredLang || 'en',
            },
            update: {
              ...(district !== undefined ? { district } : {}),
              ...(city !== undefined ? { city } : {}),
              ...(address !== undefined ? { address } : {}),
              ...(cleanW !== undefined ? { whatsapp: cleanW } : {}),
              ...(bio !== undefined ? { bio } : {}),
              ...(cleanN !== undefined ? { nicNumber: cleanN } : {}),
              ...(preferredLang !== undefined ? { preferredLang } : {}),
            },
          },
        },
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        whatsapp: true,
        avatar: true,
        role: true,
        isEmailVerified: true,
        profile: true,
        dealer: true,
      },
    });

    res.json({ message: 'Profile updated successfully', user: updated });
  } catch (error) {
    console.error('[Users] updateMyProfile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

exports.getMyDashboard = async (req, res) => {
  try {
    const userId = req.user.id;
    const [statusCounts, viewsAgg, favouritesCount, paymentsCount, unreadNotifications] = await Promise.all([
      prisma.vehicle.groupBy({
        by: ['status'],
        where: { userId },
        _count: { _all: true },
      }),
      prisma.vehicle.aggregate({
        where: { userId },
        _sum: { viewsCount: true, phoneClicks: true, whatsappClicks: true },
      }),
      prisma.favourite.count({ where: { userId } }),
      prisma.advertisementPayment.count({ where: { userId } }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    const counts = {
      PUBLISHED: 0,
      PENDING_APPROVAL: 0,
      REJECTED: 0,
      EXPIRED: 0,
      SOLD: 0,
    };
    let totalAds = 0;
    for (const row of statusCounts) {
      counts[row.status] = row._count._all;
      totalAds += row._count._all;
    }

    res.json({
      totalAds,
      publishedAds: counts.PUBLISHED,
      pendingAds: counts.PENDING_APPROVAL,
      rejectedAds: counts.REJECTED,
      expiredAds: counts.EXPIRED,
      soldAds: counts.SOLD,
      totalViews: viewsAgg._sum.viewsCount || 0,
      totalPhoneClicks: viewsAgg._sum.phoneClicks || 0,
      totalWhatsappClicks: viewsAgg._sum.whatsappClicks || 0,
      favouritesCount,
      paymentsCount,
      unreadNotifications,
    });
  } catch (error) {
    console.error('[Users] getMyDashboard error:', error);
    res.status(500).json({ error: 'Failed to load dashboard summary' });
  }
};

exports.getMyVehicles = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const take = Math.min(50, Math.max(1, Number(limit) || 20));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;

    const where = { userId: req.user.id };
    if (status && status !== 'ALL') {
      where.status = status;
    }

    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          brand: { select: { id: true, name: true, slug: true } },
          model: { select: { id: true, name: true, slug: true } },
          package: { select: { id: true, name: true, slug: true, priceLkr: true } },
          images: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            take: 1,
          },
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { id: true, referenceCode: true, status: true, amountLkr: true, paymentMethod: true },
          },
        },
      }),
      prisma.vehicle.count({ where }),
    ]);

    res.json({
      items,
      total,
      page: Number(page) || 1,
      totalPages: Math.ceil(total / take),
    });
  } catch (error) {
    console.error('[Users] getMyVehicles error:', error);
    res.status(500).json({ error: 'Failed to fetch your advertisements' });
  }
};
