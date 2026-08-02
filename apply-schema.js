// apply-schema.js - One-off helper to apply supabase-schema.sql to the Supabase
// Postgres database directly (bypasses SQL Editor) using the database password.
//
// Usage:
//   node apply-schema.js "postgresql://postgres.rzkxcevovznzuwxqdqtl:PASSWORD@db.rzkxcevovznzuwxqdqtl.supabase.co:5432/postgres"
//
// The password is read from the DATABASE_PASSWORD env var or the first CLI arg.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const REF = 'rzkxcevovznzuwxqdqtl';
const password = process.argv[2] || process.env.DATABASE_PASSWORD;

if (!password) {
  console.error('ERROR: no database password provided.');
  console.error('Usage: node apply-schema.js "PASSWORD"');
  process.exit(1);
}

// Supabase transaction pooler (IPv4-reachable). Username = postgres.<ref>,
// password = database password. Session pooler port 5432.
const connectionString =
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`;

const schemaPath = path.join(__dirname, 'supabase-schema.sql');
const sql = fs.readFileSync(schemaPath, 'utf8');

const client = new Client({ connectionString });

(async () => {
  try {
    console.log('Connecting to Supabase Postgres...');
    await client.connect();
    console.log('Connected. Applying schema...');
    await client.query(sql);
    console.log('Schema applied successfully!');
    console.log('Verifying tables...');
    const { rows } = await client.query(
      `select table_name from information_schema.tables
       where table_schema = 'public'
       order by table_name`
    );
    console.log('Tables in public schema:', rows.map((r) => r.table_name).join(', '));
    const { rows: users } = await client.query(
      `select user_id, username, position from public.users`
    );
    console.log('Seeded users:', users);
  } catch (err) {
    console.error('ERROR applying schema:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
})();

