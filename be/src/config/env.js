import 'dotenv/config'

function required(name) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Environment variable ${name} wajib diisi (lihat .env.example).`)
  }
  return value
}

// Adds a missing scheme (https, or http for localhost) and drops trailing slashes,
// so "my-api.up.railway.app/" works the same as "https://my-api.up.railway.app".
function normalizeUrl(url) {
  const trimmed = url.trim().replace(/\/+$/, '')
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/i.test(trimmed)
  return `${isLocal ? 'http' : 'https'}://${trimmed}`
}

export const config = {
  port: Number(process.env.PORT) || 8000,

  supabaseUrl: required('SUPABASE_URL'),
  supabaseKey: required('SUPABASE_KEY'),
  supabaseBucket: process.env.SUPABASE_BUCKET || 'product-images',

  jwtSecretKey: required('JWT_SECRET_KEY'),
  jwtAlgorithm: process.env.JWT_ALGORITHM || 'HS256',
  accessTokenExpireMinutes: Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES) || 1440,

  intentApiUrl: normalizeUrl(process.env.INTENT_API_URL || 'http://localhost:8001'),
  // Each ML call (predict / extract / answer) is aborted after this long; Gemini calls can be slow.
  intentApiTimeoutMs: Number(process.env.INTENT_API_TIMEOUT_MS) || 20000,
  // CORS origins: comma-separated, e.g. "https://my-app.vercel.app,http://localhost:5173".
  frontendUrls: (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean)
    .map(normalizeUrl),
}
