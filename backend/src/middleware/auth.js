const jwt = require('jsonwebtoken');
const prisma = require('../db');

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

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        isBanned: true,
        isEmailVerified: true,
        dealer: { select: { id: true, status: true, isVerified: true, businessName: true, slug: true } },
        adminUser: {
          select: {
            id: true,
            isActive: true,
            role: {
              select: {
                id: true,
                name: true,
                permissions: true,
              },
            },
          },
        },
      },
    });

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
      const dbUser = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, email: true, name: true, role: true, isActive: true, isBanned: true },
      });
      if (dbUser && dbUser.isActive && !dbUser.isBanned) {
        req.user = dbUser;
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
      if (req.user.adminUser && !req.user.adminUser.isActive) {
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

    // Fallback defaults if AdminUser row not yet assigned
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
