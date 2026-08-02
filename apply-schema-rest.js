// apply-schema-rest.js - Apply supabase-schema.sql via the Supabase Management API
// (POST /v1/projects/{ref}/database/query) using the SERVICE ROLE key as Bearer token.
//
// Usage: node apply-schema-rest.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const REF = 'rzkxcevovznzuwxqdqtl';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceKey) {
  console.error('ERROR: SUPABASE_SERVICE_ROLE_KEY is not set in .env');
  process.exit(1);
}

const sql = fs.readFileSync(path.join(__dirname, 'supabase-schema.sql'), 'utf8');

const url = `https://api.supabase.com/v1/projects/${REF}/database/query`;

(async () => {
  try {
    console.log('POSTing schema to Management API...');
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query: sql })
    });

    const text = await res.text();
    console.log('HTTP status:', res.status);
    console.log('Response:', text.slice(0, 2000));
    if (!res.ok) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('ERROR:', err.message);
    process.exitCode = 1;
  }
})();

