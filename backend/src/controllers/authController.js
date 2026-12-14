const crypto = require('crypto');
const bcrypt = require('bcrypt');
const prisma = require('../db');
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

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone,
    whatsapp: u.whatsapp,
    avatar: u.avatar,
    role: u.role,
    isEmailVerified: u.isEmailVerified,
    createdAt: u.createdAt,
    profile: u.profile || null,
    dealer: u.dealer || null,
    adminRole: u.adminUser?.role?.name || null,
    permissions: u.adminUser?.role?.permissions || [],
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

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const verifyToken = crypto.randomBytes(24).toString('hex');
    const verifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const isDealerReg = accountType === 'DEALER' && businessName;

    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        password: hashedPassword,
        name: cleanName,
        phone: sanitizedPhone || null,
        whatsapp: sanitizedPhone || null,
        role: isDealerReg ? 'DEALER' : 'USER',
        emailVerifyToken: verifyToken,
        emailVerifyExpires: verifyExpires,
        profile: {
          create: {
            district: district || null,
            city: city || null,
            whatsapp: sanitizedPhone || null,
            nicNumber: sanitizedNic,
          },
        },
        ...(isDealerReg
          ? {
              dealer: {
                create: {
                  slug: `${String(businessName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`,
                  businessName: String(businessName).trim(),
                  contactNumber: sanitizedPhone || '0770000000',
                  whatsappNumber: sanitizedPhone || null,
                  email: cleanEmail,
                  businessAddress: String(businessAddress || city || district || 'Sri Lanka').trim(),
                  district: district || 'Colombo',
                  city: city || null,
                  status: 'PENDING',
                },
              },
            }
          : {}),
      },
      include: {
        profile: true,
        dealer: true,
      },
    });

    const siteUrl = process.env.FRONTEND_URL || 'https://techlavehicles.techla.lk';
    const verifyLink = `${siteUrl}/verify-email?token=${verifyToken}`;
    await sendEmail({
      to: cleanEmail,
      subject: 'Verify your Techla Vehicles account',
      html: `<h2>Welcome to Techla Vehicles, ${cleanName}!</h2><p>Please verify your email address by clicking the link below:</p><p><a href="${verifyLink}">${verifyLink}</a></p>`,
    });

    const token = signToken(user);
    res.status(201).json({
      message: 'Registration successful',
      token,
      user: sanitizeUser(user),
    });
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

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: {
        profile: true,
        dealer: true,
        adminUser: {
          include: {
            role: { include: { permissions: true } },
          },
        },
      },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (user.isBanned || !user.isActive) {
      return res.status(403).json({ error: user.banReason || 'Your account has been suspended' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signToken(user);
    res.json({
      message: 'Login successful',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error('[Auth] Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
};

exports.googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'Google credential token is required' });
    }

    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!verifyRes.ok) {
      return res.status(401).json({ error: 'Invalid Google sign-in token' });
    }
    const payload = await verifyRes.json();

    if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      return res.status(401).json({ error: 'Google client ID mismatch' });
    }

    const email = String(payload.email || '').trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: 'Google account has no email address' });
    }

    let user = await prisma.user.findUnique({
      where: { email },
      include: {
        profile: true,
        dealer: true,
        adminUser: { include: { role: { include: { permissions: true } } } },
      },
    });

    if (!user) {
      const randomPassword = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
      user = await prisma.user.create({
        data: {
          email,
          password: randomPassword,
          name: payload.name || email.split('@')[0],
          avatar: payload.picture || null,
          googleId: payload.sub || null,
          isEmailVerified: payload.email_verified === 'true' || payload.email_verified === true,
          role: 'USER',
          lastLoginAt: new Date(),
          profile: { create: {} },
        },
        include: {
          profile: true,
          dealer: true,
          adminUser: { include: { role: { include: { permissions: true } } } },
        },
      });
    } else {
      if (user.isBanned || !user.isActive) {
        return res.status(403).json({ error: user.banReason || 'Account is suspended' });
      }
      await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: user.googleId || payload.sub,
          avatar: user.avatar || payload.picture,
          isEmailVerified: true,
          lastLoginAt: new Date(),
        },
      });
    }

    const token = signToken(user);
    res.json({
      message: 'Google login successful',
      token,
      user: sanitizeUser(user),
    });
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
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        profile: true,
        dealer: true,
        adminUser: { include: { role: { include: { permissions: true } } } },
      },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const unreadNotifications = await prisma.notification.count({
      where: { userId: user.id, isRead: false },
    });

    res.json({ ...sanitizeUser(user), unreadNotifications });
  } catch (error) {
    console.error('[Auth] /me error:', error);
    res.status(500).json({ error: 'Failed to fetch user profile' });
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    const token = String(req.body.token || req.query.token || '').trim();
    if (!token) return res.status(400).json({ error: 'Verification token is required' });

    const user = await prisma.user.findFirst({
      where: {
        emailVerifyToken: token,
        emailVerifyExpires: { gt: new Date() },
      },
    });
    if (!user) return res.status(400).json({ error: 'Invalid or expired verification token' });

    await prisma.user.update({
      where: { id: user.id },
      data: {
        isEmailVerified: true,
        emailVerifyToken: null,
        emailVerifyExpires: null,
      },
    });

    res.json({ message: 'Email verified successfully' });
  } catch (error) {
    console.error('[Auth] Verify email error:', error);
    res.status(500).json({ error: 'Verification failed' });
  }
};

exports.resendVerification = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.isEmailVerified) return res.json({ message: 'Email is already verified' });

    const token = crypto.randomBytes(24).toString('hex');
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifyToken: token,
        emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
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
  } catch (error) {
    console.error('[Auth] Resend verification error:', error);
    res.status(500).json({ error: 'Failed to resend verification email' });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const cleanEmail = String(req.body.email || '').trim().toLowerCase();
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }

    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (user) {
      const resetToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetPasswordToken: tokenHash,
          resetPasswordExpires: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        },
      });

      const siteUrl = process.env.FRONTEND_URL || 'https://techlavehicles.techla.lk';
      const resetLink = `${siteUrl}/reset-password?token=${resetToken}`;
      await sendEmail({
        to: cleanEmail,
        subject: 'Reset your Techla Vehicles password',
        html: `<p>You requested a password reset. Click the link below (valid for 1 hour):</p><p><a href="${resetLink}">${resetLink}</a></p>`,
      });
    }

    res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
  } catch (error) {
    console.error('[Auth] Forgot password error:', error);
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
    const user = await prisma.user.findFirst({
      where: {
        resetPasswordToken: tokenHash,
        resetPasswordExpires: { gt: new Date() },
      },
    });

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired password reset link' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    });

    await recordAuditLog({
      req,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: user.id,
    });

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (error) {
    console.error('[Auth] Reset password error:', error);
    res.status(500).json({ error: 'Password reset failed' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !isValidPassword(newPassword)) {
      return res.status(400).json({ error: 'Current password and new password (min 6 chars) are required' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('[Auth] Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
};

exports.getGoogleConfig = (req, res) => {
  res.json({ clientId: process.env.GOOGLE_CLIENT_ID || '' });
};
