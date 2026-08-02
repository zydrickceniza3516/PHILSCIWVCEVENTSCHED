// app.js - Express app factory (no listen).
// Used by server.js (local dev) and api/index.js (Vercel serverless).
require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieSession = require('cookie-session');

const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const availabilityRoutes = require('./routes/availability');
const adminRoutes = require('./routes/admin');

function createApp() {
  const app = express();

  // --- Middleware ---
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use(
    cookieSession({
      name: 'session',
      keys: [process.env.SESSION_SECRET || 'eventsched_dev_secret'],
      httpOnly: true,
      sameSite: 'lax',
      // Secure cookies on HTTPS (Vercel) but allow plain HTTP locally.
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 8 // 8 hours
    })
  );

  // --- CORS (allow the Apache/IIS-served frontend to call this API cross-origin) ---
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // --- Static files (frontend) ---
  app.use(express.static(path.join(__dirname, 'public')));

  // --- API Routes ---
  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/availability', availabilityRoutes);
  app.use('/api/admin', adminRoutes);

  // --- Fallback to index.html (SPA-ish) ---
  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  // --- 404 for API ---
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // --- Error handler ---
  app.use((err, req, res, next) => {
    console.error('Unhandled error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };

