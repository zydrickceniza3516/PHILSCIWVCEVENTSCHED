const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env');
let content = '';
if (fs.existsSync(envPath)) {
  content = fs.readFileSync(envPath, 'utf8');
}

const supabaseBlock = `
# Supabase
SUPABASE_URL=https://rzkxcevovznzuwxqdqtl.supabase.co
SUPABASE_ANON_KEY=sb_publishable_tnV8v50WweJpNjTkQvBiNw_s6XdRfte
SUPABASE_SERVICE_ROLE_KEY=sb_secret_ORLXWEXRi_BDjwk_Z_SHHw_9Y87_D7n
`;

if (content.includes('SUPABASE_URL')) {
  console.log('.env already contains SUPABASE_URL — leaving as-is.');
} else {
  fs.appendFileSync(envPath, '\n' + supabaseBlock.trim() + '\n', 'utf8');
  console.log('Supabase keys appended to .env');
}

