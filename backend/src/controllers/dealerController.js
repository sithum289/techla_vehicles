const { db } = require('../firebase');
const { newId, serializeDoc, serializeSnap, getCollectionMap } = require('../utils/firestoreHelpers');
const { slugify } = require('../utils/sriLanka');
const { cleanPhone, isValidEmail, isValidSriLankanPhone } = require('../utils/validators');

exports.listDealers = async (req, res) => {
  try {
    const { district, q, verified, page = 1, limit = 12 } = req.query;
    const take = Math.min(48, Math.max(1, Number(limit) || 12));
    const currentPage = Math.max(1, Number(page) || 1);

    const [dSnap, vSnap] = await Promise.all([
      db.collection('dealers').where('status', '==', 'APPROVED').get(),
      db.collection('vehicles').where('status', '==', 'PUBLISHED').get(),
    ]);

    const vehicleCountByDealer = {};
    for (const doc of vSnap.docs) {
      const dId = doc.data().dealerId;
      if (dId) vehicleCountByDealer[dId] = (vehicleCountByDealer[dId] || 0) + 1;
    }

    let items = serializeSnap(dSnap);
    if (district) items = items.filter((d) => d.district === district);
    if (verified === 'true') items = items.filter((d) => d.isVerified);
    if (q) {
      const term = String(q).trim().toLowerCase();
      items = items.filter(
        (d) =>
          (d.businessName || '').toLowerCase().includes(term) ||
          (d.city || '').toLowerCase().includes(term) ||
          (d.district || '').toLowerCase().includes(term)
      );
    }

    items.sort((a, b) => (b.isVerified ? 1 : 0) - (a.isVerified ? 1 : 0) || new Date(b.createdAt) - new Date(a.createdAt));

    const total = items.length;
    const sliced = items.slice((currentPage - 1) * take, currentPage * take).map((d) => ({
      ...d,
      _count: { vehicles: vehicleCountByDealer[d.id] || 0 },
    }));

    res.json({ items: sliced, total, page: currentPage, totalPages: Math.ceil(total / take) });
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
    const currentPage = Math.max(1, Number(page) || 1);

    const dSnap = await db.collection('dealers').where('slug', '==', slug).limit(1).get();
    if (dSnap.empty) return res.status(404).json({ error: 'Dealer not found' });

    const dealer = serializeDoc(dSnap.docs[0]);
    if (dealer.status === 'SUSPENDED') return res.status(404).json({ error: 'Dealer not found' });

    const [vSnap, catMap, brandMap, modelMap] = await Promise.all([
      db.collection('vehicles').where('dealerId', '==', dealer.id).get(),
      getCollectionMap('categories'),
      getCollectionMap('brands'),
      getCollectionMap('models'),
    ]);

    const published = serializeSnap(vSnap)
      .filter((v) => v.status === 'PUBLISHED')
      .sort((a, b) => (b.isTopAd ? 1 : 0) - (a.isTopAd ? 1 : 0) || (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || new Date(b.createdAt) - new Date(a.createdAt));

    const sliced = published.slice((currentPage - 1) * take, currentPage * take);
    const vehicles = await Promise.all(
      sliced.map(async (v) => {
        const imgSnap = await db.collection('vehicleImages').where('vehicleId', '==', Number(v.id)).get();
        const imgs = serializeSnap(imgSnap).sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0) || (a.sortOrder || 0) - (b.sortOrder || 0));
        return {
          ...v,
          id: Number(v.id),
          category: catMap.get(v.categoryId) || null,
          brand: brandMap.get(v.brandId) || null,
          model: v.modelId ? modelMap.get(v.modelId) || null : null,
          dealer,
          images: imgs.slice(0, 1),
        };
      })
    );

    res.json({
      dealer: { ...dealer, _count: { vehicles: published.length } },
      vehicles,
      totalVehicles: published.length,
      page: currentPage,
      totalPages: Math.ceil(published.length / take),
    });
  } catch (error) {
    console.error('[Dealers] getDealerBySlug error:', error);
    res.status(500).json({ error: 'Failed to load dealer profile' });
  }
};

exports.registerDealer = async (req, res) => {
  try {
    const existing = await db.collection('dealers').where('userId', '==', req.user.id).limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'You already have a dealer profile' });

    const { businessName, contactNumber, whatsappNumber, email, businessAddress, district, city, description, website, logo } = req.body;
    if (!businessName || String(businessName).trim().length < 2) {
      return res.status(400).json({ error: 'Business name is required' });
    }
    const cleanContact = cleanPhone(contactNumber);
    if (!cleanContact || !isValidSriLankanPhone(cleanContact)) {
      return res.status(400).json({ error: 'Valid Sri Lankan business contact number is required' });
    }
    const cleanEmail = String(email || req.user.email).trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) return res.status(400).json({ error: 'Valid business email is required' });
    if (!district || !businessAddress) return res.status(400).json({ error: 'District and business address are required' });

    const now = new Date().toISOString();
    const id = newId();
    const dealer = {
      id,
      userId: req.user.id,
      slug: `${slugify(businessName) || 'dealer'}-${Date.now().toString(36)}`,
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
      banner: null,
      isVerified: false,
      verifiedAt: null,
      status: 'APPROVED',
      createdAt: now,
      updatedAt: now,
    };

    await db.collection('dealers').doc(id).set(dealer);
    if (req.user.role === 'USER') {
      await db.collection('users').doc(req.user.id).update({ role: 'DEALER', updatedAt: now });
    }

    res.status(201).json({ message: 'Dealer account created successfully', dealer });
  } catch (error) {
    console.error('[Dealers] registerDealer error:', error);
    res.status(500).json({ error: 'Failed to create dealer profile' });
  }
};

exports.getMyDealerProfile = async (req, res) => {
  try {
    const snap = await db.collection('dealers').where('userId', '==', req.user.id).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'Dealer profile not found' });
    res.json(serializeDoc(snap.docs[0]));
  } catch {
    res.status(500).json({ error: 'Failed to load dealer profile' });
  }
};

exports.updateMyDealerProfile = async (req, res) => {
  try {
    const snap = await db.collection('dealers').where('userId', '==', req.user.id).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'Dealer profile not found' });
    const dealer = serializeDoc(snap.docs[0]);

    const { businessName, logo, banner, description, contactNumber, whatsappNumber, email, website, businessAddress, district, city } = req.body;
    const updates = { updatedAt: new Date().toISOString() };
    if (businessName !== undefined) updates.businessName = String(businessName).trim();
    if (logo !== undefined) updates.logo = logo;
    if (banner !== undefined) updates.banner = banner;
    if (description !== undefined) updates.description = description;
    if (contactNumber !== undefined) updates.contactNumber = cleanPhone(contactNumber);
    if (whatsappNumber !== undefined) updates.whatsappNumber = whatsappNumber ? cleanPhone(whatsappNumber) : null;
    if (email !== undefined) updates.email = String(email).trim().toLowerCase();
    if (website !== undefined) updates.website = website;
    if (businessAddress !== undefined) updates.businessAddress = businessAddress;
    if (district !== undefined) updates.district = district;
    if (city !== undefined) updates.city = city;

    await db.collection('dealers').doc(dealer.id).update(updates);
    res.json({ message: 'Dealer profile updated', dealer: { ...dealer, ...updates } });
  } catch (error) {
    console.error('[Dealers] updateMyDealerProfile error:', error);
    res.status(500).json({ error: 'Failed to update dealer profile' });
  }
};

exports.getMyDealerStats = async (req, res) => {
  try {
    const snap = await db.collection('dealers').where('userId', '==', req.user.id).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'Dealer profile not found' });
    const dealer = serializeDoc(snap.docs[0]);

    const vSnap = await db.collection('vehicles').where('userId', '==', req.user.id).get();
    const counts = { PUBLISHED: 0, PENDING_APPROVAL: 0, SOLD: 0, EXPIRED: 0, REJECTED: 0 };
    let totalViews = 0;
    let phoneClicks = 0;
    let whatsappClicks = 0;

    for (const d of vSnap.docs) {
      const v = d.data();
      if (counts[v.status] !== undefined) counts[v.status]++;
      totalViews += Number(v.viewsCount || 0);
      phoneClicks += Number(v.phoneClicks || 0);
      whatsappClicks += Number(v.whatsappClicks || 0);
    }

    res.json({
      dealer,
      stats: {
        totalListings: vSnap.size,
        activeListings: counts.PUBLISHED,
        pendingListings: counts.PENDING_APPROVAL,
        soldListings: counts.SOLD,
        expiredListings: counts.EXPIRED,
        totalViews,
        phoneClicks,
        whatsappClicks,
      },
    });
  } catch (error) {
    console.error('[Dealers] getMyDealerStats error:', error);
    res.status(500).json({ error: 'Failed to load dealer statistics' });
  }
};
