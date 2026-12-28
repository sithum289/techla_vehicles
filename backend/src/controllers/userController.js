const { db } = require('../firebase');
const { serializeDoc, serializeSnap, getCollectionMap } = require('../utils/firestoreHelpers');
const { cleanPhone, cleanNic, isValidSriLankanPhone, isValidSriLankanNIC, isValidName } = require('../utils/validators');

exports.getMyProfile = async (req, res) => {
  try {
    const [uDoc, pDoc, dSnap] = await Promise.all([
      db.collection('users').doc(req.user.id).get(),
      db.collection('userProfiles').doc(req.user.id).get(),
      db.collection('dealers').where('userId', '==', req.user.id).limit(1).get(),
    ]);
    const u = serializeDoc(uDoc);
    if (!u) return res.status(404).json({ error: 'User not found' });
    delete u.password;
    res.json({
      ...u,
      profile: pDoc.exists ? serializeDoc(pDoc) : null,
      dealer: dSnap.empty ? null : serializeDoc(dSnap.docs[0]),
    });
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

    const now = new Date().toISOString();
    const userUpdates = { updatedAt: now };
    if (cleanName !== undefined) userUpdates.name = cleanName;
    if (cleanP !== undefined) userUpdates.phone = cleanP;
    if (cleanW !== undefined) userUpdates.whatsapp = cleanW;
    if (avatar !== undefined) userUpdates.avatar = avatar;

    const profileUpdates = { id: req.user.id, userId: req.user.id, updatedAt: now };
    if (district !== undefined) profileUpdates.district = district;
    if (city !== undefined) profileUpdates.city = city;
    if (address !== undefined) profileUpdates.address = address;
    if (cleanW !== undefined) profileUpdates.whatsapp = cleanW;
    if (bio !== undefined) profileUpdates.bio = bio;
    if (cleanN !== undefined) profileUpdates.nicNumber = cleanN;
    if (preferredLang !== undefined) profileUpdates.preferredLang = preferredLang;

    await Promise.all([
      db.collection('users').doc(req.user.id).set(userUpdates, { merge: true }),
      db.collection('userProfiles').doc(req.user.id).set(profileUpdates, { merge: true }),
    ]);

    const [uDoc, pDoc] = await Promise.all([
      db.collection('users').doc(req.user.id).get(),
      db.collection('userProfiles').doc(req.user.id).get(),
    ]);
    const u = serializeDoc(uDoc);
    delete u.password;

    res.json({ message: 'Profile updated successfully', user: { ...u, profile: serializeDoc(pDoc) } });
  } catch (error) {
    console.error('[Users] updateMyProfile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

exports.getMyDashboard = async (req, res) => {
  try {
    const userId = req.user.id;
    const [vSnap, fSnap, pSnap, nSnap] = await Promise.all([
      db.collection('vehicles').where('userId', '==', userId).get(),
      db.collection('favourites').where('userId', '==', userId).get(),
      db.collection('payments').where('userId', '==', userId).get(),
      db.collection('notifications').where('userId', '==', userId).where('isRead', '==', false).get(),
    ]);

    const counts = { PUBLISHED: 0, PENDING_APPROVAL: 0, REJECTED: 0, EXPIRED: 0, SOLD: 0 };
    let totalViews = 0;
    let totalPhoneClicks = 0;
    let totalWhatsappClicks = 0;

    for (const d of vSnap.docs) {
      const v = d.data();
      if (counts[v.status] !== undefined) counts[v.status]++;
      totalViews += Number(v.viewsCount || 0);
      totalPhoneClicks += Number(v.phoneClicks || 0);
      totalWhatsappClicks += Number(v.whatsappClicks || 0);
    }

    res.json({
      totalAds: vSnap.size,
      publishedAds: counts.PUBLISHED,
      pendingAds: counts.PENDING_APPROVAL,
      rejectedAds: counts.REJECTED,
      expiredAds: counts.EXPIRED,
      soldAds: counts.SOLD,
      totalViews,
      totalPhoneClicks,
      totalWhatsappClicks,
      favouritesCount: fSnap.size,
      paymentsCount: pSnap.size,
      unreadNotifications: nSnap.size,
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
    const currentPage = Math.max(1, Number(page) || 1);

    const [vSnap, catMap, brandMap, modelMap, pkgMap] = await Promise.all([
      db.collection('vehicles').where('userId', '==', req.user.id).get(),
      getCollectionMap('categories'),
      getCollectionMap('brands'),
      getCollectionMap('models'),
      getCollectionMap('packages'),
    ]);

    let all = serializeSnap(vSnap);
    if (status && status !== 'ALL') {
      all = all.filter((v) => v.status === status);
    }
    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const total = all.length;
    const sliced = all.slice((currentPage - 1) * take, currentPage * take);

    const items = await Promise.all(
      sliced.map(async (v) => {
        const imgSnap = await db.collection('vehicleImages').where('vehicleId', '==', Number(v.id)).get();
        const imgs = serializeSnap(imgSnap).sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0) || (a.sortOrder || 0) - (b.sortOrder || 0));
        return {
          ...v,
          id: Number(v.id),
          category: catMap.get(v.categoryId) || null,
          brand: brandMap.get(v.brandId) || null,
          model: v.modelId ? modelMap.get(v.modelId) || null : null,
          package: v.packageId ? pkgMap.get(v.packageId) || null : null,
          images: imgs.slice(0, 1),
        };
      })
    );

    res.json({ items, total, page: currentPage, totalPages: Math.ceil(total / take) });
  } catch (error) {
    console.error('[Users] getMyVehicles error:', error);
    res.status(500).json({ error: 'Failed to fetch your advertisements' });
  }
};
