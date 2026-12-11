import { supabase } from '../lib/supabase.js'
import { unwrap } from '../lib/httpError.js'

const TABLE = 'product_images'
const COLUMNS = 'id, product_id, image_url, storage_path, is_primary, sort_order, created_at'

export const ProductImageRepository = {
  // Single insert statement: either every row is saved or none is.
  createMany: async (rows) => {
    const inserted = unwrap(await supabase.from(TABLE).insert(rows).select(COLUMNS))
    return inserted.sort((a, b) => a.sort_order - b.sort_order)
  },

  // imageIds in the new order; the first becomes primary.
  reorder: async (imageIds) => {
    await Promise.all(
      imageIds.map(async (id, index) =>
        unwrap(
          await supabase.from(TABLE).update({ sort_order: index, is_primary: index === 0 }).eq('id', id),
        ),
      ),
    )
  },

  delete: async (id) => unwrap(await supabase.from(TABLE).delete().eq('id', id)),

  findFirstByProductId: async (productId) =>
    unwrap(
      await supabase
        .from(TABLE)
        .select(COLUMNS)
        .eq('product_id', productId)
        .order('sort_order', { ascending: true })
        .limit(1)
        .maybeSingle(),
    ),

  setPrimary: async (id) => unwrap(await supabase.from(TABLE).update({ is_primary: true }).eq('id', id)),
}
