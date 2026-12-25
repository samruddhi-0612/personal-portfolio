const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
require('dotenv').config();

const ROOT_DIR = path.resolve(__dirname, '..');
const isProduction = process.env.NODE_ENV === 'production';

// Resolve persistent storage paths (Render mounts a persistent disk e.g. /var/data)
const rawDbPath = process.env.DB_PATH || path.join(ROOT_DIR, 'data', 'portfolio.db');
const dbPath = path.isAbsolute(rawDbPath) ? rawDbPath : path.resolve(ROOT_DIR, rawDbPath);

const rawUploadsDir = process.env.UPLOADS_DIR || path.join(path.dirname(dbPath), 'uploads');
const uploadsDir = path.isAbsolute(rawUploadsDir) ? rawUploadsDir : path.resolve(ROOT_DIR, rawUploadsDir);

// Ensure storage directories exist
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

// Session secret: use env var or generate an ephemeral one with a clear warning
let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret === 'replace-with-a-long-random-secret-key') {
  sessionSecret = crypto.randomBytes(32).toString('hex');
  if (isProduction) {
    console.warn('[SECURITY] SESSION_SECRET is not set. Using an ephemeral secret; sessions will reset on restart.');
  }
}

const rawCookieSecure = process.env.COOKIE_SECURE;
const cookieSecure = rawCookieSecure !== undefined
  ? rawCookieSecure.toLowerCase() === 'true'
  : isProduction;

module.exports = {
  rootDir: ROOT_DIR,
  publicDir: path.join(ROOT_DIR, 'public'),
  port: Number.parseInt(process.env.PORT, 10) || 3000,
  isProduction,
  siteUrl: (process.env.SITE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, ''),
  dbPath,
  uploadsDir,
  sessionSecret,
  sessionCookieName: 'portfolio_admin_session',
  sessionTtlHours: Math.max(1, Number.parseInt(process.env.SESSION_TTL_HOURS, 10) || 12),
  cookieSecure,
  adminBootstrap: {
    username: (process.env.ADMIN_USERNAME || 'admin').trim(),
    password: process.env.ADMIN_PASSWORD || '',
    email: (process.env.ADMIN_EMAIL || '').trim()
  }
};
