import { http } from './http.js'

// The backend may call the ML service up to three times (predict, extract, answer),
// each with its own 20 s limit, so a chat reply gets more time than other requests.
const CHAT_TIMEOUT_MS = 65000

// POST /api/v1/chat
// riwayat: previous turns, oldest first: [{ peran: 'pembeli' | 'asisten', teks }]
// -> { reply, recommended_units, wa_number, intent, perlu_penjual, fallback }
export function sendChat(message, riwayat = [], { signal } = {}) {
  return http.post('/chat', { message, riwayat }, { timeout: CHAT_TIMEOUT_MS, signal })
}
