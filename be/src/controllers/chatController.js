import { DEFAULT_WA_NUMBER, StoreSettingRepository } from '../repositories/storeSettingRepository.js'
import { handleChat } from '../services/chatService.js'

// POST /api/v1/chat  { message, riwayat? }
// -> { reply, recommended_units, wa_number, intent, perlu_penjual, fallback }
// See services/chatService.js for the intent + RAG pipeline and its keyword fallback.
export async function chat(req, res) {
  const { message, riwayat } = req.validated.body
  const [setting, result] = await Promise.all([
    StoreSettingRepository.findFirst(),
    handleChat(message, riwayat),
  ])

  res.json({
    reply: result.reply,
    recommended_units: result.recommended_units,
    wa_number: setting?.whatsapp_number ?? DEFAULT_WA_NUMBER,
    intent: result.intent,
    perlu_penjual: result.perlu_penjual,
    fallback: result.fallback,
  })
}
