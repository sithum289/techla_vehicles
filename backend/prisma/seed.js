require('dotenv').config();
const bcrypt = require('bcrypt');
const prisma = require('../src/db');

const CATEGORIES = [
  { name: 'Cars', slug: 'cars', icon: 'Car', description: 'Sedans, hatchbacks, coupes, hybrids and EVs', sortOrder: 1 },
  { name: 'Motorbikes', slug: 'motorbikes', icon: 'Bike', description: 'Scooters, commuters, sports & cruiser bikes', sortOrder: 2 },
  { name: 'Three Wheelers', slug: 'three-wheelers', icon: 'Navigation', description: 'Bajaj, TVS, Piaggio tuk-tuks & electric three wheelers', sortOrder: 3 },
  { name: 'Vans', slug: 'vans', icon: 'BusFront', description: 'Passenger, cargo & dual-purpose vans', sortOrder: 4 },
  { name: 'SUVs', slug: 'suvs', icon: 'Truck', description: 'Compact, mid-size & luxury SUVs', sortOrder: 5 },
  { name: 'Jeeps', slug: 'jeeps', icon: 'Compass', description: '4x4 off-road jeeps & adventure vehicles', sortOrder: 6 },
  { name: 'Lorries', slug: 'lorries', icon: 'Package', description: 'Light, medium & heavy commercial lorries', sortOrder: 7 },
  { name: 'Buses', slug: 'buses', icon: 'Bus', description: 'Passenger coaches, minibuses & school buses', sortOrder: 8 },
  { name: 'Pickups', slug: 'pickups', icon: 'Wrench', description: 'Single cab & utility pickup trucks', sortOrder: 9 },
  { name: 'Double Cabs', slug: 'double-cabs', icon: 'Shield', description: '4x4 & 4x2 crew cab pickup trucks', sortOrder: 10 },
  { name: 'Heavy Vehicles', slug: 'heavy-vehicles', icon: 'Cog', description: 'Excavators, tractors, cranes & tippers', sortOrder: 11 },
  { name: 'Other Vehicles', slug: 'other-vehicles', icon: 'Grid', description: 'Bicycles, boats, trailers & specialty vehicles', sortOrder: 12 },
];

const BRANDS_WITH_MODELS = [
  {
    name: 'Toyota', slug: 'toyota', isPopular: true, sortOrder: 1,
    models: ['Aqua', 'Axio', 'Prius', 'Corolla', 'Vitz', 'Premio', 'Allion', 'CHR', 'Raize', 'Yaris', 'Hilux', 'KDH', 'Land Cruiser', 'Prado', 'Passo', 'Roomy', 'Rush'],
  },
  {
    name: 'Honda', slug: 'honda', isPopular: true, sortOrder: 2,
    models: ['Vezel', 'Fit', 'Civic', 'Grace', 'Insight', 'CR-V', 'N-Box', 'Dio', 'CB Hornet', 'PCX', 'CBR', 'Activa'],
  },
  {
    name: 'Suzuki', slug: 'suzuki', isPopular: true, sortOrder: 3,
    models: ['Wagon R', 'Alto', 'Swift', 'Spacia', 'Hustler', 'Every', 'Baleno', 'Jimny', 'Vitara', 'Gixxer', 'GN125'],
  },
  {
    name: 'Nissan', slug: 'nissan', isPopular: true, sortOrder: 4,
    models: ['Leaf', 'X-Trail', 'Dayz', 'Sunny', 'FB15', 'Note', 'Navara', 'Caravan', 'Clipper', 'Juke'],
  },
  {
    name: 'Mitsubishi', slug: 'mitsubishi', isPopular: true, sortOrder: 5,
    models: ['Montero', 'Montero Sport', 'Outlander', 'Lancer', 'L200', 'Mirage', 'Eclipse Cross', 'Canter'],
  },
  {
    name: 'Bajaj', slug: 'bajaj', isPopular: true, sortOrder: 6,
    models: ['RE 4 Stroke', 'RE 2 Stroke', 'Pulsar 150', 'Pulsar NS200', 'Discover 125', 'CT 100', 'Platina', 'Dominar 400'],
  },
  {
    name: 'Yamaha', slug: 'yamaha', isPopular: true, sortOrder: 7,
    models: ['FZ-S', 'MT-15', 'R15', 'Ray ZR', 'Fascino', 'NMAX', 'TW200'],
  },
  {
    name: 'TVS', slug: 'tvs', isPopular: true, sortOrder: 8,
    models: ['NTORQ 125', 'Apache RTR', 'King Three Wheeler', 'Metro Plus', 'Jupiter', 'Raider'],
  },
  {
    name: 'KIA', slug: 'kia', isPopular: true, sortOrder: 9,
    models: ['Sorento', 'Sportage', 'Stonic', 'Picanto', 'Sonet', 'Rio', 'Carnival'],
  },
  {
    name: 'Hyundai', slug: 'hyundai', isPopular: true, sortOrder: 10,
    models: ['Tucson', 'Santa Fe', 'Grand i10', 'Elantra', 'Kona', 'Venue', 'Eon'],
  },
  {
    name: 'BMW', slug: 'bmw', isPopular: true, sortOrder: 11,
    models: ['318i', '320d', '520d', 'X1', 'X3', 'X5', 'i3', 'i4', '740Le'],
  },
  {
    name: 'Mercedes-Benz', slug: 'mercedes-benz', isPopular: true, sortOrder: 12,
    models: ['C200', 'C180', 'E200', 'CLA 180', 'GLA 200', 'GLC 300', 'S400'],
  },
  {
    name: 'Mazda', slug: 'mazda', isPopular: false, sortOrder: 13,
    models: ['Axela', 'Demio', 'CX-3', 'CX-5', 'BT-50', 'Bongo'],
  },
  {
    name: 'Micro', slug: 'micro', isPopular: false, sortOrder: 14,
    models: ['Panda', 'Panda Cross', 'MX7', 'Rexton', 'Kyron', 'Tivoli'],
  },
  {
    name: 'Perodua', slug: 'perodua', isPopular: false, sortOrder: 15,
    models: ['Axia', 'Bezza', 'Viva Elite', 'Myvi', 'Ativa'],
  },
  {
    name: 'Audi', slug: 'audi', isPopular: false, sortOrder: 16,
    models: ['A3', 'A4', 'A5', 'Q2', 'Q3', 'Q5', 'e-tron'],
  },
  {
    name: 'Land Rover', slug: 'land-rover', isPopular: false, sortOrder: 17,
    models: ['Defender', 'Range Rover Evoque', 'Range Rover Sport', 'Discovery Sport'],
  },
  {
    name: 'Isuzu', slug: 'isuzu', isPopular: false, sortOrder: 18,
    models: ['D-Max', 'ELF', 'NKR', 'NPR', 'Journey'],
  },
  {
    name: 'Tata', slug: 'tata', isPopular: false, sortOrder: 19,
    models: ['Dimo Batta', 'Nano', 'Xenon', 'LPT 1109', 'Ultra'],
  },
  {
    name: 'Mahindra', slug: 'mahindra', isPopular: false, sortOrder: 20,
    models: ['Bolero', 'Scorpio', 'KUV100', 'Maxximo'],
  },
  {
    name: 'BYD', slug: 'byd', isPopular: true, sortOrder: 21,
    models: ['Atto 3', 'Dolphin', 'Seal', 'Sealion 6', 'Shark'],
  },
  {
    name: 'MG', slug: 'mg', isPopular: false, sortOrder: 22,
    models: ['ZS EV', 'HS', 'MG4', 'Astor'],
  },
];

const PACKAGES = [
  {
    name: 'Free Advertisement',
    slug: 'free',
    description: 'Standard listing at Rs. 0. Great for individual sellers.',
    priceLkr: 0,
    durationDays: 30,
    maxImages: 5,
    isFeatured: false,
    isHomepage: false,
    isTopListing: false,
    bumpUpsCount: 0,
    badgeColor: '#64748b',
    sortOrder: 1,
  },
  {
    name: 'Standard Advertisement',
    slug: 'standard',
    description: 'Extended 45-day visibility with up to 8 photos and 1 bump-up.',
    priceLkr: 1500,
    durationDays: 45,
    maxImages: 8,
    isFeatured: false,
    isHomepage: false,
    isTopListing: false,
    bumpUpsCount: 1,
    badgeColor: '#0284c7',
    sortOrder: 2,
  },
  {
    name: 'Featured Advertisement',
    slug: 'featured',
    description: 'Highlighted Featured badge, priority search ranking, 12 photos & 2 bump-ups.',
    priceLkr: 3500,
    durationDays: 60,
    maxImages: 12,
    isFeatured: true,
    isHomepage: false,
    isTopListing: false,
    bumpUpsCount: 2,
    badgeColor: '#0072ff',
    sortOrder: 3,
  },
  {
    name: 'Premium Advertisement',
    slug: 'premium',
    description: 'Featured + Homepage showcase, 15 photos & 4 bump-ups for fast sales.',
    priceLkr: 6500,
    durationDays: 60,
    maxImages: 15,
    isFeatured: true,
    isHomepage: true,
    isTopListing: false,
    bumpUpsCount: 4,
    badgeColor: '#7c3aed',
    sortOrder: 4,
  },
  {
    name: 'Top Advertisement',
    slug: 'top',
    description: 'Maximum exposure: Top of category & search, Homepage spotlight, 20 photos & 6 bump-ups.',
    priceLkr: 9500,
    durationDays: 90,
    maxImages: 20,
    isFeatured: true,
    isHomepage: true,
    isTopListing: true,
    bumpUpsCount: 6,
    badgeColor: '#d97706',
    sortOrder: 5,
  },
];

const ADMIN_MODULES = [
  'users',
  'dealers',
  'vehicles',
  'approvals',
  'categories',
  'brands',
  'models',
  'packages',
  'payments',
  'reports',
  'complaints',
  'settings',
  'admin_users',
  'roles',
  'audit_logs',
];

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function main() {
  console.log('Seeding Techla Vehicles database...');

  // 1. Website Settings
  await prisma.websiteSetting.upsert({
    where: { id: 'global_settings' },
    update: {},
    create: { id: 'global_settings' },
  });

  // 2. Categories
  for (const cat of CATEGORIES) {
    await prisma.vehicleCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, icon: cat.icon, description: cat.description, sortOrder: cat.sortOrder },
      create: cat,
    });
  }
  console.log(`Seeded ${CATEGORIES.length} vehicle categories.`);

  // 3. Brands & Models
  let modelCount = 0;
  for (const b of BRANDS_WITH_MODELS) {
    const brand = await prisma.vehicleBrand.upsert({
      where: { slug: b.slug },
      update: { name: b.name, isPopular: b.isPopular, sortOrder: b.sortOrder },
      create: { name: b.name, slug: b.slug, isPopular: b.isPopular, sortOrder: b.sortOrder },
    });

    for (const modelName of b.models) {
      const mSlug = slugify(modelName);
      await prisma.vehicleModel.upsert({
        where: { brandId_slug: { brandId: brand.id, slug: mSlug } },
        update: { name: modelName },
        create: { brandId: brand.id, name: modelName, slug: mSlug },
      });
      modelCount++;
    }
  }
  console.log(`Seeded ${BRANDS_WITH_MODELS.length} brands and ${modelCount} models.`);

  // 4. Advertisement Packages
  for (const pkg of PACKAGES) {
    await prisma.advertisementPackage.upsert({
      where: { slug: pkg.slug },
      update: {},
      create: pkg,
    });
  }
  console.log(`Seeded ${PACKAGES.length} advertisement packages.`);

  // 5. Admin Roles & Permissions
  const rolesData = [
    { name: 'SUPER_ADMIN', displayName: 'Super Admin', description: 'Full unrestricted control over all platform modules and admins.' },
    { name: 'ADMIN', displayName: 'Admin', description: 'Manages listings, dealers, users, packages, payments, and content.' },
    { name: 'MODERATOR', displayName: 'Moderator', description: 'Approves or rejects vehicle ads and handles user reports & complaints.' },
  ];

  const roleMap = {};
  for (const r of rolesData) {
    const role = await prisma.adminRole.upsert({
      where: { name: r.name },
      update: { displayName: r.displayName, description: r.description },
      create: r,
    });
    roleMap[r.name] = role;

    for (const mod of ADMIN_MODULES) {
      const isSuper = r.name === 'SUPER_ADMIN';
      const isAdmin = r.name === 'ADMIN';
      const isModModule = ['vehicles', 'approvals', 'reports', 'complaints', 'dealers'].includes(mod);
      const isRestrictedForAdmin = ['admin_users', 'roles'].includes(mod);

      await prisma.adminPermission.upsert({
        where: { roleId_module: { roleId: role.id, module: mod } },
        update: {},
        create: {
          roleId: role.id,
          module: mod,
          canView: isSuper || isAdmin || isModModule,
          canCreate: isSuper || (isAdmin && !isRestrictedForAdmin),
          canEdit: isSuper || (isAdmin && !isRestrictedForAdmin) || isModModule,
          canDelete: isSuper || (isAdmin && !isRestrictedForAdmin && mod !== 'audit_logs'),
        },
      });
    }
  }
  console.log('Seeded Admin Roles & Permissions.');

  // 6. Default Super Admin account (if not exists)
  const adminEmail = 'admin@techla.lk';
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  let adminUserRecord;
  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash('TechlaAdmin@2026', 10);
    adminUserRecord = await prisma.user.create({
      data: {
        email: adminEmail,
        password: hashedPassword,
        name: 'Techla Super Admin',
        phone: '+94756404100',
        role: 'SUPER_ADMIN',
        isEmailVerified: true,
        isActive: true,
      },
    });
    console.log('Created default Super Admin: admin@techla.lk (change password after first login).');
  } else {
    adminUserRecord = existingAdmin;
  }

  await prisma.adminUser.upsert({
    where: { userId: adminUserRecord.id },
    update: {},
    create: {
      userId: adminUserRecord.id,
      roleId: roleMap.SUPER_ADMIN.id,
      department: 'Platform Administration',
      isActive: true,
    },
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
