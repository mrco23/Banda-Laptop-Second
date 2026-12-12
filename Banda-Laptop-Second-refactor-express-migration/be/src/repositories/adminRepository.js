import { supabase } from '../lib/supabase.js'
import { unwrap } from '../lib/httpError.js'

const TABLE = 'admins'
const PUBLIC_COLUMNS = 'id, email, created_at'

export const AdminRepository = {
  findById: async (id) =>
    unwrap(await supabase.from(TABLE).select(PUBLIC_COLUMNS).eq('id', id).maybeSingle()),

  // Includes password_hash: only for login.
  findByEmailWithPassword: async (email) =>
    unwrap(
      await supabase
        .from(TABLE)
        .select(`${PUBLIC_COLUMNS}, password_hash`)
        .eq('email', email)
        .maybeSingle(),
    ),

  existsByEmail: async (email) =>
    Boolean(unwrap(await supabase.from(TABLE).select('id').eq('email', email).maybeSingle())),

  create: async ({ email, passwordHash }) =>
    unwrap(
      await supabase
        .from(TABLE)
        .insert({ email, password_hash: passwordHash })
        .select(PUBLIC_COLUMNS)
        .single(),
    ),
}
