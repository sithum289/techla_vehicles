const jwt = require('jsonwebtoken');
const { db } = require('../firebase');
const { serializeDoc, serializeSnap } = require('../utils/firestoreHelpers');

const JWT_SECRET = process.env.JWT_SECRET_KEY || 'techla_vehicles_fallback_dev_secret';
const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'];

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name || '',
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

async function hydrateAuthUser(userId) {
  const userDoc = await db.collection('users').doc(String(userId)).get();
  if (!userDoc.exists) return null;
  const user = serializeDoc(userDoc);

  const [dealerSnap, adminUserSnap] = await Promise.all([
    db.collection('dealers').where('userId', '==', user.id).limit(1).get(),
    db.collection('adminUsers').where('userId', '==', user.id).limit(1).get(),
  ]);

  const dealer = dealerSnap.empty ? null : serializeDoc(dealerSnap.docs[0]);
  let adminUser = null;

  if (!adminUserSnap.empty) {
    const au = serializeDoc(adminUserSnap.docs[0]);
    const [roleDoc, permsSnap] = await Promise.all([
      db.collection('adminRoles').doc(au.roleId).get(),
      db.collection('adminPermissions').where('roleId', '==', au.roleId).get(),
    ]);
    const role = roleDoc.exists ? serializeDoc(roleDoc) : null;
    adminUser = {
      ...au,
      role: role ? { ...role, permissions: serializeSnap(permsSnap) } : null,
    };
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive !== false,
    isBanned: Boolean(user.isBanned),
    isEmailVerified: Boolean(user.isEmailVerified),
    dealer: dealer
      ? { id: dealer.id, status: dealer.status, isVerified: Boolean(dealer.isVerified), businessName: dealer.businessName, slug: dealer.slug }
      : null,
    adminUser,
  };
}

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const dbUser = await hydrateAuthUser(decoded.id);

    if (!dbUser) {
      return res.status(401).json({ error: 'Account not found' });
    }
    if (dbUser.isBanned || !dbUser.isActive) {
      return res.status(403).json({ error: 'Account is suspended or inactive' });
    }

    req.user = dbUser;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const userDoc = await db.collection('users').doc(String(decoded.id)).get();
      if (userDoc.exists) {
        const u = serializeDoc(userDoc);
        if (u.isActive !== false && !u.isBanned) {
          req.user = { id: u.id, email: u.email, name: u.name, role: u.role };
        }
      }
    } catch {
      // Ignore invalid token for guest requests
    }
  }
  next();
};

const requireAdminPanel = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user && ADMIN_ROLES.includes(req.user.role)) {
      if (req.user.adminUser && req.user.adminUser.isActive === false) {
        return res.status(403).json({ error: 'Admin account is deactivated' });
      }
      return next();
    }
    return res.status(403).json({ error: 'Access denied: Administrator privileges required' });
  });
};

const requirePermission = (moduleName, action = 'canView') => (req, res, next) => {
  requireAdminPanel(req, res, () => {
    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    const perms = req.user.adminUser?.role?.permissions || [];
    const modPerm = perms.find((p) => p.module === moduleName);
    if (modPerm && modPerm[action]) {
      return next();
    }

    if (req.user.role === 'ADMIN' && !['admin_users', 'roles'].includes(moduleName)) {
      return next();
    }
    if (
      req.user.role === 'MODERATOR' &&
      ['vehicles', 'approvals', 'reports', 'complaints', 'dealers'].includes(moduleName) &&
      action !== 'canDelete'
    ) {
      return next();
    }

    return res.status(403).json({
      error: `Access denied: missing ${action} permission for ${moduleName}`,
    });
  });
};

module.exports = {
  JWT_SECRET,
  ADMIN_ROLES,
  signToken,
  verifyToken,
  optionalAuth,
  requireAdminPanel,
  requirePermission,
};
