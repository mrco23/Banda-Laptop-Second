import { z } from 'zod'

// Accept numeric strings like "16" as numbers (Pydantic's lax mode did too).
const numeric = (schema) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : v),
    schema,
  )

const posInt = numeric(z.number().int().positive())
const posNumber = numeric(z.number().positive())

// ---------- Auth ----------
export const adminLoginSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
})

// ---------- Products ----------
export const unitCreateSchema = z.object({
  id_unit: z.string().max(20).nullish(),
  merek: z.string().min(1).max(100),
  tipe: z.string().min(1).max(255),
  prosesor: z.string().min(1).max(150),
  ram_gb: posInt,
  penyimpanan_gb: posInt,
  ukuran_layar_inci: posNumber.nullish(),
  harga_jual: posInt,
  status_stok: z.enum(['ready', 'sold']).default('ready'),
  aktif: z.boolean().default(true),
  kondisi: z.string().max(50).nullish(),
  kondisi_ringkas: z.string().nullish(),
})

// Every field optional; only fields actually sent are updated.
export const unitUpdateSchema = z.object({
  merek: z.string().min(1).max(100).nullish(),
  tipe: z.string().min(1).max(255).nullish(),
  prosesor: z.string().min(1).max(150).nullish(),
  ram_gb: posInt.nullish(),
  penyimpanan_gb: posInt.nullish(),
  ukuran_layar_inci: posNumber.nullish(),
  harga_jual: posInt.nullish(),
  status_stok: z.enum(['ready', 'sold']).nullish(),
  aktif: z.boolean().nullish(),
  kondisi: z.string().max(50).nullish(),
  kondisi_ringkas: z.string().nullish(),
})

export const reorderImagesSchema = z.object({
  image_ids: z.array(numeric(z.number().int())).min(1),
})

const boolQuery = z
  .enum(['true', 'false', '1', '0', 'yes', 'no', 'on', 'off'])
  .transform((v) => ['true', '1', 'yes', 'on'].includes(v))

export const listProductsQuerySchema = z.object({
  search: z.string().optional(),
  merek: z.string().optional(),
  status_stok: z.string().optional(),
  max_harga: posInt.optional(),
  include_inactive: boolQuery.default(false),
})

// ---------- Store settings ----------
export const storeSettingUpdateSchema = z.object({
  wa_number: z.string().regex(/^62\d{8,13}$/),
})

// ---------- Chat ----------
export const chatRequestSchema = z.object({
  message: z.string().min(1).max(1000),
})
