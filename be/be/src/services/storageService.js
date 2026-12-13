import path from 'node:path'
import crypto from 'node:crypto'
import { config } from '../config/env.js'
import { supabase } from '../lib/supabase.js'
import { HttpError } from '../lib/httpError.js'

export const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

const bucket = () => supabase.storage.from(config.supabaseBucket)

export function assertValidImage(file) {
  if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
    throw new HttpError(400, 'Format gambar harus JPG, PNG, atau WEBP.')
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new HttpError(400, 'Ukuran gambar maksimal 5 MB.')
  }
}

// Uploads a multer memory file; returns { publicUrl, storagePath }.
export async function uploadProductImage(file, unitCode) {
  assertValidImage(file)

  const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg'
  const storagePath = `${unitCode}/${crypto.randomUUID().replaceAll('-', '')}${ext}`

  const { error } = await bucket().upload(storagePath, file.buffer, {
    contentType: file.mimetype,
  })
  if (error) {
    throw new HttpError(502, `Gagal mengunggah gambar ke Supabase Storage: ${error.message}`)
  }

  const { data } = bucket().getPublicUrl(storagePath)
  return { publicUrl: data.publicUrl, storagePath }
}

// Best effort: a missing storage file must not block DB cleanup.
export async function deleteProductImages(storagePaths) {
  if (!storagePaths.length) return
  try {
    const { error } = await bucket().remove(storagePaths)
    if (error) console.warn('Gagal menghapus file storage:', error.message)
  } catch (err) {
    console.warn('Gagal menghapus file storage:', err.message)
  }
}
