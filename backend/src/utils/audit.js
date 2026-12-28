const { db } = require('../firebase');
const { newId } = require('./firestoreHelpers');

async function recordAuditLog({ req, action, entityType, entityId, details }) {
  try {
    const id = newId();
    const actorId = req?.user?.id || null;
    const actorEmail = req?.user?.email || null;
    const ipAddress =
      (req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim() ||
      req?.ip ||
      null;

    await db.collection('auditLogs').doc(id).set({
      id,
      actorId,
      actorEmail,
      action,
      entityType,
      entityId: entityId != null ? String(entityId) : null,
      details: details || null,
      ipAddress,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record:', err.message);
  }
}

module.exports = { recordAuditLog };
