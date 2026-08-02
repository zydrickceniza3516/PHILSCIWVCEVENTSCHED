// try-pooler.js - Scan Supabase pooler regions to find the project's region
// and attempt an authenticated connection using the provided DB password.
require('dotenv').config();
const { Client } = require('pg');

const REF = 'rzkxcevovznzuwxqdqtl';
const password = process.argv[2] || process.env.DATABASE_PASSWORD;
if (!password) {
  console.error('Usage: node try-pooler.js "PASSWORD"');
  process.exit(1);
}

const regions = [
  'us-east-1', 'us-west-1', 'eu-west-1', 'eu-central-1',
  'ap-southeast-1', 'ap-southeast-2', 'ap-northeast-1',
  'sa-east-1', 'ca-central-1'
];

(async () => {
  for (const region of regions) {
    for (const port of [5432, 6543]) {
      const host = `aws-0-${region}.pooler.supabase.com`;
      const cs = `postgresql://postgres.${REF}:${encodeURIComponent(password)}@${host}:${port}/postgres`;
      const client = new Client({
        connectionString: cs,
        connectionTimeoutMillis: 8000,
        ssl: { rejectUnauthorized: false }
      });
      try {
        await client.connect();
        console.log(`SUCCESS region=${region} port=${port}`);
        const { rows } = await client.query('select current_database(), current_user, version()');
        console.log(rows);
        await client.end();
        process.exit(0);
      } catch (err) {
        console.log(`FAIL region=${region} port=${port} -> ${err.message}`);
        await client.end().catch(() => {});
      }
    }
  }
  process.exit(1);
})();

