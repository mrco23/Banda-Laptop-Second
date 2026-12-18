import { DEFAULT_WA_NUMBER, StoreSettingRepository } from '../repositories/storeSettingRepository.js'
import { handleChat } from '../services/chatService.js'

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
