import { config } from '../config/env.js'

// Client for the FastAPI intent + RAG service in ml/be (INTENT_API_URL).
// Contract: <INTENT_API_URL>/openapi.json. Errors come back as { error: { kode, pesan } }.

export class MlServiceError extends Error {
  constructor(message, { status = null, kode = null, cause } = {}) {
    super(message, { cause })
    this.name = 'MlServiceError'
    this.status = status // HTTP status from FastAPI, null for network errors / timeouts
    this.kode = kode
  }
}

async function post(path, body) {
  const url = `${config.intentApiUrl}${path}`
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.intentApiTimeoutMs),
    })
  } catch (err) {
    const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError'
    throw new MlServiceError(
      timedOut ? `ML API ${path} timeout setelah ${config.intentApiTimeoutMs} ms` : `ML API ${path} tidak dapat dihubungi`,
      { kode: timedOut ? 'timeout' : 'network', cause: err },
    )
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const kode = data?.error?.kode ?? (res.status === 422 ? 'validasi' : null)
    const pesan = data?.error?.pesan ?? JSON.stringify(data?.detail ?? data)
    throw new MlServiceError(`ML API ${path} gagal (${res.status}): ${pesan}`, { status: res.status, kode })
  }
  if (data === null) throw new MlServiceError(`ML API ${path} membalas bukan JSON`, { status: res.status })
  return data
}

export const MlService = {
  // -> { intent, confidence, ragu, ambang, top: [{ intent, score }], model_version }
  predict: (pertanyaan) => post('/api/v1/predict', { pertanyaan }),

  // -> { budget_min, budget_max, kebutuhan[], merek[], tipe, ram_min_gb, storage_min_gb, ukuran_layar_inci }
  extract: (pertanyaan, riwayat = []) => post('/api/v1/extract', { pertanyaan, riwayat }),

  // units: [{ id, nama, harga, status, spesifikasi, kondisi, garansi }] (max 50)
  // -> { jawaban, unit_ids[], perlu_penjual, perlu_cek, catatan[], sumber[], model }
  answer: ({ pertanyaan, intent, units, riwayat = [], filter = null }) =>
    post('/api/v1/answer', { pertanyaan, intent, units, riwayat, filter }),
}
