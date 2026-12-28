const { db } = require('../firebase');
const { newId } = require('./firestoreHelpers');

async function createNotification({ userId, title, message, type = 'INFO', link = null }) {
  try {
    if (!userId) return null;
    const id = newId();
    const record = {
      id,
      userId,
      title,
      message,
      type,
      link,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    await db.collection('notifications').doc(id).set(record);
    return record;
  } catch (err) {
    console.error('[Notification] Failed to create:', err.message);
    return null;
  }
}

module.exports = { createNotification };
