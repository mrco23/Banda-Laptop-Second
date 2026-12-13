import { createClient } from '@supabase/supabase-js'
import { config } from '../config/env.js'

// Server-side client with the secret/service-role key: bypasses RLS,
// so this key must never be exposed to the frontend.
export const supabase = createClient(config.supabaseUrl, config.supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})
