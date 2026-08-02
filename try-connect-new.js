// try-connect-new.js - Test all connection options for the NEW Supabase project.
require('dotenv').config();
const { Client } = require('pg');

const REF = 'awumtpwptznpftcejrhp';
const password = process.argv[2];

const options = [
  { label: 'new pooler (ref.supabase.co:5432)', host: `${REF}.supabase.co`, port: 5432 },
  { label: 'new pooler txn (ref.supabase.co:6543)', host: `${REF}.supabase.co`, port: 6543 },
  { label: 'old pooler (ref.pooler.supabase.com:5432)', host: `${REF}.pooler.supabase.com`, port: 5432 },
  { label: 'old pooler txn (ref.pooler.supabase.com:6543)', host: `${REF}.pooler.supabase.com`, port: 6543 },
  { label: 'direct (db.ref.supabase.co:5432)', host: `db.${REF}.supabase.co`, port: 5432 },
  { label: 'direct-ipv4 (db.ref.supabase.co:5432 family4)', host: `db.${REF}.supabase.co`, port: 5432, family: 4 }
];

(async () => {
  if (!password) {
    console.error('Usage: node try-connect-new.js "PASSWORD"');
    process.exit(1);
  }
  for (const o of options) {
    const client = new Client({
      host: o.host,
      port: o.port,
      user: `postgres.${REF}`,
      password,
      database: 'postgres',
      connectionTimeoutMillis: 10000,
      ssl: { rejectUnauthorized: false },
      ...(o.family ? { family: o.family } : {})
    });
    try {
      console.log(`Trying ${o.label}...`);
      await client.connect();
      console.log(`  SUCCESS ${o.label}`);
      const { rows } = await client.query('select current_database() db, current_user usr, version()');
      console.log('  ', rows[0]);
      await client.end();
      process.exit(0);
    } catch (err) {
      console.log(`  FAIL -> ${err.message}`);
      await client.end().catch(() => {});
    }
  }
  process.exit(1);
})();

