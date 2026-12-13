// Maps DB rows to the response shapes the frontend expects.

const toInt = (value) => Math.trunc(Number(value))

export function serializeImage(img) {
  return {
    id: img.id,
    product_id: img.product_id,
    image_url: img.image_url,
    storage_path: img.storage_path,
    is_primary: img.is_primary,
    sort_order: img.sort_order,
    created_at: img.created_at,
  }
}

export function serializeUnit(product) {
  const images = [...(product.product_images || [])]
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
    .map(serializeImage)

  return {
    id_unit: product.unit_code || `LP${String(product.id).padStart(3, '0')}`,
    merek: product.brand,
    tipe: product.name,
    prosesor: product.processor,
    ram_gb: toInt(product.ram),
    penyimpanan_gb: toInt(product.storage),
    ukuran_layar_inci: product.screen_size ? Number(product.screen_size) : null,
    harga_jual: toInt(product.price),
    status_stok: product.stock_status,
    aktif: product.is_available,
    kondisi: product.condition_grade,
    kondisi_ringkas: product.description,
    foto: images.map((img) => img.image_url),
    images,
  }
}

export function serializeAdmin(admin) {
  return { id: admin.id, email: admin.email, created_at: admin.created_at }
}

export function serializeSetting(setting) {
  return { wa_number: setting.whatsapp_number, updated_at: setting.updated_at }
}
