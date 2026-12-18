import { supabase } from '../lib/supabase.js'
import { unwrap } from '../lib/httpError.js'

const TABLE = 'products'

const COLUMNS = `
  id, unit_code, name, brand, price, processor, ram, storage, gpu, screen_size,
  condition_grade, description, stock_status, is_available, created_at, updated_at,
  product_images (id, product_id, image_url, storage_path, is_primary, sort_order, created_at)
`
const REQUIRED_COLUMNS = ['brand', 'name', 'processor', 'ram', 'storage', 'price', 'stock_status', 'is_available']
const SEARCH_COLUMNS = ['unit_code', 'brand', 'name', 'processor', 'description']

const quoteFilterValue = (value) => `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`
const formatUnitCode = (num) => `LP${String(num).padStart(3, '0')}`

export function toProductColumns(unit) {
  const row = {}
  const set = (key, column, transform = (v) => v) => {
    if (unit[key] !== undefined) row[column] = transform(unit[key])
  }
  set('merek', 'brand', (v) => v?.trim())
  set('tipe', 'name', (v) => v?.trim())
  set('prosesor', 'processor', (v) => v?.trim())
  set('ram_gb', 'ram', (v) => (v == null ? v : String(v)))
  set('penyimpanan_gb', 'storage', (v) => (v == null ? v : String(v)))
  set('ukuran_layar_inci', 'screen_size', (v) => (v == null ? null : String(v)))
  set('harga_jual', 'price')
  set('status_stok', 'stock_status')
  set('aktif', 'is_available')
  set('kondisi', 'condition_grade')
  set('kondisi_ringkas', 'description')
  return row
}

export const ProductRepository = {
  findAll: async ({ search, brand, stockStatus, maxPrice, includeInactive = false } = {}) => {
    let query = supabase.from(TABLE).select(COLUMNS)

    if (!includeInactive) query = query.eq('is_available', true)
    if (brand) query = query.ilike('brand', brand)
    if (stockStatus) query = query.eq('stock_status', stockStatus)
    if (maxPrice !== undefined) query = query.lte('price', maxPrice)
    if (search) {
      const term = quoteFilterValue(`%${search}%`)
      query = query.or(SEARCH_COLUMNS.map((col) => `${col}.ilike.${term}`).join(','))
    }

    return unwrap(await query.order('id', { ascending: true }))
  },

  findByUnitCode: async (unitCode) =>
    unwrap(
      await supabase.from(TABLE).select(COLUMNS).eq('unit_code', unitCode.toUpperCase()).maybeSingle(),
    ),

  existsByUnitCode: async (unitCode) =>
    Boolean(unwrap(await supabase.from(TABLE).select('id').eq('unit_code', unitCode).maybeSingle())),

  listUnitCodes: async () =>
    unwrap(await supabase.from(TABLE).select('unit_code')).map((row) => row.unit_code),

  generateNextUnitCode: async () => {
    const latest = unwrap(
      await supabase.from(TABLE).select('id').order('id', { ascending: false }).limit(1).maybeSingle(),
    )
    let nextNum = latest ? latest.id + 1 : 1
    while (await ProductRepository.existsByUnitCode(formatUnitCode(nextNum))) nextNum += 1
    return formatUnitCode(nextNum)
  },

  create: async (row) => {
    const { data, error } = await supabase.from(TABLE).insert(row).select(COLUMNS).single()
    if (error?.code === '23505') return null  
    if (error) throw error
    return data
  },

  createMany: async (rows) => {
    if (rows.length) unwrap(await supabase.from(TABLE).insert(rows))
  },

  update: async (id, changes) => {
    const clean = Object.fromEntries(
      Object.entries(changes).filter(([col, v]) => !(REQUIRED_COLUMNS.includes(col) && v == null)),
    )
    if (Object.keys(clean).length === 0) return
    unwrap(
      await supabase
        .from(TABLE)
        .update({ ...clean, updated_at: new Date().toISOString() })
        .eq('id', id),
    )
  },

  delete: async (id) => unwrap(await supabase.from(TABLE).delete().eq('id', id)),

  findReady: async () =>
    unwrap(
      await supabase
        .from(TABLE)
        .select(COLUMNS)
        .eq('is_available', true)
        .eq('stock_status', 'ready')
        .order('id', { ascending: true }),
    ),

  findReadyByCriteria: async ({ budgetMin, budgetMax, brands = [], keyword } = {}) => {
    let query = supabase.from(TABLE).select(COLUMNS).eq('is_available', true).eq('stock_status', 'ready')

    if (budgetMin != null) query = query.gte('price', budgetMin)
    if (budgetMax != null) query = query.lte('price', budgetMax)
    if (brands.length) {
      query = query.or(brands.map((brand) => `brand.ilike.${quoteFilterValue(brand)}`).join(','))
    }
    if (keyword) {
      const term = quoteFilterValue(`%${keyword}%`)
      query = query.or(['brand', 'name'].map((col) => `${col}.ilike.${term}`).join(','))
    }

    return unwrap(await query.order('price', { ascending: true }).order('id', { ascending: true }))
  },
}
