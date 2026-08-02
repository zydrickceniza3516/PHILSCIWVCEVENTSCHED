// update-env.js - Update .env with Supabase project credentials.
//
// SECURITY: This script no longer contains hardcoded keys. A previously
// committed secret was revoked by Supabase, so values MUST be supplied at
// runtime via CLI arguments or environment variables:
//
//   node update-env.js \
//     --url https://<project-ref>.supabase.co \
//     --anon-key <publishable/anon key> \
//     --service-role-key <secret/service-role key>
//
// Or via environment variables (e.g. from your shell / CI secrets):
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... node update-env.js
//
// Only the keys you pass are written; anything omitted is left unchanged.

const fs = require('fs');
const path = require('path');

// --- Parse CLI args (--key value or --key=value) ---
const args = process.argv.slice(2);
function getArg(name) {
  const eq = args.find((a) => a.startsWith(`--${name}=`));
  if (eq) return eq.slice(name.length + 3);
  const i = args.indexOf(`--${name}`);
  if (i !== -1 && args[i + 1] && !args[i + 1].startsWith('--')) return args[i + 1];
  return undefined;
}

const url = getArg('url') || process.env.SUPABASE_URL;
const anonKey = getArg('anon-key') || process.env.SUPABASE_ANON_KEY;
const serviceRoleKey = getArg('service-role-key') || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url && !anonKey && !serviceRoleKey) {
  console.error('ERROR: nothing to update. Provide at least one of --url, --anon-key, --service-role-key.');
  console.error('Example: node update-env.js --url https://abc.supabase.co --service-role-key sb_secret_xxx');
  process.exit(1);
}

const envPath = path.join(__dirname, '.env');
if (!fs.existsSync(envPath)) {
  fs.writeFileSync(envPath, '# EventSched environment\n');
}
let content = fs.readFileSync(envPath, 'utf8');

const updates = {};
if (url) updates.SUPABASE_URL = url;
if (anonKey) updates.SUPABASE_ANON_KEY = anonKey;
if (serviceRoleKey) updates.SUPABASE_SERVICE_ROLE_KEY = serviceRoleKey;

for (const [k, v] of Object.entries(updates)) {
  const re = new RegExp(`^${k}=.*$`, 'm');
  if (re.test(content)) {
    content = content.replace(re, `${k}=${v}`);
  } else {
    content += `\n${k}=${v}`;
  }
}

fs.writeFileSync(envPath, content);
console.log('Updated:', Object.keys(updates).join(', '));
console.log('IMPORTANT: Do NOT commit .env or these values to version control.');

