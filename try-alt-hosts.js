// try-alt-hosts.js - Test alternate Supabase pooler/direct hosts + key shape.
require('dotenv').config();
const { Client } = require('pg');

const REF = 'rzkxcevovznzuwxqdqtl';
const password = process.argv[2];

// Inspect key shape
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
console.log('service key prefix:', key.slice(0, 20), '| len:', key.length);

const hosts = [
  { label: 'ref.supabase.co:5432 (new pooler)', host: `${REF}.supabase.co`, port: 5432 },
  { label: 'ref.supabase.co:6543 (new txn pooler)', host: `${REF}.supabase.co`, port: 6543 },
  { label: 'ref.supabase.co:5432 direct-ish', host: `${REF}.supabase.co`, port: 5432 }
];

(async () => {
  if (!password) {
    console.error('Usage: node try-alt-hosts.js "PASSWORD"');
    process.exit(1);
  }
  for (const h of hosts) {
    const cs = `postgresql://postgres.${REF}:${encodeURIComponent(password)}@${h.host}:${h.port}/postgres`;
    const client = new Client({
      connectionString: cs,
      connectionTimeoutMillis: 8000,
      ssl: { rejectUnauthorized: false }
    });
    try {
      console.log(`Trying ${h.label}...`);
      await client.connect();
      console.log(`SUCCESS ${h.label}`);
      const { rows } = await client.query('select current_database(), current_user');
      console.log(rows);
      await client.end();
      process.exit(0);
    } catch (err) {
      console.log(`FAIL ${h.label} -> ${err.message}`);
      await client.end().catch(() => {});
    }
  }
  process.exit(1);
})();

