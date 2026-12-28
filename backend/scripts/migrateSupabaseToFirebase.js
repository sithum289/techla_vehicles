require('dotenv').config();
const { Pool } = require('pg');
const { db } = require('../src/firebase');

const TABLE_TO_COLLECTION = [
  { table: 'WebsiteSetting', collection: 'websiteSettings', idField: 'id' },
  { table: 'AdminRole', collection: 'adminRoles', idField: 'id' },
  { table: 'AdminPermission', collection: 'adminPermissions', idField: 'id' },
  { table: 'User', collection: 'users', idField: 'id' },
  { table: 'UserProfile', collection: 'userProfiles', idField: 'userId' },
  { table: 'AdminUser', collection: 'adminUsers', idField: 'id' },
  { table: 'Dealer', collection: 'dealers', idField: 'id' },
  { table: 'VehicleCategory', collection: 'categories', idField: 'id' },
  { table: 'VehicleBrand', collection: 'brands', idField: 'id' },
  { table: 'VehicleModel', collection: 'models', idField: 'id' },
  { table: 'AdvertisementPackage', collection: 'packages', idField: 'id' },
  { table: 'Vehicle', collection: 'vehicles', idField: 'id' },
  { table: 'VehicleImage', collection: 'vehicleImages', idField: 'id' },
  { table: 'VehicleSpecification', collection: 'vehicleSpecifications', idField: 'id' },
  { table: 'AdvertisementPayment', collection: 'payments', idField: 'id' },
  { table: 'Favourite', collection: 'favourites', idField: 'id' },
  { table: 'ReportedAdvertisement', collection: 'reports', idField: 'id' },
  { table: 'Notification', collection: 'notifications', idField: 'id' },
  { table: 'AuditLog', collection: 'auditLogs', idField: 'id' },
];

function cleanRow(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date) out[k] = v.toISOString();
    else out[k] = v;
  }
  return out;
}

async function migrate() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL not found in backend/.env for Supabase source read');
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  console.log('Starting Supabase -> Firebase Firestore migration...');

  let maxVehicleId = 0;

  try {
    for (const { table, collection, idField } of TABLE_TO_COLLECTION) {
      const res = await pool.query(`SELECT * FROM "${table}"`);
      const rows = res.rows;
      if (rows.length === 0) {
        console.log(`  [0] ${table} -> ${collection}`);
        continue;
      }

      // Firestore batch limit is 500 writes
      for (let i = 0; i < rows.length; i += 400) {
        const batch = db.batch();
        const slice = rows.slice(i, i + 400);
        for (const row of slice) {
          const data = cleanRow(row);
          const docId = String(data[idField]);
          if (table === 'Vehicle') {
            const numId = Number(data.id);
            data.id = numId;
            if (numId > maxVehicleId) maxVehicleId = numId;
          }
          if (table === 'VehicleImage' || table === 'VehicleSpecification' || table === 'AdvertisementPayment' || table === 'Favourite') {
            if (data.vehicleId != null) data.vehicleId = Number(data.vehicleId);
          }
          batch.set(db.collection(collection).doc(docId), data, { merge: true });
        }
        await batch.commit();
      }
      console.log(`  [${rows.length}] ${table} -> ${collection} migrated!`);
    }

    // Initialize vehicle numeric counter
    await db.collection('counters').doc('vehicles').set({ seq: maxVehicleId }, { merge: true });
    console.log(`Initialized counters/vehicles = ${maxVehicleId}`);
    console.log('Migration from Supabase to Firebase Firestore COMPLETED!');
  } finally {
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
