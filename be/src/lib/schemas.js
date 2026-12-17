import Joi from 'joi'

const posInt = Joi.number().integer().positive()
const posNumber = Joi.number().positive()

const optionalText = (max) => {
  const schema = max ? Joi.string().max(max) : Joi.string()
  return schema.allow('', null)
}

export const adminLoginSchema = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).required(),
  password: Joi.string().min(6).required(),
})

export const unitCreateSchema = Joi.object({
  id_unit: optionalText(20),
  merek: Joi.string().max(100).required(),
  tipe: Joi.string().max(255).required(),
  prosesor: Joi.string().max(150).required(),
  ram_gb: posInt.required(),
  penyimpanan_gb: posInt.required(),
  ukuran_layar_inci: posNumber.allow(null),
  harga_jual: posInt.required(),
  status_stok: Joi.string().valid('ready', 'sold').default('ready'),
  aktif: Joi.boolean().default(true),
  kondisi: optionalText(50),
  kondisi_ringkas: optionalText(),
})

export const unitUpdateSchema = Joi.object({
  merek: Joi.string().max(100).allow(null),
  tipe: Joi.string().max(255).allow(null),
  prosesor: Joi.string().max(150).allow(null),
  ram_gb: posInt.allow(null),
  penyimpanan_gb: posInt.allow(null),
  ukuran_layar_inci: posNumber.allow(null),
  harga_jual: posInt.allow(null),
  status_stok: Joi.string().valid('ready', 'sold').allow(null),
  aktif: Joi.boolean().allow(null),
  kondisi: optionalText(50),
  kondisi_ringkas: optionalText(),
})

export const reorderImagesSchema = Joi.object({
  image_ids: Joi.array().items(Joi.number().integer().required()).min(1).required(),
})

export const listProductsQuerySchema = Joi.object({
  search: Joi.string().allow(''),
  merek: Joi.string().allow(''),
  status_stok: Joi.string().allow(''),
  max_harga: posInt,
  include_inactive: Joi.boolean()
    .truthy('1', 'yes', 'on')
    .falsy('0', 'no', 'off')
    .default(false),
})

export const storeSettingUpdateSchema = Joi.object({
  wa_number: Joi.string()
    .pattern(/^62\d{8,13}$/)
    .required()
    .messages({ 'string.pattern.base': 'wa_number harus diawali 62 dan berisi 10-15 digit' }),
})

export const chatTurnSchema = Joi.object({
  peran: Joi.string().valid('pembeli', 'asisten').required(),
  teks: Joi.string().trim().max(2000).required(),
})

export const chatRequestSchema = Joi.object({
  message: Joi.string().trim().max(1000).required(),
  riwayat: Joi.array().items(chatTurnSchema).max(20).default([]),
})
