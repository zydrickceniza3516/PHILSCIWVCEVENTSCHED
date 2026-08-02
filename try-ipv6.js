// try-ipv6.js - Attempt direct IPv6 connection to Supabase Postgres.
require('dotenv').config();
const { Client } = require('pg');

const REF = 'rzkxcevovznzuwxqdqtl';
const password = process.argv[2] || process.env.DATABASE_PASSWORD;
const ipv6 = '2406:da12:5ca:b700:3f61:4f56:7197:dc2f';

const options = [
  {
    label: 'direct host (ipv6first)',
    connectionString: `postgresql://postgres.${REF}:${encodeURIComponent(password)}@db.${REF}.supabase.co:5432/postgres`,
    host: `db.${REF}.supabase.co`
  },
  {
    label: 'literal IPv6',
    connectionString: `postgresql://postgres.${REF}:${encodeURIComponent(password)}@[${ipv6}]:5432/postgres`,
    host: ipv6
  }
];

(async () => {
  for (const o of options) {
    const client = new Client({
      connectionString: o.connectionString,
      connectionTimeoutMillis: 10000,
      ssl: { rejectUnauthorized: false }
    });
    try {
      console.log(`Trying ${o.label} (${o.host})...`);
      await client.connect();
      console.log(`SUCCESS ${o.label}`);
      const { rows } = await client.query('select current_database(), version()');
      console.log(rows);
      await client.end();
      process.exit(0);
    } catch (err) {
      console.log(`FAIL ${o.label} -> ${err.message}`);
      await client.end().catch(() => {});
    }
  }
  process.exit(1);
})();

