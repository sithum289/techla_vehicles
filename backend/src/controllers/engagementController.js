const { db } = require('../firebase');
const { newId, serializeDoc, serializeSnap, getCollectionMap } = require('../utils/firestoreHelpers');

// ==================== FAVOURITES ====================
exports.getFavourites = async (req, res) => {
  try {
    const [fSnap, catMap, brandMap, modelMap, dealerMap] = await Promise.all([
      db.collection('favourites').where('userId', '==', req.user.id).get(),
      getCollectionMap('categories'),
      getCollectionMap('brands'),
      getCollectionMap('models'),
      getCollectionMap('dealers'),
    ]);

    const favs = serializeSnap(fSnap).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const results = await Promise.all(
      favs.map(async (f) => {
        const vDoc = await db.collection('vehicles').doc(String(f.vehicleId)).get();
        if (!vDoc.exists) return null;
        const v = serializeDoc(vDoc);
        return {
          favouriteId: f.id,
          savedAt: f.createdAt,
          vehicle: {
            ...v,
            id: Number(v.id),
            category: catMap.get(v.categoryId) || null,
            brand: brandMap.get(v.brandId) || null,
            model: v.modelId ? modelMap.get(v.modelId) || null : null,
            dealer: v.dealerId ? dealerMap.get(v.dealerId) || null : null,
            images: v.primaryImage ? [{ id: 'primary', url: v.primaryImage, isPrimary: true }] : [],
          },
        };
      })
    );
    res.json(results.filter(Boolean));
  } catch (error) {
    console.error('[Favourites] getFavourites error:', error);
    res.status(500).json({ error: 'Failed to load favourites' });
  }
};

exports.toggleFavourite = async (req, res) => {
  try {
    const vehicleId = Number(req.params.vehicleId);
    if (!Number.isInteger(vehicleId)) return res.status(400).json({ error: 'Invalid vehicle ID' });

    const snap = await db.collection('favourites').where('userId', '==', req.user.id).where('vehicleId', '==', vehicleId).limit(1).get();
    if (!snap.empty) {
      await snap.docs[0].ref.delete();
      return res.json({ favourited: false, message: 'Removed from favourites' });
    }

    const id = newId();
    await db.collection('favourites').doc(id).set({
      id,
      userId: req.user.id,
      vehicleId,
      createdAt: new Date().toISOString(),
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
    const snap = await db.collection('favourites').where('userId', '==', req.user.id).where('vehicleId', '==', vehicleId).get();
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    res.json({ favourited: false, message: 'Removed from favourites' });
  } catch {
    res.status(500).json({ error: 'Failed to remove favourite' });
  }
};

// ==================== NOTIFICATIONS ====================
exports.getNotifications = async (req, res) => {
  try {
    const snap = await db.collection('notifications').where('userId', '==', req.user.id).get();
    const items = serializeSnap(snap)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 40);
    res.json(items);
  } catch {
    res.status(500).json({ error: 'Failed to load notifications' });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const doc = await db.collection('notifications').doc(req.params.id).get();
    if (doc.exists && doc.data().userId === req.user.id) {
      await doc.ref.update({ isRead: true });
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to update notification' });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    const snap = await db.collection('notifications').where('userId', '==', req.user.id).where('isRead', '==', false).get();
    const batch = db.batch();
    snap.docs.forEach((d) => batch.update(d.ref, { isRead: true }));
    await batch.commit();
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

    const now = new Date().toISOString();
    const id = newId();
    const report = {
      id,
      vehicleId: vehicleId ? Number(vehicleId) : null,
      reporterId: req.user?.id || null,
      reporterName: reporterName || req.user?.name || 'Guest',
      reporterEmail: reporterEmail || req.user?.email || null,
      type: type === 'COMPLAINT' ? 'COMPLAINT' : 'REPORT',
      reason: String(reason).trim(),
      details: details ? String(details).trim() : null,
      status: 'OPEN',
      adminNotes: null,
      resolvedById: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection('reports').doc(id).set(report);
    res.status(201).json({
      message: 'Thank you. Your report has been submitted to our moderation team.',
      report,
    });
  } catch (error) {
    console.error('[Reports] createReport error:', error);
    res.status(500).json({ error: 'Failed to submit report' });
  }
};
