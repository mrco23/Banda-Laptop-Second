import { http } from './http.js'

const CHAT_TIMEOUT_MS = 65000

export function sendChat(message, riwayat = [], { signal } = {}) {
  return http.post('/chat', { message, riwayat }, { timeout: CHAT_TIMEOUT_MS, signal })
}
