const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { seedDatabase } = require('./db/seed');
const seoRoutes = require('./routes/seo');
const publicRoutes = require('./routes/public');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');

const app = express();

// Trust Render's reverse proxy so secure cookies, HTTPS protocol detection, and rate limiting work properly
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers with strict CSP compatible with Google Fonts and our external scripts
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'https:', 'http:'],
        connectSrc: ["'self'"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: false, limit: '256kb' }));

// Serve dynamic SEO routes (/, /robots.txt, /sitemap.xml) before static index.html
app.use(seoRoutes);

// Admin SPA route
app.get(['/admin', '/admin/'], (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(config.publicDir, 'admin.html'));
});

// Serve uploaded images from persistent disk storage
app.use(
  '/uploads',
  express.static(config.uploadsDir, {
    maxAge: '7d',
    dotfiles: 'ignore',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
  })
);

// Serve compiled static frontend assets
app.use(
  express.static(config.publicDir, {
    index: false,
    maxAge: config.isProduction ? '1d' : 0,
    dotfiles: 'ignore'
  })
);

// API Routes
app.use('/api', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

// Unknown API endpoint handler
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Fallback 404 page for non-API routes
app.use((req, res) => {
  if (req.accepts('html')) {
    return res.status(404).sendFile(path.join(config.publicDir, '404.html'));
  }
  return res.status(404).json({ error: 'Not found.' });
});

// Global error handler (avoid leaking stack traces in production)
app.use((err, _req, res, _next) => {
  console.error('[SERVER ERROR]', err.message || err);
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  const message =
    status === 400
      ? 'Invalid request payload.'
      : config.isProduction
        ? 'An unexpected server error occurred.'
        : (err.message || 'Internal server error.');
  res.status(status).json({ error: message });
});

async function start() {
  try {
    await seedDatabase();
    const server = app.listen(config.port, '0.0.0.0', () => {
      console.log(`Portfolio server running at http://localhost:${config.port}`);
      console.log(`Admin dashboard available at http://localhost:${config.port}/admin`);
      console.log(`SQLite database: ${config.dbPath}`);
    });

    const shutdown = (signal) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      server.close(() => {
        process.exit(0);
      });
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('[STARTUP ERROR]', err);
    process.exit(1);
  }
}

start();
