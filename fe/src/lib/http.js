import axios from 'axios'

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const TOKEN_KEY = 'banda-laptop-second:token'

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY)
}

export function setAuthToken(token, rememberMe = true) {
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
  if (!token) return

  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    sessionStorage.setItem(TOKEN_KEY, token)
  }
}

// Backend errors are always { detail }: a string, or a FastAPI-style list on 422.
function errorMessage(error) {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length) {
    return detail.map((item) => item.msg ?? String(item)).join(', ')
  }
  if (error.code === 'ECONNABORTED') return 'Server terlalu lama merespons, coba lagi.'
  if (!error.response) return 'Tidak dapat terhubung ke server.'
  return `Permintaan gagal (${error.response.status})`
}

export const http = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = getAuthToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Callers get response.data directly, and errors as Error with a readable message
// plus .status and .detail from the backend.
http.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error)
    const wrapped = new Error(errorMessage(error), { cause: error })
    wrapped.status = error.response?.status ?? null
    wrapped.detail = error.response?.data?.detail ?? null
    return Promise.reject(wrapped)
  },
)
