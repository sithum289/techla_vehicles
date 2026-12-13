const prisma = require('../db');

async function createNotification({ userId, title, message, type = 'INFO', link = null }) {
  try {
    if (!userId) return null;
    return await prisma.notification.create({
      data: { userId, title, message, type, link },
    });
  } catch (err) {
    console.error('[Notification] Failed to create:', err.message);
    return null;
  }
}

module.exports = { createNotification };
