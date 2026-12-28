require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const zlib = require('zlib');
const { db } = require('./firebase');
const { serializeSnap } = require('./utils/firestoreHelpers');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const dealerRoutes = require('./routes/dealers');
const vehicleRoutes = require('./routes/vehicles');
const categoryRoutes = require('./routes/categories');
const brandRoutes = require('./routes/brands');
const modelRoutes = require('./routes/models');
const searchRoutes = require('./routes/search');
const favouriteRoutes = require('./routes/favourites');
const packageRoutes = require('./routes/packages');
const paymentRoutes = require('./routes/payments');
const notificationRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');
const reportRoutes = require('./routes/reports');

const app = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 1);

// 1. Security Headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// 2. Strict CORS Policy for Techla Vehicles domains & local dev
const ALLOWED_ORIGINS = [
  'https://techlavehicles.techla.lk',
  'https://www.techlavehicles.techla.lk',
  'https://vehicles.techla.lk',
  'https://www.vehicles.techla.lk',
  'https://techlavehiclesback.techla.lk',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'http://localhost:5173',
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS policy: Origin not allowed'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// 3. Rate Limiters
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP. Please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many submissions. Please wait a moment and try again.' },
});

app.use('/api', globalLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/google', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/reports', writeLimiter);

// Body parsers (15MB cap to safely support multi-image compressed WebP payloads)
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ limit: '15mb', extended: true }));

// Built-in Gzip Compression for JSON responses > 1KB
app.use((req, res, next) => {
  const acceptEncoding = req.headers['accept-encoding'] || '';
  if (!acceptEncoding.includes('gzip')) return next();

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const jsonStr = JSON.stringify(body);
    if (Buffer.byteLength(jsonStr, 'utf8') < 1024) {
      return originalJson(body);
    }
    zlib.gzip(jsonStr, (err, compressed) => {
      if (err) return originalJson(body);
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Vary', 'Accept-Encoding');
      res.end(compressed);
    });
  };
  next();
});

// 4. Mount All Techla Vehicles API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/dealers', dealerRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/models', modelRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/favourites', favouriteRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reports', reportRoutes);

// Dynamic XML Sitemap for SEO (powered by Firebase Firestore)
app.get('/sitemap.xml', async (req, res) => {
  try {
    const base = 'https://techlavehicles.techla.lk';
    const [catSnap, vehSnap, dealSnap] = await Promise.all([
      db.collection('categories').where('isActive', '==', true).get(),
      db.collection('vehicles').where('status', '==', 'PUBLISHED').get(),
      db.collection('dealers').where('status', '==', 'APPROVED').get(),
    ]);

    const categories = serializeSnap(catSnap);
    const vehicles = serializeSnap(vehSnap).slice(0, 5000);
    const dealers = serializeSnap(dealSnap).slice(0, 1000);

    const urls = [
      `<url><loc>${base}/</loc><priority>1.0</priority></url>`,
      `<url><loc>${base}/vehicles</loc><priority>0.9</priority></url>`,
      `<url><loc>${base}/dealers</loc><priority>0.8</priority></url>`,
      ...categories.map((c) => `<url><loc>${base}/category/${c.slug}</loc><priority>0.8</priority></url>`),
      ...vehicles.map((v) => `<url><loc>${base}/vehicles/${v.slug}/${v.id}</loc><lastmod>${v.updatedAt || new Date().toISOString()}</lastmod><priority>0.7</priority></url>`),
      ...dealers.map((d) => `<url><loc>${base}/dealers/${d.slug}</loc><lastmod>${d.updatedAt || new Date().toISOString()}</lastmod><priority>0.6</priority></url>`),
    ];

    res.set('Content-Type', 'application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
  } catch (err) {
    res.status(500).send('Failed to generate sitemap');
  }
});

// Health check
app.get('/', (req, res) => {
  res.json({
    service: 'Techla Vehicles API',
    database: 'Firebase Firestore',
    status: 'running',
    version: '2.0.0',
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith('CORS policy')) {
    return res.status(403).json({ error: err.message });
  }
  console.error('[API Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Techla Vehicles API (Firebase Firestore) running on port ${PORT}`);
});
