require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Supabase client using the SERVICE ROLE (secret) key.
// The service role bypasses Row Level Security, so it can read/write all tables.
// IMPORTANT: This module is server-only and must never be imported by browser code.
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Please configure the .env file.'
  );
}

const supabase = createClient(supabaseUrl || '', supabaseServiceKey || '', {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false
  }
});

module.exports = supabase;

