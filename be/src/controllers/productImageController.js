import { HttpError } from '../lib/httpError.js'
import { serializeImage, serializeUnit } from '../lib/serializers.js'
import { ProductImageRepository } from '../repositories/productImageRepository.js'
import { assertValidImage, deleteProductImages, uploadProductImage } from '../services/storageService.js'
import { getProductOr404 } from './productController.js'

// POST /api/v1/products/:unitCode/images (multipart, field "files")
export async function uploadImages(req, res) {
  const files = req.files || []
  if (files.length === 0) {
    return res.status(422).json({
      detail: [{ type: 'missing', loc: ['body', 'files'], msg: 'Field required' }],
    })
  }
  files.forEach(assertValidImage) // reject the whole batch before uploading anything

  const product = await getProductOr404(req.params.unitCode)
  const hasPrimary = product.product_images.some((img) => img.is_primary)
  const nextOrder = Math.max(-1, ...product.product_images.map((img) => img.sort_order)) + 1

  const uploadedPaths = []
  try {
    const rows = []
    for (const [idx, file] of files.entries()) {
      const { publicUrl, storagePath } = await uploadProductImage(file, product.unit_code)
      uploadedPaths.push(storagePath)
      rows.push({
        product_id: product.id,
        image_url: publicUrl,
        storage_path: storagePath,
        is_primary: !hasPrimary && idx === 0,
        sort_order: nextOrder + idx,
      })
    }

    const inserted = await ProductImageRepository.createMany(rows)
    res.status(201).json(inserted.map(serializeImage))
  } catch (err) {
    await deleteProductImages(uploadedPaths) // roll back files already in storage
    throw err
  }
}

// PUT /api/v1/products/:unitCode/images/reorder  { image_ids: [...] }
export async function reorderImages(req, res) {
  const product = await getProductOr404(req.params.unitCode)
  const { image_ids: imageIds } = req.validated.body

  const ownIds = new Set(product.product_images.map((img) => img.id))
  const sentIds = new Set(imageIds)
  if (ownIds.size !== sentIds.size || [...sentIds].some((id) => !ownIds.has(id))) {
    throw new HttpError(400, 'Daftar image_ids harus mencakup semua foto milik unit ini.')
  }

  await ProductImageRepository.reorder(imageIds)
  res.json(serializeUnit(await getProductOr404(product.unit_code)))
}

// DELETE /api/v1/products/:unitCode/images/:imageId
export async function deleteImage(req, res) {
  const product = await getProductOr404(req.params.unitCode)
  const imageId = Number(req.params.imageId)
  if (!Number.isInteger(imageId)) {
    return res.status(422).json({
      detail: [{ type: 'int_parsing', loc: ['path', 'image_id'], msg: 'Input should be a valid integer' }],
    })
  }

  const target = product.product_images.find((img) => img.id === imageId)
  if (!target) throw new HttpError(404, 'Foto tidak ditemukan pada unit ini.')

  await ProductImageRepository.delete(target.id)

  // If the primary photo was removed, promote the next one by sort order.
  if (target.is_primary) {
    const next = await ProductImageRepository.findFirstByProductId(product.id)
    if (next) await ProductImageRepository.setPrimary(next.id)
  }

  await deleteProductImages([target.storage_path])
  res.status(204).end()
}
