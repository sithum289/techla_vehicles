const { db } = require('../firebase');
const { newId, serializeSnap } = require('../utils/firestoreHelpers');
const { slugify } = require('../utils/sriLanka');
const { recordAuditLog } = require('../utils/audit');

// ==================== CATEGORIES ====================
exports.getCategories = async (req, res) => {
  try {
    const includeInactive = req.query.all === 'true';
    const [catSnap, vSnap] = await Promise.all([
      db.collection('categories').get(),
      db.collection('vehicles').where('status', '==', 'PUBLISHED').get(),
    ]);

    const counts = {};
    for (const d of vSnap.docs) {
      const cId = d.data().categoryId;
      if (cId) counts[cId] = (counts[cId] || 0) + 1;
    }

    const allCats = serializeSnap(catSnap).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || (a.name || '').localeCompare(b.name || ''));
    const filtered = includeInactive ? allCats : allCats.filter((c) => c.isActive !== false && !c.parentId);

    const result = filtered.map((c) => ({
      ...c,
      subcategories: allCats.filter((sub) => sub.parentId === c.id && (includeInactive || sub.isActive !== false)),
      _count: { vehicles: counts[c.id] || 0 },
    }));
    res.json(result);
  } catch (error) {
    console.error('[Taxonomy] getCategories error:', error);
    res.status(500).json({ error: 'Failed to load categories' });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const { name, slug, icon, description, parentId, sortOrder, isActive } = req.body;
    if (!name || String(name).trim().length < 2) return res.status(400).json({ error: 'Category name is required' });
    const cleanSlug = slugify(slug || name);
    const existing = await db.collection('categories').where('slug', '==', cleanSlug).limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'Category slug already exists' });

    const now = new Date().toISOString();
    const id = newId();
    const cat = {
      id,
      name: String(name).trim(),
      slug: cleanSlug,
      icon: icon || 'Car',
      description: description || null,
      parentId: parentId || null,
      sortOrder: Number(sortOrder) || 0,
      isActive: isActive !== false,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection('categories').doc(id).set(cat);
    await recordAuditLog({ req, action: 'CREATE_CATEGORY', entityType: 'VehicleCategory', entityId: id, details: { name: cat.name } });
    res.status(201).json(cat);
  } catch {
    res.status(500).json({ error: 'Failed to create category' });
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, icon, description, parentId, sortOrder, isActive } = req.body;
    const updates = { updatedAt: new Date().toISOString() };
    if (name !== undefined) updates.name = String(name).trim();
    if (slug !== undefined) updates.slug = slugify(slug);
    if (icon !== undefined) updates.icon = icon;
    if (description !== undefined) updates.description = description;
    if (parentId !== undefined) updates.parentId = parentId || null;
    if (sortOrder !== undefined) updates.sortOrder = Number(sortOrder);
    if (isActive !== undefined) updates.isActive = Boolean(isActive);

    await db.collection('categories').doc(id).update(updates);
    await recordAuditLog({ req, action: 'UPDATE_CATEGORY', entityType: 'VehicleCategory', entityId: id });
    res.json({ id, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update category' });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const linked = await db.collection('vehicles').where('categoryId', '==', id).limit(1).get();
    if (!linked.empty) return res.status(400).json({ error: 'Cannot delete category with linked vehicles. Deactivate it instead.' });
    await db.collection('categories').doc(id).delete();
    await recordAuditLog({ req, action: 'DELETE_CATEGORY', entityType: 'VehicleCategory', entityId: id });
    res.json({ message: 'Category deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete category' });
  }
};

// ==================== BRANDS ====================
exports.getBrands = async (req, res) => {
  try {
    const [bSnap, vSnap, mSnap] = await Promise.all([
      db.collection('brands').get(),
      db.collection('vehicles').where('status', '==', 'PUBLISHED').get(),
      db.collection('models').get(),
    ]);

    const vCounts = {};
    for (const d of vSnap.docs) {
      const bId = d.data().brandId;
      if (bId) vCounts[bId] = (vCounts[bId] || 0) + 1;
    }
    const mCounts = {};
    for (const d of mSnap.docs) {
      const bId = d.data().brandId;
      if (bId) mCounts[bId] = (mCounts[bId] || 0) + 1;
    }

    let brands = serializeSnap(bSnap);
    if (req.query.all !== 'true') brands = brands.filter((b) => b.isActive !== false);
    if (req.query.popular === 'true') brands = brands.filter((b) => b.isPopular);
    brands.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || (a.name || '').localeCompare(b.name || ''));

    res.json(brands.map((b) => ({ ...b, _count: { models: mCounts[b.id] || 0, vehicles: vCounts[b.id] || 0 } })));
  } catch (error) {
    console.error('[Taxonomy] getBrands error:', error);
    res.status(500).json({ error: 'Failed to load brands' });
  }
};

exports.createBrand = async (req, res) => {
  try {
    const { name, slug, logo, isPopular, sortOrder, isActive } = req.body;
    if (!name || String(name).trim().length < 2) return res.status(400).json({ error: 'Brand name is required' });
    const cleanSlug = slugify(slug || name);
    const existing = await db.collection('brands').where('slug', '==', cleanSlug).limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'Brand already exists' });

    const now = new Date().toISOString();
    const id = newId();
    const brand = {
      id,
      name: String(name).trim(),
      slug: cleanSlug,
      logo: logo || null,
      isPopular: Boolean(isPopular),
      sortOrder: Number(sortOrder) || 0,
      isActive: isActive !== false,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection('brands').doc(id).set(brand);
    await recordAuditLog({ req, action: 'CREATE_BRAND', entityType: 'VehicleBrand', entityId: id, details: { name: brand.name } });
    res.status(201).json(brand);
  } catch {
    res.status(500).json({ error: 'Failed to create brand' });
  }
};

exports.updateBrand = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, logo, isPopular, sortOrder, isActive } = req.body;
    const updates = { updatedAt: new Date().toISOString() };
    if (name !== undefined) updates.name = String(name).trim();
    if (slug !== undefined) updates.slug = slugify(slug);
    if (logo !== undefined) updates.logo = logo;
    if (isPopular !== undefined) updates.isPopular = Boolean(isPopular);
    if (sortOrder !== undefined) updates.sortOrder = Number(sortOrder);
    if (isActive !== undefined) updates.isActive = Boolean(isActive);

    await db.collection('brands').doc(id).update(updates);
    await recordAuditLog({ req, action: 'UPDATE_BRAND', entityType: 'VehicleBrand', entityId: id });
    res.json({ id, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update brand' });
  }
};

exports.deleteBrand = async (req, res) => {
  try {
    const { id } = req.params;
    const linked = await db.collection('vehicles').where('brandId', '==', id).limit(1).get();
    if (!linked.empty) return res.status(400).json({ error: 'Cannot delete brand with linked vehicles. Deactivate it instead.' });
    await db.collection('brands').doc(id).delete();
    await recordAuditLog({ req, action: 'DELETE_BRAND', entityType: 'VehicleBrand', entityId: id });
    res.json({ message: 'Brand deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete brand' });
  }
};

// ==================== MODELS ====================
exports.getModels = async (req, res) => {
  try {
    const { brandId, brandSlug, categoryId, all } = req.query;
    const [mSnap, bSnap] = await Promise.all([db.collection('models').get(), db.collection('brands').get()]);

    const brandMap = new Map();
    let resolvedBrandId = brandId || null;
    for (const d of bSnap.docs) {
      const b = { id: d.id, name: d.data().name, slug: d.data().slug };
      brandMap.set(d.id, b);
      if (brandSlug && b.slug === brandSlug) resolvedBrandId = d.id;
    }

    let models = serializeSnap(mSnap);
    if (all !== 'true') models = models.filter((m) => m.isActive !== false);
    if (resolvedBrandId) models = models.filter((m) => m.brandId === resolvedBrandId);
    if (categoryId) models = models.filter((m) => m.categoryId === categoryId);
    models.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    res.json(models.map((m) => ({ ...m, brand: brandMap.get(m.brandId) || null })));
  } catch (error) {
    console.error('[Taxonomy] getModels error:', error);
    res.status(500).json({ error: 'Failed to load models' });
  }
};

exports.createModel = async (req, res) => {
  try {
    const { brandId, categoryId, name, slug, isActive } = req.body;
    if (!brandId || !name) return res.status(400).json({ error: 'Brand and model name are required' });
    const cleanSlug = slugify(slug || name);
    const existing = await db.collection('models').where('brandId', '==', brandId).where('slug', '==', cleanSlug).limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'Model already exists for this brand' });

    const now = new Date().toISOString();
    const id = newId();
    const model = {
      id,
      brandId,
      categoryId: categoryId || null,
      name: String(name).trim(),
      slug: cleanSlug,
      isActive: isActive !== false,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection('models').doc(id).set(model);
    await recordAuditLog({ req, action: 'CREATE_MODEL', entityType: 'VehicleModel', entityId: id, details: { name: model.name } });
    res.status(201).json(model);
  } catch {
    res.status(500).json({ error: 'Failed to create model' });
  }
};

exports.updateModel = async (req, res) => {
  try {
    const { id } = req.params;
    const { brandId, categoryId, name, slug, isActive } = req.body;
    const updates = { updatedAt: new Date().toISOString() };
    if (brandId !== undefined) updates.brandId = brandId;
    if (categoryId !== undefined) updates.categoryId = categoryId || null;
    if (name !== undefined) updates.name = String(name).trim();
    if (slug !== undefined) updates.slug = slugify(slug);
    if (isActive !== undefined) updates.isActive = Boolean(isActive);

    await db.collection('models').doc(id).update(updates);
    await recordAuditLog({ req, action: 'UPDATE_MODEL', entityType: 'VehicleModel', entityId: id });
    res.json({ id, ...updates });
  } catch {
    res.status(500).json({ error: 'Failed to update model' });
  }
};

exports.deleteModel = async (req, res) => {
  try {
    const { id } = req.params;
    await db.collection('models').doc(id).delete();
    await recordAuditLog({ req, action: 'DELETE_MODEL', entityType: 'VehicleModel', entityId: id });
    res.json({ message: 'Model deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete model' });
  }
};
