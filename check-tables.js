// check-tables.js - List tables exposed by PostgREST (via OpenAPI) and test
// each with the service key.
require('dotenv').config();
const REF = 'rzkxcevovznzuwxqdqtl';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = `https://${REF}.supabase.co/rest/v1`;

(async () => {
  if (!serviceKey) {
    console.error('ERROR: SUPABASE_SERVICE_ROLE_KEY not set');
    process.exit(1);
  }
  try {
    const res = await fetch(`${base}/`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
    });
    const swagger = await res.json();
    const paths = Object.keys(swagger.paths || {}).filter((p) => p !== '/');
    console.log('Tables exposed by PostgREST:');
    console.log(paths.join(', '));

    // Test each table with a count query
    for (const p of paths) {
      const table = p.replace(/^\//, '');
      try {
        const r = await fetch(`${base}/${table}?select=*&limit=2`, {
          headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
        });
        const t = await r.text();
        console.log(`  ${table}: status=${r.status} body=${t.slice(0, 300)}`);
      } catch (err) {
        console.log(`  ${table}: error=${err.message}`);
      }
    }
  } catch (err) {
    console.error('ERROR:', err.message);
  }
})();

