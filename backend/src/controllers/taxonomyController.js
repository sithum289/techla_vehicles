const prisma = require('../db');
const { slugify } = require('../utils/sriLanka');
const { recordAuditLog } = require('../utils/audit');

// ==================== CATEGORIES ====================
exports.getCategories = async (req, res) => {
  try {
    const includeInactive = req.query.all === 'true';
    const categories = await prisma.vehicleCategory.findMany({
      where: includeInactive ? {} : { isActive: true, parentId: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        subcategories: {
          where: includeInactive ? {} : { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: { vehicles: { where: { status: 'PUBLISHED' } } },
        },
      },
    });
    res.json(categories);
  } catch (error) {
    console.error('[Taxonomy] getCategories error:', error);
    res.status(500).json({ error: 'Failed to load categories' });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const { name, slug, icon, description, parentId, sortOrder, isActive } = req.body;
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Category name is required' });
    }
    const cleanSlug = slugify(slug || name);
    const cat = await prisma.vehicleCategory.create({
      data: {
        name: String(name).trim(),
        slug: cleanSlug,
        icon: icon || 'Car',
        description: description || null,
        parentId: parentId || null,
        sortOrder: Number(sortOrder) || 0,
        isActive: isActive !== false,
      },
    });
    await recordAuditLog({ req, action: 'CREATE_CATEGORY', entityType: 'VehicleCategory', entityId: cat.id, details: { name: cat.name } });
    res.status(201).json(cat);
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Category slug already exists' });
    res.status(500).json({ error: 'Failed to create category' });
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, icon, description, parentId, sortOrder, isActive } = req.body;
    const cat = await prisma.vehicleCategory.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(slug !== undefined ? { slug: slugify(slug) } : {}),
        ...(icon !== undefined ? { icon } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(parentId !== undefined ? { parentId: parentId || null } : {}),
        ...(sortOrder !== undefined ? { sortOrder: Number(sortOrder) } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
    });
    await recordAuditLog({ req, action: 'UPDATE_CATEGORY', entityType: 'VehicleCategory', entityId: cat.id });
    res.json(cat);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update category' });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const count = await prisma.vehicle.count({ where: { categoryId: id } });
    if (count > 0) {
      return res.status(400).json({ error: `Cannot delete category with ${count} linked vehicles. Deactivate it instead.` });
    }
    await prisma.vehicleCategory.delete({ where: { id } });
    await recordAuditLog({ req, action: 'DELETE_CATEGORY', entityType: 'VehicleCategory', entityId: id });
    res.json({ message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete category' });
  }
};

// ==================== BRANDS ====================
exports.getBrands = async (req, res) => {
  try {
    const where = {};
    if (req.query.all !== 'true') where.isActive = true;
    if (req.query.popular === 'true') where.isPopular = true;

    const brands = await prisma.vehicleBrand.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            models: true,
            vehicles: { where: { status: 'PUBLISHED' } },
          },
        },
      },
    });
    res.json(brands);
  } catch (error) {
    console.error('[Taxonomy] getBrands error:', error);
    res.status(500).json({ error: 'Failed to load brands' });
  }
};

exports.createBrand = async (req, res) => {
  try {
    const { name, slug, logo, isPopular, sortOrder, isActive } = req.body;
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Brand name is required' });
    }
    const brand = await prisma.vehicleBrand.create({
      data: {
        name: String(name).trim(),
        slug: slugify(slug || name),
        logo: logo || null,
        isPopular: Boolean(isPopular),
        sortOrder: Number(sortOrder) || 0,
        isActive: isActive !== false,
      },
    });
    await recordAuditLog({ req, action: 'CREATE_BRAND', entityType: 'VehicleBrand', entityId: brand.id, details: { name: brand.name } });
    res.status(201).json(brand);
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Brand already exists' });
    res.status(500).json({ error: 'Failed to create brand' });
  }
};

exports.updateBrand = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, logo, isPopular, sortOrder, isActive } = req.body;
    const brand = await prisma.vehicleBrand.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(slug !== undefined ? { slug: slugify(slug) } : {}),
        ...(logo !== undefined ? { logo } : {}),
        ...(isPopular !== undefined ? { isPopular: Boolean(isPopular) } : {}),
        ...(sortOrder !== undefined ? { sortOrder: Number(sortOrder) } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
    });
    await recordAuditLog({ req, action: 'UPDATE_BRAND', entityType: 'VehicleBrand', entityId: brand.id });
    res.json(brand);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update brand' });
  }
};

exports.deleteBrand = async (req, res) => {
  try {
    const { id } = req.params;
    const count = await prisma.vehicle.count({ where: { brandId: id } });
    if (count > 0) {
      return res.status(400).json({ error: `Cannot delete brand with ${count} linked vehicles. Deactivate it instead.` });
    }
    await prisma.vehicleBrand.delete({ where: { id } });
    await recordAuditLog({ req, action: 'DELETE_BRAND', entityType: 'VehicleBrand', entityId: id });
    res.json({ message: 'Brand deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete brand' });
  }
};

// ==================== MODELS ====================
exports.getModels = async (req, res) => {
  try {
    const { brandId, brandSlug, categoryId, all } = req.query;
    const where = {};
    if (all !== 'true') where.isActive = true;
    if (brandId) where.brandId = brandId;
    if (categoryId) where.categoryId = categoryId;
    if (brandSlug) where.brand = { slug: brandSlug };

    const models = await prisma.vehicleModel.findMany({
      where,
      orderBy: [{ name: 'asc' }],
      include: {
        brand: { select: { id: true, name: true, slug: true } },
        category: { select: { id: true, name: true, slug: true } },
      },
    });
    res.json(models);
  } catch (error) {
    console.error('[Taxonomy] getModels error:', error);
    res.status(500).json({ error: 'Failed to load models' });
  }
};

exports.createModel = async (req, res) => {
  try {
    const { brandId, categoryId, name, slug, isActive } = req.body;
    if (!brandId || !name) {
      return res.status(400).json({ error: 'Brand and model name are required' });
    }
    const model = await prisma.vehicleModel.create({
      data: {
        brandId,
        categoryId: categoryId || null,
        name: String(name).trim(),
        slug: slugify(slug || name),
        isActive: isActive !== false,
      },
      include: { brand: { select: { id: true, name: true } } },
    });
    await recordAuditLog({ req, action: 'CREATE_MODEL', entityType: 'VehicleModel', entityId: model.id, details: { name: model.name } });
    res.status(201).json(model);
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Model already exists for this brand' });
    res.status(500).json({ error: 'Failed to create model' });
  }
};

exports.updateModel = async (req, res) => {
  try {
    const { id } = req.params;
    const { brandId, categoryId, name, slug, isActive } = req.body;
    const model = await prisma.vehicleModel.update({
      where: { id },
      data: {
        ...(brandId !== undefined ? { brandId } : {}),
        ...(categoryId !== undefined ? { categoryId: categoryId || null } : {}),
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(slug !== undefined ? { slug: slugify(slug) } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
    });
    await recordAuditLog({ req, action: 'UPDATE_MODEL', entityType: 'VehicleModel', entityId: model.id });
    res.json(model);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update model' });
  }
};

exports.deleteModel = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.vehicleModel.delete({ where: { id } });
    await recordAuditLog({ req, action: 'DELETE_MODEL', entityType: 'VehicleModel', entityId: id });
    res.json({ message: 'Model deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete model' });
  }
};
