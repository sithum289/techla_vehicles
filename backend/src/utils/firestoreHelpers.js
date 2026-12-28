const crypto = require('crypto');
const { db } = require('../firebase');

function newId() {
  return crypto.randomUUID();
}

function toIso(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val instanceof Date) return val.toISOString();
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return val;
}

function serializeDoc(doc) {
  if (!doc || !doc.exists) return null;
  const data = doc.data() || {};
  const out = { id: doc.id };
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v.toDate === 'function') {
      out[k] = v.toDate().toISOString();
    } else {
      out[k] = v;
    }
  }
  return out;
}

function serializeSnap(snap) {
  return snap.docs.map(serializeDoc);
}

// Atomic auto-increment numeric ID for Vehicle documents (e.g. /vehicles/toyota-aqua-2018-colombo/123)
async function getNextSequence(counterName = 'vehicles') {
  const ref = db.collection('counters').doc(counterName);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists ? Number(snap.data().seq || 0) : 0;
    const next = current + 1;
    tx.set(ref, { seq: next }, { merge: true });
    return next;
  });
}

// Fetch all docs of a collection as a Map<id, doc>
async function getCollectionMap(collectionName) {
  const snap = await db.collection(collectionName).get();
  const map = new Map();
  for (const doc of snap.docs) {
    map.set(doc.id, serializeDoc(doc));
  }
  return map;
}

// Fetch a list of doc IDs efficiently
async function getDocsByIds(collectionName, ids = []) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (!unique.length) return new Map();
  const refs = unique.map((id) => db.collection(collectionName).doc(id));
  const snaps = await db.getAll(...refs);
  const map = new Map();
  for (const s of snaps) {
    if (s.exists) map.set(s.id, serializeDoc(s));
  }
  return map;
}

module.exports = {
  newId,
  toIso,
  serializeDoc,
  serializeSnap,
  getNextSequence,
  getCollectionMap,
  getDocsByIds,
};
