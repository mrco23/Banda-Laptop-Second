import 'dotenv/config'

function required(name) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Environment variable ${name} wajib diisi (lihat .env.example).`)
  }
  return value
}

export const config = {
  port: Number(process.env.PORT) || 8000,

  supabaseUrl: required('SUPABASE_URL'),
  supabaseKey: required('SUPABASE_KEY'),
  supabaseBucket: process.env.SUPABASE_BUCKET || 'product-images',

  jwtSecretKey: required('JWT_SECRET_KEY'),
  jwtAlgorithm: process.env.JWT_ALGORITHM || 'HS256',
  accessTokenExpireMinutes: Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES) || 1440,

  intentApiUrl: process.env.INTENT_API_URL || 'http://localhost:8001',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
}
