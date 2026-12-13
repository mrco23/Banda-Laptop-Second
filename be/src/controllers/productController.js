import { HttpError } from '../lib/httpError.js'
import { serializeUnit } from '../lib/serializers.js'
import { ProductRepository, toProductColumns } from '../repositories/productRepository.js'
import { deleteProductImages } from '../services/storageService.js'

export async function getProductOr404(unitCode) {
  const product = await ProductRepository.findByUnitCode(unitCode)
  if (!product) throw new HttpError(404, `Unit '${unitCode}' tidak ditemukan.`)
  return product
}

// GET /api/v1/products?search=&merek=&status_stok=&max_harga=&include_inactive=
export async function listProducts(req, res) {
  const { search, merek, status_stok, max_harga, include_inactive } = req.validated.query
  const products = await ProductRepository.findAll({
    search: search?.trim() || undefined,
    brand: merek?.trim() || undefined,
    stockStatus: status_stok?.trim().toLowerCase() || undefined,
    maxPrice: max_harga,
    includeInactive: include_inactive,
  })
  res.json(products.map(serializeUnit))
}

// GET /api/v1/products/:unitCode
export async function getProduct(req, res) {
  res.json(serializeUnit(await getProductOr404(req.params.unitCode)))
}

// POST /api/v1/products
export async function createProduct(req, res) {
  const unit = req.validated.body
  const unitCode = unit.id_unit?.trim()
    ? unit.id_unit.trim().toUpperCase()
    : await ProductRepository.generateNextUnitCode()
  const conflict = new HttpError(409, `Kode unit '${unitCode}' sudah digunakan.`)

  if (await ProductRepository.existsByUnitCode(unitCode)) throw conflict

  const product = await ProductRepository.create({
    unit_code: unitCode,
    ...toProductColumns(unit),
    condition_grade: unit.kondisi ?? null,
    description: unit.kondisi_ringkas ?? null,
  })
  if (!product) throw conflict
  res.status(201).json(serializeUnit(product))
}

// PUT /api/v1/products/:unitCode (partial update: only fields sent are changed)
export async function updateProduct(req, res) {
  const product = await getProductOr404(req.params.unitCode)
  await ProductRepository.update(product.id, toProductColumns(req.validated.body))
  res.json(serializeUnit(await getProductOr404(product.unit_code)))
}

// DELETE /api/v1/products/:unitCode
export async function deleteProduct(req, res) {
  const product = await getProductOr404(req.params.unitCode)
  const storagePaths = product.product_images.map((img) => img.storage_path)

  await ProductRepository.delete(product.id)
  await deleteProductImages(storagePaths)
  res.status(204).end()
}
