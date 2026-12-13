const prisma = require('../db');
const { slugify } = require('../utils/sriLanka');
const { cleanPhone, isValidEmail, isValidSriLankanPhone } = require('../utils/validators');

exports.listDealers = async (req, res) => {
  try {
    const { district, q, verified, page = 1, limit = 12 } = req.query;
    const take = Math.min(48, Math.max(1, Number(limit) || 12));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;

    const where = { status: 'APPROVED' };
    if (district) where.district = district;
    if (verified === 'true') where.isVerified = true;
    if (q) {
      where.OR = [
        { businessName: { contains: String(q).trim(), mode: 'insensitive' } },
        { city: { contains: String(q).trim(), mode: 'insensitive' } },
        { district: { contains: String(q).trim(), mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.dealer.findMany({
        where,
        orderBy: [{ isVerified: 'desc' }, { createdAt: 'desc' }],
        skip,
        take,
        include: {
          _count: {
            select: {
              vehicles: { where: { status: 'PUBLISHED' } },
            },
          },
        },
      }),
      prisma.dealer.count({ where }),
    ]);

    res.json({
      items,
      total,
      page: Number(page) || 1,
      totalPages: Math.ceil(total / take),
    });
  } catch (error) {
    console.error('[Dealers] listDealers error:', error);
    res.status(500).json({ error: 'Failed to load dealers' });
  }
};

exports.getDealerBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const { page = 1, limit = 16 } = req.query;
    const take = Math.min(48, Math.max(1, Number(limit) || 16));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;

    const dealer = await prisma.dealer.findUnique({
      where: { slug },
      include: {
        _count: {
          select: {
            vehicles: { where: { status: 'PUBLISHED' } },
          },
        },
      },
    });

    if (!dealer || dealer.status === 'SUSPENDED') {
      return res.status(404).json({ error: 'Dealer not found' });
    }

    const [vehicles, totalVehicles] = await Promise.all([
      prisma.vehicle.findMany({
        where: { dealerId: dealer.id, status: 'PUBLISHED' },
        orderBy: [{ isTopAd: 'desc' }, { isFeatured: 'desc' }, { createdAt: 'desc' }],
        skip,
        take,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          brand: { select: { id: true, name: true, slug: true } },
          model: { select: { id: true, name: true, slug: true } },
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        },
      }),
      prisma.vehicle.count({ where: { dealerId: dealer.id, status: 'PUBLISHED' } }),
    ]);

    res.json({
      dealer,
      vehicles,
      totalVehicles,
      page: Number(page) || 1,
      totalPages: Math.ceil(totalVehicles / take),
    });
  } catch (error) {
    console.error('[Dealers] getDealerBySlug error:', error);
    res.status(500).json({ error: 'Failed to load dealer profile' });
  }
};

exports.registerDealer = async (req, res) => {
  try {
    const existing = await prisma.dealer.findUnique({ where: { userId: req.user.id } });
    if (existing) {
      return res.status(409).json({ error: 'You already have a dealer profile' });
    }

    const { businessName, contactNumber, whatsappNumber, email, businessAddress, district, city, description, website, logo } = req.body;
    if (!businessName || String(businessName).trim().length < 2) {
      return res.status(400).json({ error: 'Business name is required' });
    }
    const cleanContact = cleanPhone(contactNumber);
    if (!cleanContact || !isValidSriLankanPhone(cleanContact)) {
      return res.status(400).json({ error: 'Valid Sri Lankan business contact number is required' });
    }
    const cleanEmail = String(email || req.user.email).trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Valid business email is required' });
    }
    if (!district || !businessAddress) {
      return res.status(400).json({ error: 'District and business address are required' });
    }

    const baseSlug = slugify(businessName) || 'dealer';
    const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;

    const dealer = await prisma.dealer.create({
      data: {
        userId: req.user.id,
        slug: uniqueSlug,
        businessName: String(businessName).trim(),
        contactNumber: cleanContact,
        whatsappNumber: whatsappNumber ? cleanPhone(whatsappNumber) : cleanContact,
        email: cleanEmail,
        businessAddress: String(businessAddress).trim(),
        district: String(district).trim(),
        city: city ? String(city).trim() : null,
        description: description ? String(description).trim() : null,
        website: website ? String(website).trim() : null,
        logo: logo || null,
        status: 'APPROVED', // Auto-active so dealers can immediately post; Admin can verify/suspend
      },
    });

    if (req.user.role === 'USER') {
      await prisma.user.update({
        where: { id: req.user.id },
        data: { role: 'DEALER' },
      });
    }

    res.status(201).json({ message: 'Dealer account created successfully', dealer });
  } catch (error) {
    console.error('[Dealers] registerDealer error:', error);
    res.status(500).json({ error: 'Failed to create dealer profile' });
  }
};

exports.getMyDealerProfile = async (req, res) => {
  try {
    const dealer = await prisma.dealer.findUnique({
      where: { userId: req.user.id },
    });
    if (!dealer) return res.status(404).json({ error: 'Dealer profile not found' });
    res.json(dealer);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load dealer profile' });
  }
};

exports.updateMyDealerProfile = async (req, res) => {
  try {
    const dealer = await prisma.dealer.findUnique({ where: { userId: req.user.id } });
    if (!dealer) return res.status(404).json({ error: 'Dealer profile not found' });

    const { businessName, logo, banner, description, contactNumber, whatsappNumber, email, website, businessAddress, district, city } = req.body;
    const updated = await prisma.dealer.update({
      where: { id: dealer.id },
      data: {
        ...(businessName !== undefined ? { businessName: String(businessName).trim() } : {}),
        ...(logo !== undefined ? { logo } : {}),
        ...(banner !== undefined ? { banner } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(contactNumber !== undefined ? { contactNumber: cleanPhone(contactNumber) } : {}),
        ...(whatsappNumber !== undefined ? { whatsappNumber: whatsappNumber ? cleanPhone(whatsappNumber) : null } : {}),
        ...(email !== undefined ? { email: String(email).trim().toLowerCase() } : {}),
        ...(website !== undefined ? { website } : {}),
        ...(businessAddress !== undefined ? { businessAddress } : {}),
        ...(district !== undefined ? { district } : {}),
        ...(city !== undefined ? { city } : {}),
      },
    });

    res.json({ message: 'Dealer profile updated', dealer: updated });
  } catch (error) {
    console.error('[Dealers] updateMyDealerProfile error:', error);
    res.status(500).json({ error: 'Failed to update dealer profile' });
  }
};

exports.getMyDealerStats = async (req, res) => {
  try {
    const dealer = await prisma.dealer.findUnique({ where: { userId: req.user.id } });
    if (!dealer) return res.status(404).json({ error: 'Dealer profile not found' });

    const [grouped, agg] = await Promise.all([
      prisma.vehicle.groupBy({
        by: ['status'],
        where: { OR: [{ dealerId: dealer.id }, { userId: req.user.id }] },
        _count: { _all: true },
      }),
      prisma.vehicle.aggregate({
        where: { OR: [{ dealerId: dealer.id }, { userId: req.user.id }] },
        _sum: { viewsCount: true, phoneClicks: true, whatsappClicks: true },
      }),
    ]);

    const counts = { PUBLISHED: 0, PENDING_APPROVAL: 0, SOLD: 0, EXPIRED: 0, REJECTED: 0 };
    let total = 0;
    for (const g of grouped) {
      counts[g.status] = g._count._all;
      total += g._count._all;
    }

    res.json({
      dealer,
      stats: {
        totalListings: total,
        activeListings: counts.PUBLISHED,
        pendingListings: counts.PENDING_APPROVAL,
        soldListings: counts.SOLD,
        expiredListings: counts.EXPIRED,
        totalViews: agg._sum.viewsCount || 0,
        phoneClicks: agg._sum.phoneClicks || 0,
        whatsappClicks: agg._sum.whatsappClicks || 0,
      },
    });
  } catch (error) {
    console.error('[Dealers] getMyDealerStats error:', error);
    res.status(500).json({ error: 'Failed to load dealer statistics' });
  }
};
