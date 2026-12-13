const prisma = require('../db');

async function recordAuditLog({ req, action, entityType, entityId, details }) {
  try {
    const actorId = req?.user?.id || null;
    const actorEmail = req?.user?.email || null;
    const ipAddress =
      (req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim() ||
      req?.ip ||
      null;

    await prisma.auditLog.create({
      data: {
        actorId,
        actorEmail,
        action,
        entityType,
        entityId: entityId != null ? String(entityId) : null,
        details: details || undefined,
        ipAddress,
      },
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record:', err.message);
  }
}

module.exports = { recordAuditLog };
