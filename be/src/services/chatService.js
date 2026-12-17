import { serializeUnit } from '../lib/serializers.js'
import { ProductRepository } from '../repositories/productRepository.js'
import { MlService, MlServiceError } from './mlService.js'

// Chatbot pipeline: intent (FastAPI /predict) -> per-intent handling.
// Unit questions go through RAG: /extract -> query units in Supabase -> /answer (Gemini).
// If the ML service is down, times out or runs out of quota, falls back to keyword search.

const MAX_CARDS = 3 // product cards shown under a reply
const MAX_ML_UNITS = 50 // /answer accepts at most 50 candidate units
const MAX_HISTORY = 6 // last chat turns sent to the ML service

const RAG_INTENTS = new Set(['rekomendasi', 'tanya_spesifikasi', 'tanya_kondisi'])
const LOOKUP_INTENTS = new Set(['tanya_harga', 'tanya_ketersediaan'])

const REPLIES = {
  sapaan:
    'Halo! Saya asisten Banda Laptop Second. Ceritakan kebutuhan dan budget Anda, ' +
    'nanti saya bantu carikan laptop bekas yang pas.',
  info_toko:
    'Banda Laptop Second menjual laptop bekas yang sudah dicek kondisinya. ' +
    'Untuk alamat, jam buka, dan cara pembelian, silakan hubungi admin melalui WhatsApp.',
  minta_kontak_penjual: 'Silakan hubungi admin kami melalui tombol WhatsApp di bawah, ya.',
  di_luar_konteks:
    'Maaf, saya hanya bisa membantu seputar laptop yang dijual di Banda Laptop Second, ' +
    'misalnya harga, spesifikasi, kondisi, atau rekomendasi unit.',
  default:
    'Untuk pertanyaan ini, sebaiknya langsung tanyakan ke admin melalui WhatsApp agar jawabannya pasti.',
  lookupEnd: 'Silakan cek detailnya atau hubungi admin melalui WhatsApp.',
  soldSimilar: 'Unit serupa yang masih ready:',
  soldNoSimilar: 'Silakan hubungi admin melalui WhatsApp untuk menanyakan unit serupa.',
  lookupNotFound:
    'Saya belum menemukan unit yang sesuai. Coba sebutkan merek atau tipe laptopnya, ' +
    'atau telusuri katalog kami.',
  fallbackMatched:
    'Berikut beberapa unit laptop yang sesuai dengan kata kunci Anda. ' +
    'Anda dapat melihat detail spesifikasi atau menghubungi admin melalui WhatsApp.',
  candidateFallback: 'Berikut unit ready yang paling mendekati kriteria Anda:',
  candidateFallbackEnd:
    'Asisten AI sedang sibuk, jadi detailnya belum bisa saya jelaskan. ' +
    'Silakan cek detail unit atau tanyakan langsung ke admin melalui WhatsApp.',
  fallbackEmpty:
    'Asisten AI sedang tidak dapat dihubungi. ' +
    'Silakan telusuri katalog atau hubungi admin melalui WhatsApp untuk rekomendasi unit.',
}

// Used to phrase a clarifying question when the classifier is unsure.
const INTENT_LABELS = {
  tanya_harga: 'menanyakan harga unit',
  tanya_ketersediaan: 'menanyakan ketersediaan unit',
  tanya_spesifikasi: 'menanyakan spesifikasi unit',
  tanya_kondisi: 'menanyakan kondisi unit',
  rekomendasi: 'meminta rekomendasi laptop',
  info_toko: 'menanyakan info toko',
  minta_kontak_penjual: 'menghubungi penjual',
}

// Words too common to identify a unit in keyword search.
const STOPWORDS = new Set([
  'ada', 'apa', 'aja', 'saja', 'yang', 'kak', 'gan', 'bang', 'min', 'mas', 'mbak', 'brp', 'berapa',
  'harga', 'harganya', 'laptop', 'unit', 'masih', 'ready', 'stok', 'dong', 'nih', 'itu', 'ini',
  'buat', 'untuk', 'mau', 'cari', 'yg', 'dan', 'atau', 'dengan', 'bisa', 'gak', 'nggak', 'tidak',
  'apakah', 'sudah', 'udah', 'lagi', 'kah', 'sih', 'tersedia', 'jual', 'dijual', 'punya', 'kalau',
  'kalo', 'sekarang', 'kakak', 'kok', 'deh', 'tolong', 'info',
])

const formatRupiah = (value) => `Rp${Math.trunc(Number(value)).toLocaleString('id-ID')}`
const toNumber = (value) => Number.parseFloat(value)

// ---------- Keyword search (fallback and price / availability lookups) ----------

function keywordsOf(message) {
  return message
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
}

const haystackOf = (unit) =>
  `${unit.unit_code} ${unit.brand} ${unit.name} ${unit.processor}`.toLowerCase()

// Units sorted by how many keywords they contain (most first); units with no hit are dropped.
function scoreByKeywords(units, words) {
  return units
    .map((unit) => {
      const haystack = haystackOf(unit)
      return { unit, hits: words.filter((word) => haystack.includes(word)).length }
    })
    .filter(({ hits }) => hits > 0)
    .sort((a, b) => b.hits - a.hits)
}

async function keywordSearch(message) {
  const words = keywordsOf(message)
  if (!words.length) return []
  return scoreByKeywords(await ProductRepository.findReady(), words).map(({ unit }) => unit)
}

// ---------- RAG: /extract -> Supabase -> /answer ----------

function matchesSpecs(product, filter) {
  const ram = toNumber(product.ram)
  const storage = toNumber(product.storage)
  const screen = toNumber(product.screen_size)
  // Unparseable values are kept rather than silently excluded.
  if (filter.ram_min_gb && ram < filter.ram_min_gb) return false
  if (filter.storage_min_gb && storage < filter.storage_min_gb) return false
  if (filter.ukuran_layar_inci && Math.abs(screen - filter.ukuran_layar_inci) > 0.6) return false
  return true
}

// Strictest query first, then drops criteria one group at a time until something matches.
async function findCandidates(filter) {
  const budget = { budgetMin: filter.budget_min, budgetMax: filter.budget_max }
  const brands = filter.merek ?? []
  const levels = [
    { ...budget, brands, keyword: filter.tipe, specs: true },
    { ...budget, brands },
    { ...budget },
    { brands }, // budget too low / high: still show the brand the buyer asked for
    {},
  ]
  for (const { specs, ...criteria } of levels) {
    let products = await ProductRepository.findReadyByCriteria(criteria)
    if (specs) products = products.filter((p) => matchesSpecs(p, filter))
    if (products.length) return products.slice(0, MAX_ML_UNITS)
  }
  return []
}

// DB product -> the Unit shape /answer expects. The id is the public unit code (LP001).
function toMlUnit(product) {
  const unit = serializeUnit(product)
  const spesifikasi = {
    cpu: unit.prosesor,
    ram: `${unit.ram_gb} GB`,
    storage: `${unit.penyimpanan_gb} GB`,
  }
  if (product.gpu) spesifikasi.gpu = product.gpu
  if (unit.ukuran_layar_inci) spesifikasi.layar = `${unit.ukuran_layar_inci} inci`

  return {
    id: unit.id_unit,
    nama: `${unit.merek} ${unit.tipe}`,
    harga: unit.harga_jual,
    status: unit.status_stok,
    spesifikasi,
    kondisi: [unit.kondisi, unit.kondisi_ringkas].filter(Boolean).join(', ') || null,
    garansi: null,
  }
}

async function answerWithRag({ message, intent, riwayat }) {
  const filter = await MlService.extract(message, riwayat)
  const products = await findCandidates(filter)
  const units = products.map(serializeUnit)

  let result
  try {
    result = await MlService.answer({
      pertanyaan: message,
      intent,
      units: products.map(toMlUnit),
      riwayat,
      filter,
    })
  } catch (err) {
    if (!(err instanceof MlServiceError)) throw err
    // Gemini busy / quota / timeout: the candidates are already known, so answer from them.
    console.warn(`[chat] ${err.message}; memakai unit kandidat dari database.`)
    return candidateFallback(products)
  }
  if (result.perlu_cek) console.warn('[chat] jawaban ML perlu dicek:', result.catatan)

  const byCode = new Map(units.map((unit) => [unit.id_unit, unit]))
  const recommended = [...new Set(result.unit_ids.map(String))]
    .map((id) => byCode.get(id))
    .filter(Boolean)
    .slice(0, MAX_CARDS)

  return { reply: result.jawaban, recommended_units: recommended, perlu_penjual: result.perlu_penjual }
}

// ---------- Per-intent handlers ----------

// Price / availability of a unit named in the message, answered straight from the database.
// Searches sold units too, so "T480 masih ada?" is told the T480 is sold instead of getting other units.
async function lookupUnits({ message, intent, riwayat }) {
  const words = keywordsOf(message)
  const scored = words.length ? scoreByKeywords(await ProductRepository.findAll(), words) : []
  const topHits = scored[0]?.hits ?? 0
  const best = scored.filter(({ hits }) => hits === topHits).map(({ unit }) => unit)
  // Nothing named (e.g. "ada yang 5 jutaan?"), or the message asks more than price / stock
  // (e.g. "baterai Latitude 5320 masih awet?"): let RAG work out the answer.
  const unmatched = words.filter((word) => !best.some((unit) => haystackOf(unit).includes(word)))
  if (!best.length || unmatched.length) return answerWithRag({ message, intent, riwayat })

  const lineOf = (p) => `- ${p.brand} ${p.name}: ${formatRupiah(p.price)} (ready)`
  const ready = best.filter((p) => p.stock_status === 'ready').slice(0, MAX_CARDS)
  if (ready.length) {
    const intro =
      intent === 'tanya_harga' ? 'Berikut harga unit yang sesuai:' : 'Unit berikut masih tersedia:'
    return {
      reply: `${intro}\n${ready.map(lineOf).join('\n')}\n${REPLIES.lookupEnd}`,
      recommended_units: ready.map(serializeUnit),
      perlu_penjual: false,
    }
  }

  // Every unit matching the name is sold: say so, then offer the closest ready units.
  const soldNames = [...new Set(best.map((p) => `${p.brand} ${p.name}`))].slice(0, MAX_CARDS).join(', ')
  const similar = scored
    .filter(({ unit }) => unit.stock_status === 'ready')
    .map(({ unit }) => unit)
    .slice(0, MAX_CARDS)
  const rest = similar.length
    ? `${REPLIES.soldSimilar}\n${similar.map(lineOf).join('\n')}\n${REPLIES.lookupEnd}`
    : REPLIES.soldNoSimilar
  return {
    reply: `Maaf, ${soldNames} sudah terjual. ${rest}`,
    recommended_units: similar.map(serializeUnit),
    perlu_penjual: !similar.length,
  }
}

function clarify(top) {
  const options = top
    .map(({ intent }) => INTENT_LABELS[intent])
    .filter(Boolean)
    .slice(0, 2)
  const question = options.length
    ? `Apakah Anda ingin ${options.join(' atau ')}?`
    : 'Bisa dijelaskan lebih detail laptop seperti apa yang Anda cari?'
  return {
    reply: `Maaf, saya kurang yakin dengan maksud pertanyaan Anda. ${question}`,
    recommended_units: [],
    perlu_penjual: false,
  }
}

function templateReply(intent) {
  const reply = REPLIES[intent] ?? REPLIES.default
  const perluPenjual = ['info_toko', 'minta_kontak_penjual'].includes(intent) || !(intent in REPLIES)
  return { reply, recommended_units: [], perlu_penjual: perluPenjual }
}

// /answer failed after /extract found candidates: list them without Gemini.
// Prices come straight from the database, so nothing is made up.
function candidateFallback(products) {
  const top = products.slice(0, MAX_CARDS)
  if (!top.length) {
    return { reply: REPLIES.fallbackEmpty, recommended_units: [], perlu_penjual: true, fallback: true }
  }
  const lines = top.map((p) => `- ${p.brand} ${p.name}: ${formatRupiah(p.price)}`)
  return {
    reply: `${REPLIES.candidateFallback}\n${lines.join('\n')}\n${REPLIES.candidateFallbackEnd}`,
    recommended_units: top.map(serializeUnit),
    perlu_penjual: true,
    fallback: true,
  }
}

async function keywordFallback(message) {
  const matched = (await keywordSearch(message)).slice(0, MAX_CARDS)
  return {
    reply: matched.length ? REPLIES.fallbackMatched : REPLIES.fallbackEmpty,
    recommended_units: matched.map(serializeUnit),
    perlu_penjual: !matched.length,
  }
}

// ---------- Entry point ----------

// riwayat: [{ peran: 'pembeli' | 'asisten', teks }], oldest first.
// Returns { reply, recommended_units, intent, perlu_penjual, fallback }.
export async function handleChat(message, riwayat = []) {
  const text = message.trim()
  const history = riwayat.slice(-MAX_HISTORY)

  try {
    const prediction = await MlService.predict(text)
    const { intent } = prediction
    const ctx = { message: text, intent, riwayat: history }

    let result
    if (prediction.ragu) result = clarify(prediction.top ?? [])
    else if (RAG_INTENTS.has(intent)) result = await answerWithRag(ctx)
    else if (LOOKUP_INTENTS.has(intent)) result = await lookupUnits(ctx)
    else result = templateReply(intent)

    // A handler may set fallback: true itself (e.g. /answer failed, candidates listed instead).
    return { intent, fallback: false, ...result }
  } catch (err) {
    if (!(err instanceof MlServiceError)) throw err
    console.warn(`[chat] ${err.message}; memakai pencarian kata kunci.`)
    return { ...(await keywordFallback(text)), intent: null, fallback: true }
  }
}
