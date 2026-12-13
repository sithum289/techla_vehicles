const crypto = require('crypto');
const prisma = require('../db');
const {
  SRI_LANKA_DISTRICTS,
  FUEL_TYPES,
  TRANSMISSIONS,
  CONDITIONS,
  BODY_TYPES,
  IMPORT_STATUSES,
  buildVehicleSlug,
} = require('../utils/sriLanka');
const { cleanPhone, isValidSriLankanPhone } = require('../utils/validators');
const { createNotification } = require('../utils/notifications');
const { recordAuditLog } = require('../utils/audit');

const CARD_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
  brand: { select: { id: true, name: true, slug: true } },
  model: { select: { id: true, name: true, slug: true } },
  dealer: { select: { id: true, businessName: true, slug: true, isVerified: true, logo: true } },
  images: {
    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    take: 1,
    select: { id: true, url: true, isPrimary: true },
  },
};

function validateImagesPayload(images, maxAllowed) {
  if (!Array.isArray(images)) return { valid: true, normalized: [] };
  if (images.length > maxAllowed) {
    return { valid: false, error: `Maximum ${maxAllowed} images allowed for the selected package` };
  }

  const normalized = [];
  for (let i = 0; i < images.length; i++) {
    const item = images[i];
    const url = typeof item === 'string' ? item : item?.url;
    if (!url || typeof url !== 'string') continue;

    const isDataUrl = url.startsWith('data:image/');
    const isHttpUrl = url.startsWith('https://') || url.startsWith('http://');
    if (!isDataUrl && !isHttpUrl) {
      return { valid: false, error: 'Only valid image formats (WebP/JPEG/PNG data URLs or HTTPS URLs) are accepted' };
    }
    if (isDataUrl && url.length > 450000) {
      return { valid: false, error: 'Each compressed image must be under ~320KB' };
    }

    normalized.push({
      url,
      isPrimary: Boolean(item?.isPrimary),
      sortOrder: typeof item?.sortOrder === 'number' ? item.sortOrder : i,
      sizeKB: item?.sizeKB ? Number(item.sizeKB) : Number((url.length / 1024).toFixed(1)),
    });
  }

  if (normalized.length > 0 && !normalized.some((img) => img.isPrimary)) {
    normalized[0].isPrimary = true;
  }

  return { valid: true, normalized };
}

exports.getMeta = async (req, res) => {
  try {
    const settings = await prisma.websiteSetting.findUnique({
      where: { id: 'global_settings' },
      select: {
        siteName: true,
        siteUrl: true,
        tagline: true,
        hotlinePhone: true,
        whatsappNumber: true,
        supportEmail: true,
        address: true,
        maxImagesFree: true,
        defaultAdDurationDays: true,
        requireAdApproval: true,
        enableBankTransfer: true,
        bankName: true,
        bankAccountName: true,
        bankAccountNumber: true,
        bankBranch: true,
        bankInstructions: true,
        seoTitle: true,
        seoDescription: true,
      },
    });

    res.json({
      districts: SRI_LANKA_DISTRICTS,
      fuelTypes: FUEL_TYPES,
      transmissions: TRANSMISSIONS,
      conditions: CONDITIONS,
      bodyTypes: BODY_TYPES,
      importStatuses: IMPORT_STATUSES,
      settings: settings || {},
    });
  } catch (error) {
    console.error('[Vehicles] getMeta error:', error);
    res.status(500).json({ error: 'Failed to load marketplace metadata' });
  }
};

exports.getHomepageData = async (req, res) => {
  try {
    const publishedWhere = { status: 'PUBLISHED' };
    const [
      featuredVehicles,
      latestVehicles,
      categories,
      popularBrands,
      districtCountsRaw,
      totalPublished,
      totalDealers,
    ] = await Promise.all([
      prisma.vehicle.findMany({
        where: { ...publishedWhere, OR: [{ isFeatured: true }, { isHomepage: true }, { isTopAd: true }] },
        orderBy: [{ isTopAd: 'desc' }, { isHomepage: 'desc' }, { isFeatured: 'desc' }, { createdAt: 'desc' }],
        take: 8,
        include: CARD_INCLUDE,
      }),
      prisma.vehicle.findMany({
        where: publishedWhere,
        orderBy: [{ lastBumpedAt: 'desc' }, { createdAt: 'desc' }],
        take: 12,
        include: CARD_INCLUDE,
      }),
      prisma.vehicleCategory.findMany({
        where: { isActive: true, parentId: null },
        orderBy: { sortOrder: 'asc' },
        include: {
          _count: { select: { vehicles: { where: publishedWhere } } },
        },
      }),
      prisma.vehicleBrand.findMany({
        where: { isActive: true, isPopular: true },
        orderBy: { sortOrder: 'asc' },
        take: 12,
        include: {
          _count: { select: { vehicles: { where: publishedWhere } } },
        },
      }),
      prisma.vehicle.groupBy({
        by: ['district'],
        where: publishedWhere,
        _count: { _all: true },
      }),
      prisma.vehicle.count({ where: publishedWhere }),
      prisma.dealer.count({ where: { status: 'APPROVED' } }),
    ]);

    const districtMap = {};
    for (const row of districtCountsRaw) {
      districtMap[row.district] = row._count._all;
    }

    const districts = SRI_LANKA_DISTRICTS.map((name) => ({
      name,
      count: districtMap[name] || 0,
    }));

    res.json({
      featuredVehicles,
      latestVehicles,
      categories,
      popularBrands,
      districts,
      stats: {
        totalPublished,
        totalDealers,
      },
    });
  } catch (error) {
    console.error('[Vehicles] getHomepageData error:', error);
    res.status(500).json({ error: 'Failed to load homepage data' });
  }
};

exports.searchVehicles = async (req, res) => {
  try {
    const {
      q,
      category,
      brand,
      model,
      minPrice,
      maxPrice,
      minYear,
      maxYear,
      maxMileage,
      fuelType,
      transmission,
      district,
      sellerType,
      condition,
      featured,
      dealerId,
      sort = 'newest',
      page = 1,
      limit = 16,
    } = req.query;

    const take = Math.min(48, Math.max(1, Number(limit) || 16));
    const currentPage = Math.max(1, Number(page) || 1);
    const skip = (currentPage - 1) * take;

    const where = { status: 'PUBLISHED' };

    if (q && String(q).trim()) {
      const term = String(q).trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { variant: { contains: term, mode: 'insensitive' } },
        { customModel: { contains: term, mode: 'insensitive' } },
        { district: { contains: term, mode: 'insensitive' } },
        { city: { contains: term, mode: 'insensitive' } },
        { brand: { name: { contains: term, mode: 'insensitive' } } },
        { model: { name: { contains: term, mode: 'insensitive' } } },
        { category: { name: { contains: term, mode: 'insensitive' } } },
      ];
    }

    if (category) {
      where.category = { OR: [{ id: category }, { slug: category }] };
    }
    if (brand) {
      where.brand = { OR: [{ id: brand }, { slug: brand }] };
    }
    if (model) {
      where.model = { OR: [{ id: model }, { slug: model }] };
    }
    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice && !isNaN(Number(minPrice))) where.price.gte = Number(minPrice);
      if (maxPrice && !isNaN(Number(maxPrice))) where.price.lte = Number(maxPrice);
    }
    if (minYear || maxYear) {
      where.manufacturingYear = {};
      if (minYear && !isNaN(Number(minYear))) where.manufacturingYear.gte = Number(minYear);
      if (maxYear && !isNaN(Number(maxYear))) where.manufacturingYear.lte = Number(maxYear);
    }
    if (maxMileage && !isNaN(Number(maxMileage))) {
      where.mileage = { lte: Number(maxMileage) };
    }
    if (fuelType) where.fuelType = fuelType;
    if (transmission) where.transmission = transmission;
    if (district) where.district = district;
    if (sellerType && ['INDIVIDUAL', 'DEALER'].includes(sellerType)) where.sellerType = sellerType;
    if (condition) where.condition = condition;
    if (featured === 'true') where.isFeatured = true;
    if (dealerId) where.dealerId = dealerId;

    let orderBy;
    switch (sort) {
      case 'oldest':
        orderBy = [{ createdAt: 'asc' }];
        break;
      case 'price_asc':
        orderBy = [{ price: 'asc' }, { createdAt: 'desc' }];
        break;
      case 'price_desc':
        orderBy = [{ price: 'desc' }, { createdAt: 'desc' }];
        break;
      case 'year_desc':
        orderBy = [{ manufacturingYear: 'desc' }, { createdAt: 'desc' }];
        break;
      case 'newest':
      default:
        orderBy = [{ isTopAd: 'desc' }, { isFeatured: 'desc' }, { lastBumpedAt: 'desc' }, { createdAt: 'desc' }];
        break;
    }

    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        orderBy,
        skip,
        take,
        include: CARD_INCLUDE,
      }),
      prisma.vehicle.count({ where }),
    ]);

    res.json({
      items,
      total,
      page: currentPage,
      limit: take,
      totalPages: Math.ceil(total / take),
    });
  } catch (error) {
    console.error('[Vehicles] searchVehicles error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
};

exports.getVehicleById = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid vehicle ID' });
    }

    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      include: {
        category: true,
        brand: true,
        model: true,
        package: { select: { id: true, name: true, slug: true, badgeColor: true } },
        dealer: {
          select: {
            id: true,
            slug: true,
            businessName: true,
            logo: true,
            contactNumber: true,
            whatsappNumber: true,
            district: true,
            city: true,
            isVerified: true,
          },
        },
        user: { select: { id: true, name: true, avatar: true, createdAt: true } },
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        specifications: true,
      },
    });

    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle advertisement not found' });
    }

    const isOwner = req.user && req.user.id === vehicle.userId;
    const isAdmin = req.user && ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(req.user.role);
    if (vehicle.status !== 'PUBLISHED' && vehicle.status !== 'SOLD' && !isOwner && !isAdmin) {
      return res.status(404).json({ error: 'This advertisement is not currently available' });
    }

    // Increment view counter asynchronously (non-blocking)
    if (!isOwner && !isAdmin) {
      prisma.vehicle.update({
        where: { id },
        data: { viewsCount: { increment: 1 } },
      }).catch(() => {});
    }

    const similar = await prisma.vehicle.findMany({
      where: {
        id: { not: id },
        status: 'PUBLISHED',
        OR: [{ categoryId: vehicle.categoryId }, { brandId: vehicle.brandId }],
      },
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      take: 4,
      include: CARD_INCLUDE,
    });

    let isFavourited = false;
    if (req.user) {
      const fav = await prisma.favourite.findUnique({
        where: { userId_vehicleId: { userId: req.user.id, vehicleId: id } },
      });
      isFavourited = Boolean(fav);
    }

    res.json({
      vehicle,
      similar,
      isFavourited,
    });
  } catch (error) {
    console.error('[Vehicles] getVehicleById error:', error);
    res.status(500).json({ error: 'Failed to load vehicle details' });
  }
};

exports.trackContactClick = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { type } = req.body;
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid ID' });

    if (type === 'phone') {
      await prisma.vehicle.update({ where: { id }, data: { phoneClicks: { increment: 1 } } });
    } else if (type === 'whatsapp') {
      await prisma.vehicle.update({ where: { id }, data: { whatsappClicks: { increment: 1 } } });
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to record click' });
  }
};

exports.createVehicle = async (req, res) => {
  try {
    const body = req.body;
    const {
      categoryId,
      brandId,
      modelId,
      customModel,
      variant,
      title,
      manufacturingYear,
      registrationYear,
      condition = 'Used',
      mileage,
      fuelType,
      transmission,
      engineCapacity,
      bodyType,
      exteriorColour,
      doors,
      seats,
      price,
      priceType = 'NEGOTIABLE',
      description,
      registrationNumber,
      registrationStatus = 'REGISTERED',
      previousOwners,
      importStatus,
      sellerType,
      sellerName,
      contactNumber,
      whatsappNumber,
      sellerEmail,
      district,
      city,
      location,
      packageId,
      images = [],
      specifications = [],
      paymentMethod,
      bankReference,
      bankSlipUrl,
    } = body;

    if (!categoryId || !brandId) {
      return res.status(400).json({ error: 'Vehicle category and brand are required' });
    }
    const yearNum = Number(manufacturingYear);
    if (!yearNum || yearNum < 1950 || yearNum > new Date().getFullYear() + 1) {
      return res.status(400).json({ error: 'Valid manufacturing year is required' });
    }
    const priceNum = Number(price);
    if (!priceNum || priceNum < 10000) {
      return res.status(400).json({ error: 'Please enter a valid price in LKR' });
    }
    if (!fuelType || !transmission) {
      return res.status(400).json({ error: 'Fuel type and transmission are required' });
    }
    if (!description || String(description).trim().length < 15) {
      return res.status(400).json({ error: 'Please provide a vehicle description (at least 15 characters)' });
    }
    const cleanContact = cleanPhone(contactNumber);
    if (!cleanContact || !isValidSriLankanPhone(cleanContact)) {
      return res.status(400).json({ error: 'Valid Sri Lankan contact number is required' });
    }
    if (!district || !city) {
      return res.status(400).json({ error: 'District and city/town are required' });
    }

    // Resolve package (never trust client price!)
    let selectedPkg = null;
    if (packageId) {
      selectedPkg = await prisma.advertisementPackage.findFirst({
        where: { id: packageId, isActive: true },
      });
    }
    if (!selectedPkg) {
      selectedPkg = await prisma.advertisementPackage.findFirst({
        where: { slug: 'free', isActive: true },
      });
    }
    if (!selectedPkg) {
      return res.status(400).json({ error: 'Selected advertisement package is unavailable' });
    }

    const imgCheck = validateImagesPayload(images, selectedPkg.maxImages || 5);
    if (!imgCheck.valid) {
      return res.status(400).json({ error: imgCheck.error });
    }

    const [brand, model, settings] = await Promise.all([
      prisma.vehicleBrand.findUnique({ where: { id: brandId } }),
      modelId ? prisma.vehicleModel.findUnique({ where: { id: modelId } }) : null,
      prisma.websiteSetting.findUnique({ where: { id: 'global_settings' } }),
    ]);

    if (!brand) return res.status(400).json({ error: 'Invalid vehicle brand' });

    const computedTitle =
      (title && String(title).trim()) ||
      [brand.name, model?.name || customModel, variant, yearNum].filter(Boolean).join(' ');

    const slug = buildVehicleSlug({
      brandName: brand.name,
      modelName: model?.name,
      customModel,
      manufacturingYear: yearNum,
      district,
      title: computedTitle,
    });

    const isFree = selectedPkg.priceLkr === 0;
    const requireApproval = settings ? settings.requireAdApproval : true;
    const initialStatus = requireApproval || !isFree ? 'PENDING_APPROVAL' : 'PUBLISHED';
    const expiresAt = new Date(Date.now() + (selectedPkg.durationDays || 30) * 24 * 60 * 60 * 1000);

    const userDealer = await prisma.dealer.findUnique({ where: { userId: req.user.id } });
    const resolvedSellerType = sellerType === 'DEALER' && userDealer ? 'DEALER' : 'INDIVIDUAL';

    const vehicle = await prisma.vehicle.create({
      data: {
        slug,
        title: computedTitle,
        userId: req.user.id,
        dealerId: resolvedSellerType === 'DEALER' && userDealer ? userDealer.id : null,
        categoryId,
        brandId,
        modelId: model ? model.id : null,
        customModel: customModel ? String(customModel).trim() : null,
        variant: variant ? String(variant).trim() : null,
        manufacturingYear: yearNum,
        registrationYear: registrationYear ? Number(registrationYear) : null,
        condition,
        mileage: mileage !== undefined && mileage !== '' ? Number(mileage) : null,
        fuelType,
        transmission,
        engineCapacity: engineCapacity ? Number(engineCapacity) : null,
        bodyType: bodyType || null,
        exteriorColour: exteriorColour || null,
        doors: doors ? Number(doors) : null,
        seats: seats ? Number(seats) : null,
        price: priceNum,
        priceType: priceType === 'FIXED' ? 'FIXED' : 'NEGOTIABLE',
        description: String(description).trim(),
        registrationNumber: registrationNumber ? String(registrationNumber).trim().toUpperCase() : null,
        registrationStatus: registrationStatus === 'UNREGISTERED' ? 'UNREGISTERED' : 'REGISTERED',
        previousOwners: previousOwners !== undefined && previousOwners !== '' ? Number(previousOwners) : null,
        importStatus: importStatus || null,
        sellerType: resolvedSellerType,
        sellerName: String(sellerName || req.user.name || 'Seller').trim(),
        contactNumber: cleanContact,
        whatsappNumber: whatsappNumber ? cleanPhone(whatsappNumber) : cleanContact,
        sellerEmail: sellerEmail || req.user.email,
        district,
        city: String(city).trim(),
        location: location ? String(location).trim() : null,
        packageId: selectedPkg.id,
        // Paid perks activate immediately only for free packages or after payment is verified/paid
        isFeatured: isFree ? selectedPkg.isFeatured : false,
        isHomepage: isFree ? selectedPkg.isHomepage : false,
        isTopAd: isFree ? selectedPkg.isTopListing : false,
        bumpUpsRemaining: isFree ? selectedPkg.bumpUpsCount : 0,
        expiresAt,
        status: initialStatus,
        approvedAt: initialStatus === 'PUBLISHED' ? new Date() : null,
        images: {
          create: imgCheck.normalized,
        },
        specifications: {
          create: Array.isArray(specifications)
            ? specifications
                .filter((s) => s && s.specKey && s.specValue)
                .slice(0, 20)
                .map((s) => ({ specKey: String(s.specKey).trim(), specValue: String(s.specValue).trim() }))
            : [],
        },
      },
      include: {
        category: true,
        brand: true,
        model: true,
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        package: true,
      },
    });

    // Always create a linked AdvertisementPayment record (Free = Rs. 0 & PAID; Paid = configured priceLkr & PENDING)
    const refCode = `TV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const payment = await prisma.advertisementPayment.create({
      data: {
        referenceCode: refCode,
        userId: req.user.id,
        vehicleId: vehicle.id,
        packageId: selectedPkg.id,
        amountLkr: isFree ? 0 : selectedPkg.priceLkr,
        paymentMethod: isFree ? 'FREE' : paymentMethod === 'GATEWAY' ? 'GATEWAY' : 'BANK_TRANSFER',
        status: isFree ? 'PAID' : 'PENDING',
        bankReference: bankReference || null,
        bankSlipUrl: bankSlipUrl || null,
        verifiedAt: isFree ? new Date() : null,
      },
    });

    await createNotification({
      userId: req.user.id,
      title: initialStatus === 'PUBLISHED' ? 'Advertisement Published!' : 'Advertisement Submitted for Review',
      message: isFree
        ? `Your ad "${vehicle.title}" has been submitted (${initialStatus.replace('_', ' ')}).`
        : `Your ad "${vehicle.title}" (${selectedPkg.name} - Rs. ${selectedPkg.priceLkr.toLocaleString()}) is awaiting payment verification (${refCode}).`,
      type: 'APPROVAL',
      link: `/dashboard`,
    });

    res.status(201).json({
      message:
        initialStatus === 'PUBLISHED'
          ? 'Vehicle advertisement published successfully!'
          : 'Vehicle advertisement submitted and pending review.',
      vehicle,
      payment,
    });
  } catch (error) {
    console.error('[Vehicles] createVehicle error:', error);
    res.status(500).json({ error: 'Failed to create vehicle advertisement' });
  }
};

exports.updateVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid vehicle ID' });

    const existing = await prisma.vehicle.findUnique({
      where: { id },
      include: { package: true },
    });
    if (!existing) return res.status(404).json({ error: 'Advertisement not found' });

    const isAdmin = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(req.user.role);
    if (existing.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'You can only edit your own advertisements' });
    }

    const body = req.body;
    const maxImages = existing.package?.maxImages || 10;

    let imagesUpdate = undefined;
    if (Array.isArray(body.images)) {
      const check = validateImagesPayload(body.images, maxImages);
      if (!check.valid) return res.status(400).json({ error: check.error });
      imagesUpdate = {
        deleteMany: {},
        create: check.normalized,
      };
    }

    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
        ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
        ...(body.brandId !== undefined ? { brandId: body.brandId } : {}),
        ...(body.modelId !== undefined ? { modelId: body.modelId || null } : {}),
        ...(body.customModel !== undefined ? { customModel: body.customModel || null } : {}),
        ...(body.variant !== undefined ? { variant: body.variant || null } : {}),
        ...(body.manufacturingYear !== undefined ? { manufacturingYear: Number(body.manufacturingYear) } : {}),
        ...(body.registrationYear !== undefined ? { registrationYear: body.registrationYear ? Number(body.registrationYear) : null } : {}),
        ...(body.condition !== undefined ? { condition: body.condition } : {}),
        ...(body.mileage !== undefined ? { mileage: body.mileage !== '' ? Number(body.mileage) : null } : {}),
        ...(body.fuelType !== undefined ? { fuelType: body.fuelType } : {}),
        ...(body.transmission !== undefined ? { transmission: body.transmission } : {}),
        ...(body.engineCapacity !== undefined ? { engineCapacity: body.engineCapacity ? Number(body.engineCapacity) : null } : {}),
        ...(body.bodyType !== undefined ? { bodyType: body.bodyType || null } : {}),
        ...(body.exteriorColour !== undefined ? { exteriorColour: body.exteriorColour || null } : {}),
        ...(body.doors !== undefined ? { doors: body.doors ? Number(body.doors) : null } : {}),
        ...(body.seats !== undefined ? { seats: body.seats ? Number(body.seats) : null } : {}),
        ...(body.price !== undefined ? { price: Number(body.price) } : {}),
        ...(body.priceType !== undefined ? { priceType: body.priceType } : {}),
        ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
        ...(body.registrationNumber !== undefined ? { registrationNumber: body.registrationNumber || null } : {}),
        ...(body.registrationStatus !== undefined ? { registrationStatus: body.registrationStatus } : {}),
        ...(body.previousOwners !== undefined ? { previousOwners: body.previousOwners !== '' ? Number(body.previousOwners) : null } : {}),
        ...(body.importStatus !== undefined ? { importStatus: body.importStatus || null } : {}),
        ...(body.sellerName !== undefined ? { sellerName: String(body.sellerName).trim() } : {}),
        ...(body.contactNumber !== undefined ? { contactNumber: cleanPhone(body.contactNumber) } : {}),
        ...(body.whatsappNumber !== undefined ? { whatsappNumber: body.whatsappNumber ? cleanPhone(body.whatsappNumber) : null } : {}),
        ...(body.district !== undefined ? { district: body.district } : {}),
        ...(body.city !== undefined ? { city: String(body.city).trim() } : {}),
        ...(body.location !== undefined ? { location: body.location || null } : {}),
        ...(imagesUpdate ? { images: imagesUpdate } : {}),
      },
      include: {
        category: true,
        brand: true,
        model: true,
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
      },
    });

    res.json({ message: 'Advertisement updated successfully', vehicle: updated });
  } catch (error) {
    console.error('[Vehicles] updateVehicle error:', error);
    res.status(500).json({ error: 'Failed to update advertisement' });
  }
};

exports.deleteVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.vehicle.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Advertisement not found' });

    const isAdmin = ['SUPER_ADMIN', 'ADMIN'].includes(req.user.role);
    if (existing.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'You can only delete your own advertisements' });
    }

    await prisma.vehicle.delete({ where: { id } });
    if (isAdmin) {
      await recordAuditLog({ req, action: 'DELETE_VEHICLE', entityType: 'Vehicle', entityId: id, details: { title: existing.title } });
    }
    res.json({ message: 'Advertisement deleted successfully' });
  } catch (error) {
    console.error('[Vehicles] deleteVehicle error:', error);
    res.status(500).json({ error: 'Failed to delete advertisement' });
  }
};

exports.markAsSold = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.vehicle.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Advertisement not found' });

    const isAdmin = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(req.user.role);
    if (existing.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'You can only update your own advertisements' });
    }

    const updated = await prisma.vehicle.update({
      where: { id },
      data: { status: 'SOLD', soldAt: new Date() },
    });
    res.json({ message: 'Vehicle marked as Sold', vehicle: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to mark as sold' });
  }
};

exports.renewVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.vehicle.findUnique({
      where: { id },
      include: { package: true },
    });
    if (!existing) return res.status(404).json({ error: 'Advertisement not found' });
    if (existing.userId !== req.user.id && !['SUPER_ADMIN', 'ADMIN'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorized to renew this advertisement' });
    }

    const days = existing.package?.durationDays || 30;
    const newExpiry = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        status: existing.status === 'EXPIRED' ? 'PUBLISHED' : existing.status,
        expiresAt: newExpiry,
        lastBumpedAt: new Date(),
      },
    });
    res.json({ message: `Advertisement renewed for ${days} days`, vehicle: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to renew advertisement' });
  }
};

exports.bumpVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.vehicle.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Advertisement not found' });
    if (existing.userId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }
    if (existing.bumpUpsRemaining <= 0) {
      return res.status(400).json({ error: 'No bump-ups remaining on this advertisement' });
    }

    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        bumpUpsRemaining: { decrement: 1 },
        lastBumpedAt: new Date(),
      },
    });
    res.json({ message: 'Advertisement bumped to top!', vehicle: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to bump advertisement' });
  }
};
