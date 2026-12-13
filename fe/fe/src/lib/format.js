export const rupiah = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`

export const unitName = (unit) => `${unit.merek} ${unit.tipe}`

export const isReady = (unit) => unit.status_stok === 'ready'

export const statusLabel = (unit) => (isReady(unit) ? 'Ready' : 'Terjual')

export const unitSpecs = (unit) => ({
  processor: unit.prosesor,
  ram: `${unit.ram_gb} GB RAM`,
  storage: `${unit.penyimpanan_gb} GB`,
  display: `${unit.ukuran_layar_inci}″`,
})

export const waLink = (number, text) =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`

export const unitWaMessage = (unit) =>
  `Halo Banda Laptop Second, saya tertarik dengan unit ${unitName(unit)} (${unit.id_unit}) seharga ${rupiah(unit.harga_jual)}. Apakah unit ini masih tersedia?`
