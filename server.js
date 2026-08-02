// server.js - Local development entry point.
// Starts the Express app (from app.js) with a listen() call.
// For Vercel deployments, api/index.js is used instead (serverless).
require('dotenv').config();
const { createApp } = require('./app');

const app = createApp();
const PORT = Number(process.env.PORT || 3000);

app.listen(PORT, () => {
  console.log(`EventSched (JS) server running at http://localhost:${PORT}`);
  console.log(`Login with admin/admin123`);
});

