const { createClient } = require('@supabase/supabase-js');

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_KEY;
if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY. Copy .env.example to .env and fill them in.');
  process.exit(1);
}

// The service key bypasses Row Level Security, so it must stay on the server only.
module.exports = createClient(url, key, { auth: { persistSession: false } });
