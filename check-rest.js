// check-rest.js - Verify service role key against PostgREST and list tables.
require('dotenv').config();
const REF = 'rzkxcevovznzuwxqdqtl';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = `https://${REF}.supabase.co/rest/v1`;

(async () => {
  if (!serviceKey) {
    console.error('ERROR: SUPABASE_SERVICE_ROLE_KEY not set');
    process.exit(1);
  }

  // Try to fetch users table
  try {
    const res = await fetch(`${base}/users?select=*&limit=5`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`
      }
    });
    console.log('GET /users -> status:', res.status);
    const text = await res.text();
    console.log('  body:', text.slice(0, 800));
  } catch (err) {
    console.log('GET /users error:', err.message);
  }

  // Try root
  try {
    const res = await fetch(`${base}/`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`
      }
    });
    console.log('GET / -> status:', res.status);
    const text = await res.text();
    console.log('  body:', text.slice(0, 500));
  } catch (err) {
    console.log('GET / error:', err.message);
  }
})();

