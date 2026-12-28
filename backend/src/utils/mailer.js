const nodemailer = require('nodemailer');
const { db } = require('../firebase');

async function getSmtpConfig() {
  let dbSettings = null;
  try {
    const doc = await db.collection('websiteSettings').doc('global_settings').get();
    if (doc.exists) dbSettings = doc.data();
  } catch {
    // Ignore if DB not initialized
  }

  const host = process.env.SMTP_HOST || dbSettings?.smtpHost || '';
  const port = Number(process.env.SMTP_PORT || dbSettings?.smtpPort || 465);
  const user = process.env.SMTP_USER || dbSettings?.smtpUser || '';
  const pass = process.env.SMTP_PASS || dbSettings?.smtpPass || '';
  const from = process.env.SMTP_FROM || dbSettings?.smtpFrom || 'Techla Vehicles <vehicles@techla.lk>';

  if (!host || !user || !pass) return null;
  return { host, port, secure: port === 465, auth: { user, pass }, from };
}

async function sendEmail({ to, subject, html, text }) {
  const cfg = await getSmtpConfig();
  if (!cfg) {
    console.log(`[Mailer] SMTP not configured. Would send to ${to} | Subject: ${subject}`);
    return { sent: false, skipped: true };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.auth,
    });
    await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]+>/g, ''),
    });
    return { sent: true };
  } catch (err) {
    console.error('[Mailer] Email send failed:', err.message);
    return { sent: false, error: err.message };
  }
}

module.exports = { sendEmail };
