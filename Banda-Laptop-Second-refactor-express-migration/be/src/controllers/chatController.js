import { serializeUnit } from '../lib/serializers.js'
import { ProductRepository } from '../repositories/productRepository.js'
import { DEFAULT_WA_NUMBER, StoreSettingRepository } from '../repositories/storeSettingRepository.js'

const REPLY_MATCHED =
  'Berikut beberapa unit laptop yang sesuai dengan kata kunci Anda. ' +
  'Anda dapat melihat detail spesifikasi atau menghubungi admin melalui WhatsApp.'
const REPLY_FALLBACK =
  'Asisten AI sedang dalam tahap integrasi penuh. ' +
  'Silakan telusuri katalog atau hubungi admin melalui WhatsApp untuk rekomendasi unit.'

// POST /api/chat  { message }
// Temporary keyword fallback until the intent classifier + pgvector RAG pipeline is connected.
export async function chat(req, res) {
  const setting = await StoreSettingRepository.findFirst()
  const waNumber = setting?.whatsapp_number ?? DEFAULT_WA_NUMBER

  const words = req.validated.body.message
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2)

  const matched = (await ProductRepository.findReady())
    .filter((unit) => {
      const haystack = `${unit.brand} ${unit.name} ${unit.processor}`.toLowerCase()
      return words.some((word) => haystack.includes(word))
    })
    .slice(0, 3)

  res.json({
    reply: matched.length ? REPLY_MATCHED : REPLY_FALLBACK,
    recommended_units: matched.map(serializeUnit),
    wa_number: waNumber,
  })
}
