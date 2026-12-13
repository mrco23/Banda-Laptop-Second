import { supabase } from '../lib/supabase.js'
import { unwrap } from '../lib/httpError.js'

const TABLE = 'store_settings'
const COLUMNS = 'id, whatsapp_number, updated_at'

export const DEFAULT_WA_NUMBER = '6281234567890'

export const StoreSettingRepository = {
  // The store has a single settings row.
  findFirst: async () =>
    unwrap(
      await supabase.from(TABLE).select(COLUMNS).order('id', { ascending: true }).limit(1).maybeSingle(),
    ),

  create: async (whatsappNumber) =>
    unwrap(
      await supabase.from(TABLE).insert({ whatsapp_number: whatsappNumber }).select(COLUMNS).single(),
    ),

  update: async (id, whatsappNumber) =>
    unwrap(
      await supabase
        .from(TABLE)
        .update({ whatsapp_number: whatsappNumber, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select(COLUMNS)
        .single(),
    ),
}
