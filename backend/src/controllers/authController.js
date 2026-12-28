const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { db } = require('../firebase');
const { newId, serializeDoc, serializeSnap } = require('../utils/firestoreHelpers');
const { signToken } = require('../middleware/auth');
const { sendEmail } = require('../utils/mailer');
const { recordAuditLog } = require('../utils/audit');
const {
  isValidEmail,
  isValidSriLankanPhone,
  isValidSriLankanNIC,
  isValidName,
  isValidPassword,
  cleanPhone,
  cleanNic,
} = require('../utils/validators');

async function hydrateFullUser(user) {
  if (!user) return null;
  const [profileDoc, dealerSnap, adminUserSnap] = await Promise.all([
    db.collection('userProfiles').doc(user.id).get(),
    db.collection('dealers').where('userId', '==', user.id).limit(1).get(),
    db.collection('adminUsers').where('userId', '==', user.id).limit(1).get(),
  ]);

  const profile = profileDoc.exists ? serializeDoc(profileDoc) : null;
  const dealer = dealerSnap.empty ? null : serializeDoc(dealerSnap.docs[0]);
  let adminRole = null;
  let permissions = [];

  if (!adminUserSnap.empty) {
    const au = serializeDoc(adminUserSnap.docs[0]);
    const [roleDoc, permsSnap] = await Promise.all([
      db.collection('adminRoles').doc(au.roleId).get(),
      db.collection('adminPermissions').where('roleId', '==', au.roleId).get(),
    ]);
    if (roleDoc.exists) adminRole = roleDoc.data().name;
    permissions = serializeSnap(permsSnap);
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone || null,
    whatsapp: user.whatsapp || null,
    avatar: user.avatar || null,
    role: user.role,
    isEmailVerified: Boolean(user.isEmailVerified),
    createdAt: user.createdAt,
    profile,
    dealer,
    adminRole,
    permissions,
  };
}

exports.register = async (req, res) => {
  try {
    const { email, password, name, phone, nicNumber, district, city, accountType, businessName, businessAddress } = req.body;
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const sanitizedPhone = phone ? cleanPhone(phone) : '';
    const sanitizedNic = nicNumber ? cleanNic(nicNumber) : '';

    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }
    if (!cleanName || !isValidName(cleanName)) {
      return res.status(400).json({ error: 'Please provide a valid full name (at least 2 characters)' });
    }
    if (sanitizedPhone && !isValidSriLankanPhone(sanitizedPhone)) {
      return res.status(400).json({ error: 'Please enter a valid Sri Lankan phone number (e.g. 0771234567)' });
    }
    if (!sanitizedNic || !isValidSriLankanNIC(sanitizedNic)) {
      return res.status(400).json({ error: 'Please enter a valid Sri Lankan NIC number (e.g. 951234567V or 199512345678)' });
    }

    const existingSnap = await db.collection('users').where('email', '==', cleanEmail).limit(1).get();
    if (!existingSnap.empty) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const now = new Date().toISOString();
    const userId = newId();
    const hashedPassword = await bcrypt.hash(password, 10);
    const verifyToken = crypto.randomBytes(24).toString('hex');
    const verifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const isDealerReg = accountType === 'DEALER' && businessName;

    const userRecord = {
      id: userId,
      email: cleanEmail,
      password: hashedPassword,
      name: cleanName,
      phone: sanitizedPhone || null,
      whatsapp: sanitizedPhone || null,
      avatar: null,
      googleId: null,
      role: isDealerReg ? 'DEALER' : 'USER',
      isEmailVerified: false,
      emailVerifyToken: verifyToken,
      emailVerifyExpires: verifyExpires,
      resetPasswordToken: null,
      resetPasswordExpires: null,
      isActive: true,
      isBanned: false,
      banReason: null,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    };

    const profileRecord = {
      id: userId,
      userId,
      district: district || null,
      city: city || null,
      address: null,
      whatsapp: sanitizedPhone || null,
      bio: null,
      nicNumber: sanitizedNic,
      preferredLang: 'en',
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(db.collection('users').doc(userId), userRecord);
    batch.set(db.collection('userProfiles').doc(userId), profileRecord);

    if (isDealerReg) {
      const dealerId = newId();
      batch.set(db.collection('dealers').doc(dealerId), {
        id: dealerId,
        userId,
        slug: `${String(businessName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`,
        businessName: String(businessName).trim(),
        logo: null,
        banner: null,
        description: null,
        contactNumber: sanitizedPhone || '0770000000',
        whatsappNumber: sanitizedPhone || null,
        email: cleanEmail,
        website: null,
        businessAddress: String(businessAddress || city || district || 'Sri Lanka').trim(),
        district: district || 'Colombo',
        city: city || null,
        isVerified: false,
        verifiedAt: null,
        status: 'PENDING',
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();

    const siteUrl = process.env.FRONTEND_URL || 'https://techlavehicles.techla.lk';
    const verifyLink = `${siteUrl}/verify-email?token=${verifyToken}`;
    await sendEmail({
      to: cleanEmail,
      subject: 'Verify your Techla Vehicles account',
      html: `<h2>Welcome to Techla Vehicles, ${cleanName}!</h2><p>Please verify your email address:</p><p><a href="${verifyLink}">${verifyLink}</a></p>`,
    });

    const token = signToken(userRecord);
    const hydrated = await hydrateFullUser(userRecord);
    res.status(201).json({ message: 'Registration successful', token, user: hydrated });
  } catch (error) {
    console.error('[Auth] Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const snap = await db.collection('users').where('email', '==', cleanEmail).limit(1).get();
    if (snap.empty) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = serializeDoc(snap.docs[0]);
    if (user.isBanned || user.isActive === false) {
      return res.status(403).json({ error: user.banReason || 'Your account has been suspended' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    await db.collection('users').doc(user.id).update({ lastLoginAt: new Date().toISOString() });

    const token = signToken(user);
    const hydrated = await hydrateFullUser(user);
    res.json({ message: 'Login successful', token, user: hydrated });
  } catch (error) {
    console.error('[Auth] Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
};

exports.googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ error: 'Google credential token is required' });

    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!verifyRes.ok) return res.status(401).json({ error: 'Invalid Google sign-in token' });
    const payload = await verifyRes.json();

    if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      return res.status(401).json({ error: 'Google client ID mismatch' });
    }

    const email = String(payload.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'Google account has no email address' });

    const now = new Date().toISOString();
    const snap = await db.collection('users').where('email', '==', email).limit(1).get();
    let user;

    if (snap.empty) {
      const userId = newId();
      const randomPassword = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
      user = {
        id: userId,
        email,
        password: randomPassword,
        name: payload.name || email.split('@')[0],
        phone: null,
        whatsapp: null,
        avatar: payload.picture || null,
        googleId: payload.sub || null,
        role: 'USER',
        isEmailVerified: payload.email_verified === 'true' || payload.email_verified === true,
        isActive: true,
        isBanned: false,
        lastLoginAt: now,
        createdAt: now,
        updatedAt: now,
      };
      const batch = db.batch();
      batch.set(db.collection('users').doc(userId), user);
      batch.set(db.collection('userProfiles').doc(userId), { id: userId, userId, preferredLang: 'en', createdAt: now, updatedAt: now });
      await batch.commit();
    } else {
      user = serializeDoc(snap.docs[0]);
      if (user.isBanned || user.isActive === false) {
        return res.status(403).json({ error: user.banReason || 'Account is suspended' });
      }
      await db.collection('users').doc(user.id).update({
        googleId: user.googleId || payload.sub || null,
        avatar: user.avatar || payload.picture || null,
        isEmailVerified: true,
        lastLoginAt: now,
      });
    }

    const token = signToken(user);
    const hydrated = await hydrateFullUser(user);
    res.json({ message: 'Google login successful', token, user: hydrated });
  } catch (error) {
    console.error('[Auth] Google login error:', error);
    res.status(500).json({ error: 'Google authentication failed' });
  }
};

exports.logout = async (req, res) => {
  res.json({ message: 'Logged out successfully' });
};

exports.me = async (req, res) => {
  try {
    const doc = await db.collection('users').doc(req.user.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'User not found' });
    const user = serializeDoc(doc);

    const [hydrated, notifSnap] = await Promise.all([
      hydrateFullUser(user),
      db.collection('notifications').where('userId', '==', user.id).where('isRead', '==', false).get(),
    ]);

    res.json({ ...hydrated, unreadNotifications: notifSnap.size });
  } catch (error) {
    console.error('[Auth] /me error:', error);
    res.status(500).json({ error: 'Failed to fetch user profile' });
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    const token = String(req.body.token || req.query.token || '').trim();
    if (!token) return res.status(400).json({ error: 'Verification token is required' });

    const snap = await db.collection('users').where('emailVerifyToken', '==', token).limit(1).get();
    if (snap.empty) return res.status(400).json({ error: 'Invalid or expired verification token' });

    const user = serializeDoc(snap.docs[0]);
    if (user.emailVerifyExpires && new Date(user.emailVerifyExpires) < new Date()) {
      return res.status(400).json({ error: 'Verification link has expired' });
    }

    await db.collection('users').doc(user.id).update({
      isEmailVerified: true,
      emailVerifyToken: null,
      emailVerifyExpires: null,
    });
    res.json({ message: 'Email verified successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Verification failed' });
  }
};

exports.resendVerification = async (req, res) => {
  try {
    const doc = await db.collection('users').doc(req.user.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'User not found' });
    const user = serializeDoc(doc);
    if (user.isEmailVerified) return res.json({ message: 'Email is already verified' });

    const token = crypto.randomBytes(24).toString('hex');
    await db.collection('users').doc(user.id).update({
      emailVerifyToken: token,
      emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });

    const siteUrl = process.env.FRONTEND_URL || 'https://techlavehicles.techla.lk';
    const verifyLink = `${siteUrl}/verify-email?token=${token}`;
    const result = await sendEmail({
      to: user.email,
      subject: 'Verify your Techla Vehicles email',
      html: `<p>Click to verify your email: <a href="${verifyLink}">${verifyLink}</a></p>`,
    });

    res.json({
      message: result.sent
        ? 'Verification email sent'
        : 'Verification link generated (configure SMTP in Admin Settings to send emails automatically)',
    });
  } catch {
    res.status(500).json({ error: 'Failed to resend verification email' });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const cleanEmail = String(req.body.email || '').trim().toLowerCase();
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }

    const snap = await db.collection('users').where('email', '==', cleanEmail).limit(1).get();
    if (!snap.empty) {
      const user = serializeDoc(snap.docs[0]);
      const resetToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

      await db.collection('users').doc(user.id).update({
        resetPasswordToken: tokenHash,
        resetPasswordExpires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });

      const siteUrl = process.env.FRONTEND_URL || 'https://techlavehicles.techla.lk';
      const resetLink = `${siteUrl}/reset-password?token=${resetToken}`;
      await sendEmail({
        to: cleanEmail,
        subject: 'Reset your Techla Vehicles password',
        html: `<p>Click to reset your password (valid for 1 hour):</p><p><a href="${resetLink}">${resetLink}</a></p>`,
      });
    }

    res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
  } catch {
    res.status(500).json({ error: 'Could not process password reset request' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !isValidPassword(newPassword)) {
      return res.status(400).json({ error: 'Valid token and a password of at least 6 characters are required' });
    }

    const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
    const snap = await db.collection('users').where('resetPasswordToken', '==', tokenHash).limit(1).get();
    if (snap.empty) return res.status(400).json({ error: 'Invalid or expired password reset link' });

    const user = serializeDoc(snap.docs[0]);
    if (user.resetPasswordExpires && new Date(user.resetPasswordExpires) < new Date()) {
      return res.status(400).json({ error: 'Password reset link has expired' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.collection('users').doc(user.id).update({
      password: hashedPassword,
      resetPasswordToken: null,
      resetPasswordExpires: null,
      updatedAt: new Date().toISOString(),
    });

    await recordAuditLog({ req, action: 'PASSWORD_RESET', entityType: 'User', entityId: user.id });
    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch {
    res.status(500).json({ error: 'Password reset failed' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !isValidPassword(newPassword)) {
      return res.status(400).json({ error: 'Current password and new password (min 6 chars) are required' });
    }

    const doc = await db.collection('users').doc(req.user.id).get();
    const user = serializeDoc(doc);
    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) return res.status(401).json({ error: 'Current password is incorrect' });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.collection('users').doc(user.id).update({
      password: hashedPassword,
      updatedAt: new Date().toISOString(),
    });
    res.json({ message: 'Password updated successfully' });
  } catch {
    res.status(500).json({ error: 'Failed to change password' });
  }
};

exports.getGoogleConfig = (req, res) => {
  res.json({ clientId: process.env.GOOGLE_CLIENT_ID || '' });
};
