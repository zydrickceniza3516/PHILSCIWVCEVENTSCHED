// api/index.js - Vercel serverless entry point.
// Exports the Express app as a serverless function. Vercel routes all
// requests here via vercel.json (rewrites /* -> /api).
const { createApp } = require('../app');

const app = createApp();

module.exports = app;

