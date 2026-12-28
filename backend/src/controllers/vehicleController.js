const crypto = require('crypto');
const { db, FieldValue } = require('../firebase');
const {
  newId,
  serializeDoc,
  serializeSnap,
  getNextSequence,
  getCollectionMap,
} = require('../utils/firestoreHelpers');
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

async function hydrateVehicleCards(vehicles, { catMap, brandMap, modelMap, dealerMap }) {
  return Promise.all(
    vehicles.map(async (v) => {
      const idNum = Number(v.id);
      let images = [];
      if (v.primaryImage) {
        images = [{ id: 'primary', url: v.primaryImage, isPrimary: true }];
      } else {
        const imgSnap = await db.collection('vehicleImages').where('vehicleId', '==', idNum).get();
        const sorted = serializeSnap(imgSnap).sort(
          (a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0) || (a.sortOrder || 0) - (b.sortOrder || 0)
        );
        images = sorted.slice(0, 1);
      }

      const cat = catMap.get(v.categoryId);
      const br = brandMap.get(v.brandId);
      const md = v.modelId ? modelMap.get(v.modelId) : null;
      const dl = v.dealerId ? dealerMap.get(v.dealerId) : null;

      return {
        ...v,
        id: idNum,
        category: cat ? { id: cat.id, name: cat.name, slug: cat.slug } : null,
        brand: br ? { id: br.id, name: br.name, slug: br.slug } : null,
        model: md ? { id: md.id, name: md.name, slug: md.slug } : null,
        dealer: dl
          ? { id: dl.id, businessName: dl.businessName, slug: dl.slug, isVerified: Boolean(dl.isVerified), logo: dl.logo || null }
          : null,
        images,
      };
    })
  );
}

exports.getMeta = async (req, res) => {
  try {
    const doc = await db.collection('websiteSettings').doc('global_settings').get();
    const s = doc.exists ? doc.data() : {};
    res.json({
      districts: SRI_LANKA_DISTRICTS,
      fuelTypes: FUEL_TYPES,
      transmissions: TRANSMISSIONS,
      conditions: CONDITIONS,
      bodyTypes: BODY_TYPES,
      importStatuses: IMPORT_STATUSES,
      settings: {
        siteName: s.siteName || 'Techla Vehicles',
        siteUrl: s.siteUrl || 'https://techlavehicles.techla.lk',
        tagline: s.tagline || "Sri Lanka's Trusted Vehicle Classified Marketplace",
        hotlinePhone: s.hotlinePhone || '+94 75 640 4100',
        whatsappNumber: s.whatsappNumber || '94756404100',
        supportEmail: s.supportEmail || 'vehicles@techla.lk',
        address: s.address || 'Colombo & Matale, Sri Lanka',
        maxImagesFree: s.maxImagesFree || 5,
        defaultAdDurationDays: s.defaultAdDurationDays || 30,
        requireAdApproval: s.requireAdApproval !== false,
        enableBankTransfer: s.enableBankTransfer !== false,
        bankName: s.bankName || '',
        bankAccountName: s.bankAccountName || '',
        bankAccountNumber: s.bankAccountNumber || '',
        bankBranch: s.bankBranch || '',
        bankInstructions: s.bankInstructions || '',
        seoTitle: s.seoTitle || '',
        seoDescription: s.seoDescription || '',
      },
    });
  } catch (error) {
    console.error('[Vehicles] getMeta error:', error);
    res.status(500).json({ error: 'Failed to load marketplace metadata' });
  }
};

exports.getHomepageData = async (req, res) => {
  try {
    const [vSnap, catMap, brandMap, modelMap, dealerMap] = await Promise.all([
      db.collection('vehicles').where('status', '==', 'PUBLISHED').get(),
      getCollectionMap('categories'),
      getCollectionMap('brands'),
      getCollectionMap('models'),
      getCollectionMap('dealers'),
    ]);

    const published = serializeSnap(vSnap);
    const catCounts = {};
    const brandCounts = {};
    const districtCounts = {};

    for (const v of published) {
      if (v.categoryId) catCounts[v.categoryId] = (catCounts[v.categoryId] || 0) + 1;
      if (v.brandId) brandCounts[v.brandId] = (brandCounts[v.brandId] || 0) + 1;
      if (v.district) districtCounts[v.district] = (districtCounts[v.district] || 0) + 1;
    }

    const featuredRaw = published
      .filter((v) => v.isFeatured || v.isHomepage || v.isTopAd)
      .sort(
        (a, b) =>
          (b.isTopAd ? 1 : 0) - (a.isTopAd ? 1 : 0) ||
          (b.isHomepage ? 1 : 0) - (a.isHomepage ? 1 : 0) ||
          (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) ||
          new Date(b.createdAt) - new Date(a.createdAt)
      )
      .slice(0, 8);

    const latestRaw = [...published]
      .sort((a, b) => new Date(b.lastBumpedAt || b.createdAt) - new Date(a.lastBumpedAt || a.createdAt))
      .slice(0, 12);

    const maps = { catMap, brandMap, modelMap, dealerMap };
    const [featuredVehicles, latestVehicles] = await Promise.all([
      hydrateVehicleCards(featuredRaw, maps),
      hydrateVehicleCards(latestRaw, maps),
    ]);

    const categories = [...catMap.values()]
      .filter((c) => c.isActive !== false && !c.parentId)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .map((c) => ({ ...c, _count: { vehicles: catCounts[c.id] || 0 } }));

    const popularBrands = [...brandMap.values()]
      .filter((b) => b.isActive !== false && b.isPopular)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .slice(0, 12)
      .map((b) => ({ ...b, _count: { vehicles: brandCounts[b.id] || 0 } }));

    const districts = SRI_LANKA_DISTRICTS.map((name) => ({ name, count: districtCounts[name] || 0 }));
    const totalDealers = [...dealerMap.values()].filter((d) => d.status === 'APPROVED').length;

    res.json({
      featuredVehicles,
      latestVehicles,
      categories,
      popularBrands,
      districts,
      stats: {
        totalPublished: published.length,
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

    const [vSnap, catMap, brandMap, modelMap, dealerMap] = await Promise.all([
      db.collection('vehicles').where('status', '==', 'PUBLISHED').get(),
      getCollectionMap('categories'),
      getCollectionMap('brands'),
      getCollectionMap('models'),
      getCollectionMap('dealers'),
    ]);

    let items = serializeSnap(vSnap);

    if (category) {
      const cat = [...catMap.values()].find((c) => c.id === category || c.slug === category);
      items = cat ? items.filter((v) => v.categoryId === cat.id) : [];
    }
    if (brand) {
      const br = [...brandMap.values()].find((b) => b.id === brand || b.slug === brand);
      items = br ? items.filter((v) => v.brandId === br.id) : [];
    }
    if (model) {
      const md = [...modelMap.values()].find((m) => m.id === model || m.slug === model);
      items = md ? items.filter((v) => v.modelId === md.id) : [];
    }
    if (minPrice && !isNaN(Number(minPrice))) items = items.filter((v) => Number(v.price) >= Number(minPrice));
    if (maxPrice && !isNaN(Number(maxPrice))) items = items.filter((v) => Number(v.price) <= Number(maxPrice));
    if (minYear && !isNaN(Number(minYear))) items = items.filter((v) => Number(v.manufacturingYear) >= Number(minYear));
    if (maxYear && !isNaN(Number(maxYear))) items = items.filter((v) => Number(v.manufacturingYear) <= Number(maxYear));
    if (maxMileage && !isNaN(Number(maxMileage))) items = items.filter((v) => v.mileage != null && Number(v.mileage) <= Number(maxMileage));
    if (fuelType) items = items.filter((v) => v.fuelType === fuelType);
    if (transmission) items = items.filter((v) => v.transmission === transmission);
    if (district) items = items.filter((v) => v.district === district);
    if (sellerType && ['INDIVIDUAL', 'DEALER'].includes(sellerType)) items = items.filter((v) => v.sellerType === sellerType);
    if (condition) items = items.filter((v) => v.condition === condition);
    if (featured === 'true') items = items.filter((v) => Boolean(v.isFeatured));
    if (dealerId) items = items.filter((v) => v.dealerId === dealerId);

    if (q && String(q).trim()) {
      const term = String(q).trim().toLowerCase();
      items = items.filter((v) => {
        const bName = (brandMap.get(v.brandId)?.name || '').toLowerCase();
        const mName = (v.modelId ? modelMap.get(v.modelId)?.name || '' : '').toLowerCase();
        const cName = (catMap.get(v.categoryId)?.name || '').toLowerCase();
        return (
          (v.title || '').toLowerCase().includes(term) ||
          (v.description || '').toLowerCase().includes(term) ||
          (v.variant || '').toLowerCase().includes(term) ||
          (v.customModel || '').toLowerCase().includes(term) ||
          (v.district || '').toLowerCase().includes(term) ||
          (v.city || '').toLowerCase().includes(term) ||
          bName.includes(term) ||
          mName.includes(term) ||
          cName.includes(term)
        );
      });
    }

    switch (sort) {
      case 'oldest':
        items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      case 'price_asc':
        items.sort((a, b) => Number(a.price) - Number(b.price));
        break;
      case 'price_desc':
        items.sort((a, b) => Number(b.price) - Number(a.price));
        break;
      case 'year_desc':
        items.sort((a, b) => Number(b.manufacturingYear) - Number(a.manufacturingYear));
        break;
      case 'newest':
      default:
        items.sort(
          (a, b) =>
            (b.isTopAd ? 1 : 0) - (a.isTopAd ? 1 : 0) ||
            (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) ||
            new Date(b.lastBumpedAt || b.createdAt) - new Date(a.lastBumpedAt || a.createdAt)
        );
        break;
    }

    const total = items.length;
    const sliced = items.slice((currentPage - 1) * take, currentPage * take);
    const hydrated = await hydrateVehicleCards(sliced, { catMap, brandMap, modelMap, dealerMap });

    res.json({
      items: hydrated,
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
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid vehicle ID' });

    const vDoc = await db.collection('vehicles').doc(String(id)).get();
    if (!vDoc.exists) return res.status(404).json({ error: 'Vehicle advertisement not found' });
    const v = { ...serializeDoc(vDoc), id };

    const isOwner = req.user && req.user.id === v.userId;
    const isAdmin = req.user && ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(req.user.role);
    if (v.status !== 'PUBLISHED' && v.status !== 'SOLD' && !isOwner && !isAdmin) {
      return res.status(404).json({ error: 'This advertisement is not currently available' });
    }

    if (!isOwner && !isAdmin) {
      db.collection('vehicles').doc(String(id)).update({ viewsCount: FieldValue.increment(1) }).catch(() => {});
    }

    const [catDoc, brandDoc, modelDoc, pkgDoc, dealerDoc, userDoc, imgSnap, specSnap, simSnap, catMap, brandMap, modelMap, dealerMap] =
      await Promise.all([
        v.categoryId ? db.collection('categories').doc(v.categoryId).get() : null,
        v.brandId ? db.collection('brands').doc(v.brandId).get() : null,
        v.modelId ? db.collection('models').doc(v.modelId).get() : null,
        v.packageId ? db.collection('packages').doc(v.packageId).get() : null,
        v.dealerId ? db.collection('dealers').doc(v.dealerId).get() : null,
        v.userId ? db.collection('users').doc(v.userId).get() : null,
        db.collection('vehicleImages').where('vehicleId', '==', id).get(),
        db.collection('vehicleSpecifications').where('vehicleId', '==', id).get(),
        db.collection('vehicles').where('status', '==', 'PUBLISHED').where('categoryId', '==', v.categoryId).limit(6).get(),
        getCollectionMap('categories'),
        getCollectionMap('brands'),
        getCollectionMap('models'),
        getCollectionMap('dealers'),
      ]);

    const images = serializeSnap(imgSnap).sort(
      (a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0) || (a.sortOrder || 0) - (b.sortOrder || 0)
    );
    const specifications = serializeSnap(specSnap);
    const similarRaw = serializeSnap(simSnap)
      .filter((s) => Number(s.id) !== id)
      .slice(0, 4);
    const similar = await hydrateVehicleCards(similarRaw, { catMap, brandMap, modelMap, dealerMap });

    let isFavourited = false;
    if (req.user) {
      const fSnap = await db.collection('favourites').where('userId', '==', req.user.id).where('vehicleId', '==', id).limit(1).get();
      isFavourited = !fSnap.empty;
    }

    const u = userDoc && userDoc.exists ? serializeDoc(userDoc) : null;
    const dl = dealerDoc && dealerDoc.exists ? serializeDoc(dealerDoc) : null;

    res.json({
      vehicle: {
        ...v,
        category: catDoc && catDoc.exists ? serializeDoc(catDoc) : null,
        brand: brandDoc && brandDoc.exists ? serializeDoc(brandDoc) : null,
        model: modelDoc && modelDoc.exists ? serializeDoc(modelDoc) : null,
        package: pkgDoc && pkgDoc.exists ? serializeDoc(pkgDoc) : null,
        dealer: dl,
        user: u ? { id: u.id, name: u.name, avatar: u.avatar || null, createdAt: u.createdAt } : null,
        images,
        specifications,
      },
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
      await db.collection('vehicles').doc(String(id)).update({ phoneClicks: FieldValue.increment(1) });
    } else if (type === 'whatsapp') {
      await db.collection('vehicles').doc(String(id)).update({ whatsappClicks: FieldValue.increment(1) });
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

    if (!categoryId || !brandId) return res.status(400).json({ error: 'Vehicle category and brand are required' });
    const yearNum = Number(manufacturingYear);
    if (!yearNum || yearNum < 1950 || yearNum > new Date().getFullYear() + 1) {
      return res.status(400).json({ error: 'Valid manufacturing year is required' });
    }
    const priceNum = Number(price);
    if (!priceNum || priceNum < 10000) return res.status(400).json({ error: 'Please enter a valid price in LKR' });
    if (!fuelType || !transmission) return res.status(400).json({ error: 'Fuel type and transmission are required' });
    if (!description || String(description).trim().length < 15) {
      return res.status(400).json({ error: 'Please provide a vehicle description (at least 15 characters)' });
    }
    const cleanContact = cleanPhone(contactNumber);
    if (!cleanContact || !isValidSriLankanPhone(cleanContact)) {
      return res.status(400).json({ error: 'Valid Sri Lankan contact number is required' });
    }
    if (!district || !city) return res.status(400).json({ error: 'District and city/town are required' });

    const pkgSnap = await db.collection('packages').where('isActive', '==', true).get();
    const activePkgs = serializeSnap(pkgSnap);
    const selectedPkg =
      activePkgs.find((p) => p.id === packageId) || activePkgs.find((p) => p.slug === 'free') || activePkgs[0];
    if (!selectedPkg) return res.status(400).json({ error: 'Selected advertisement package is unavailable' });

    const imgCheck = validateImagesPayload(images, selectedPkg.maxImages || 5);
    if (!imgCheck.valid) return res.status(400).json({ error: imgCheck.error });

    const [brandDoc, modelDoc, settingsDoc, dealerSnap] = await Promise.all([
      db.collection('brands').doc(brandId).get(),
      modelId ? db.collection('models').doc(modelId).get() : null,
      db.collection('websiteSettings').doc('global_settings').get(),
      db.collection('dealers').where('userId', '==', req.user.id).limit(1).get(),
    ]);

    if (!brandDoc.exists) return res.status(400).json({ error: 'Invalid vehicle brand' });
    const brand = serializeDoc(brandDoc);
    const model = modelDoc && modelDoc.exists ? serializeDoc(modelDoc) : null;
    const settings = settingsDoc.exists ? settingsDoc.data() : {};
    const userDealer = dealerSnap.empty ? null : serializeDoc(dealerSnap.docs[0]);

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

    const isFree = Number(selectedPkg.priceLkr) === 0;
    const requireApproval = settings.requireAdApproval !== false;
    const initialStatus = requireApproval || !isFree ? 'PENDING_APPROVAL' : 'PUBLISHED';
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + (selectedPkg.durationDays || 30) * 24 * 60 * 60 * 1000).toISOString();
    const resolvedSellerType = sellerType === 'DEALER' && userDealer ? 'DEALER' : 'INDIVIDUAL';
    const vehicleId = await getNextSequence('vehicles');
    const primaryImg = imgCheck.normalized.find((i) => i.isPrimary) || imgCheck.normalized[0] || null;

    const vehicleRecord = {
      id: vehicleId,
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
      primaryImage: primaryImg ? primaryImg.url : null,
      isFeatured: isFree ? Boolean(selectedPkg.isFeatured) : false,
      isHomepage: isFree ? Boolean(selectedPkg.isHomepage) : false,
      isTopAd: isFree ? Boolean(selectedPkg.isTopListing) : false,
      bumpUpsRemaining: isFree ? Number(selectedPkg.bumpUpsCount || 0) : 0,
      lastBumpedAt: now,
      expiresAt,
      status: initialStatus,
      rejectionReason: null,
      approvedAt: initialStatus === 'PUBLISHED' ? now : null,
      approvedById: null,
      soldAt: null,
      viewsCount: 0,
      phoneClicks: 0,
      whatsappClicks: 0,
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(db.collection('vehicles').doc(String(vehicleId)), vehicleRecord);

    const savedImages = [];
    for (const img of imgCheck.normalized) {
      const imgId = newId();
      const rec = { id: imgId, vehicleId, ...img, createdAt: now };
      batch.set(db.collection('vehicleImages').doc(imgId), rec);
      savedImages.push(rec);
    }

    if (Array.isArray(specifications)) {
      for (const s of specifications.filter((x) => x && x.specKey && x.specValue).slice(0, 20)) {
        const specId = newId();
        batch.set(db.collection('vehicleSpecifications').doc(specId), {
          id: specId,
          vehicleId,
          specKey: String(s.specKey).trim(),
          specValue: String(s.specValue).trim(),
        });
      }
    }

    const paymentId = newId();
    const refCode = `TV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const paymentRecord = {
      id: paymentId,
      referenceCode: refCode,
      userId: req.user.id,
      vehicleId,
      packageId: selectedPkg.id,
      amountLkr: isFree ? 0 : Number(selectedPkg.priceLkr),
      currency: 'LKR',
      paymentMethod: isFree ? 'FREE' : paymentMethod === 'GATEWAY' ? 'GATEWAY' : 'BANK_TRANSFER',
      gatewayProvider: null,
      gatewayTransactionId: null,
      status: isFree ? 'PAID' : 'PENDING',
      bankSlipUrl: bankSlipUrl || null,
      bankReference: bankReference || null,
      notes: null,
      verifiedById: null,
      verifiedAt: isFree ? now : null,
      createdAt: now,
      updatedAt: now,
    };
    batch.set(db.collection('payments').doc(paymentId), paymentRecord);

    await batch.commit();

    await createNotification({
      userId: req.user.id,
      title: initialStatus === 'PUBLISHED' ? 'Advertisement Published!' : 'Advertisement Submitted for Review',
      message: isFree
        ? `Your ad "${vehicleRecord.title}" has been submitted (${initialStatus.replace('_', ' ')}).`
        : `Your ad "${vehicleRecord.title}" (${selectedPkg.name} - Rs. ${Number(selectedPkg.priceLkr).toLocaleString()}) is awaiting payment verification (${refCode}).`,
      type: 'APPROVAL',
      link: '/dashboard',
    });

    res.status(201).json({
      message:
        initialStatus === 'PUBLISHED'
          ? 'Vehicle advertisement published successfully!'
          : 'Vehicle advertisement submitted and pending review.',
      vehicle: { ...vehicleRecord, brand, model, package: selectedPkg, images: savedImages },
      payment: paymentRecord,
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

    const doc = await db.collection('vehicles').doc(String(id)).get();
    if (!doc.exists) return res.status(404).json({ error: 'Advertisement not found' });
    const existing = serializeDoc(doc);

    const isAdmin = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(req.user.role);
    if (existing.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'You can only edit your own advertisements' });
    }

    const body = req.body;
    const pkgDoc = existing.packageId ? await db.collection('packages').doc(existing.packageId).get() : null;
    const maxImages = pkgDoc && pkgDoc.exists ? Number(pkgDoc.data().maxImages || 10) : 10;

    const now = new Date().toISOString();
    const updates = { updatedAt: now };
    const directFields = [
      'title', 'categoryId', 'brandId', 'modelId', 'customModel', 'variant', 'condition',
      'fuelType', 'transmission', 'bodyType', 'exteriorColour', 'priceType', 'description',
      'registrationNumber', 'registrationStatus', 'importStatus', 'sellerName', 'district', 'city', 'location',
    ];
    for (const f of directFields) {
      if (body[f] !== undefined) updates[f] = body[f];
    }
    const numFields = ['manufacturingYear', 'registrationYear', 'mileage', 'engineCapacity', 'doors', 'seats', 'price', 'previousOwners'];
    for (const f of numFields) {
      if (body[f] !== undefined) updates[f] = body[f] === '' || body[f] === null ? null : Number(body[f]);
    }
    if (body.contactNumber !== undefined) updates.contactNumber = cleanPhone(body.contactNumber);
    if (body.whatsappNumber !== undefined) updates.whatsappNumber = body.whatsappNumber ? cleanPhone(body.whatsappNumber) : null;

    if (Array.isArray(body.images)) {
      const check = validateImagesPayload(body.images, maxImages);
      if (!check.valid) return res.status(400).json({ error: check.error });

      const oldImgs = await db.collection('vehicleImages').where('vehicleId', '==', id).get();
      const batch = db.batch();
      oldImgs.docs.forEach((d) => batch.delete(d.ref));
      for (const img of check.normalized) {
        const imgId = newId();
        batch.set(db.collection('vehicleImages').doc(imgId), { id: imgId, vehicleId: id, ...img, createdAt: now });
      }
      const primary = check.normalized.find((i) => i.isPrimary) || check.normalized[0] || null;
      updates.primaryImage = primary ? primary.url : null;
      batch.update(db.collection('vehicles').doc(String(id)), updates);
      await batch.commit();
    } else {
      await db.collection('vehicles').doc(String(id)).update(updates);
    }

    res.json({ message: 'Advertisement updated successfully', vehicle: { ...existing, ...updates, id } });
  } catch (error) {
    console.error('[Vehicles] updateVehicle error:', error);
    res.status(500).json({ error: 'Failed to update advertisement' });
  }
};

exports.deleteVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const doc = await db.collection('vehicles').doc(String(id)).get();
    if (!doc.exists) return res.status(404).json({ error: 'Advertisement not found' });
    const existing = serializeDoc(doc);

    const isAdmin = ['SUPER_ADMIN', 'ADMIN'].includes(req.user.role);
    if (existing.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'You can only delete your own advertisements' });
    }

    const [imgs, specs, favs, pays] = await Promise.all([
      db.collection('vehicleImages').where('vehicleId', '==', id).get(),
      db.collection('vehicleSpecifications').where('vehicleId', '==', id).get(),
      db.collection('favourites').where('vehicleId', '==', id).get(),
      db.collection('payments').where('vehicleId', '==', id).get(),
    ]);

    const batch = db.batch();
    batch.delete(doc.ref);
    imgs.docs.forEach((d) => batch.delete(d.ref));
    specs.docs.forEach((d) => batch.delete(d.ref));
    favs.docs.forEach((d) => batch.delete(d.ref));
    pays.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();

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
    const doc = await db.collection('vehicles').doc(String(id)).get();
    if (!doc.exists) return res.status(404).json({ error: 'Advertisement not found' });
    const existing = serializeDoc(doc);

    const isAdmin = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(req.user.role);
    if (existing.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: 'You can only update your own advertisements' });
    }

    const now = new Date().toISOString();
    await doc.ref.update({ status: 'SOLD', soldAt: now, updatedAt: now });
    res.json({ message: 'Vehicle marked as Sold', vehicle: { ...existing, id, status: 'SOLD', soldAt: now } });
  } catch {
    res.status(500).json({ error: 'Failed to mark as sold' });
  }
};

exports.renewVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const doc = await db.collection('vehicles').doc(String(id)).get();
    if (!doc.exists) return res.status(404).json({ error: 'Advertisement not found' });
    const existing = serializeDoc(doc);

    if (existing.userId !== req.user.id && !['SUPER_ADMIN', 'ADMIN'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorized to renew this advertisement' });
    }

    const pkgDoc = existing.packageId ? await db.collection('packages').doc(existing.packageId).get() : null;
    const days = pkgDoc && pkgDoc.exists ? Number(pkgDoc.data().durationDays || 30) : 30;
    const now = new Date().toISOString();
    const newExpiry = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    const nextStatus = existing.status === 'EXPIRED' ? 'PUBLISHED' : existing.status;

    await doc.ref.update({ status: nextStatus, expiresAt: newExpiry, lastBumpedAt: now, updatedAt: now });
    res.json({ message: `Advertisement renewed for ${days} days`, vehicle: { ...existing, id, status: nextStatus, expiresAt: newExpiry } });
  } catch {
    res.status(500).json({ error: 'Failed to renew advertisement' });
  }
};

exports.bumpVehicle = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const doc = await db.collection('vehicles').doc(String(id)).get();
    if (!doc.exists) return res.status(404).json({ error: 'Advertisement not found' });
    const existing = serializeDoc(doc);

    if (existing.userId !== req.user.id) return res.status(403).json({ error: 'Not authorized' });
    if (Number(existing.bumpUpsRemaining || 0) <= 0) {
      return res.status(400).json({ error: 'No bump-ups remaining on this advertisement' });
    }

    const now = new Date().toISOString();
    const remaining = Number(existing.bumpUpsRemaining) - 1;
    await doc.ref.update({ bumpUpsRemaining: remaining, lastBumpedAt: now, updatedAt: now });
    res.json({ message: 'Advertisement bumped to top!', vehicle: { ...existing, id, bumpUpsRemaining: remaining } });
  } catch {
    res.status(500).json({ error: 'Failed to bump advertisement' });
  }
};
