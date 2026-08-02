// try-pgmeta.js - Test the internal pg-meta SQL endpoint (/pg/query)
// used by the Supabase dashboard SQL Editor.
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const REF = 'rzkxcevovznzuwxqdqtl';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const url = `https://${REF}.supabase.co/pg/query`;

if (!serviceKey) {
  console.error('ERROR: SUPABASE_SERVICE_ROLE_KEY not set');
  process.exit(1);
}

const sql = fs.readFileSync(path.join(__dirname, 'supabase-schema.sql'), 'utf8');

(async () => {
  // First test: simple query to verify auth works
  try {
    console.log('Test 1: simple query via /pg/query...');
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query: 'select 1 as ok' })
    });
    const text = await res.text();
    console.log('  status:', res.status);
    console.log('  body:', text.slice(0, 500));
    if (!res.ok) {
      console.log('Test 1 failed, trying /pg/query with different body format...');
    }
  } catch (err) {
    console.log('Test 1 error:', err.message);
  }

  // Test 2: try applying schema (if test 1 succeeded, this runs)
  console.log('Test 2: applying schema...');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query: sql })
    });
    const text = await res.text();
    console.log('  status:', res.status);
    console.log('  body:', text.slice(0, 2000));
  } catch (err) {
    console.log('Test 2 error:', err.message);
  }
})();

