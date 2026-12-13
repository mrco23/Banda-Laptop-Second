const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'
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

async function request(path, options = {}) {
  const token = getAuthToken()
  const headers = {
    ...(options.headers || {}),
  }

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  if (response.status === 204) return null

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      (typeof data?.detail === 'string' && data.detail) ||
      `Permintaan gagal (${response.status})`
    throw new Error(message)
  }
  return data
}

export const api = {
  // Auth
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getMe: () => request('/api/auth/me'),

  // Products
  getProducts: (includeInactive = true) =>
    request(`/api/products?include_inactive=${includeInactive}`),
  createProduct: (unit) =>
    request('/api/products', {
      method: 'POST',
      body: JSON.stringify(unit),
    }),
  updateProduct: (unitCode, payload) =>
    request(`/api/products/${unitCode}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteProduct: (unitCode) =>
    request(`/api/products/${unitCode}`, {
      method: 'DELETE',
    }),

  // Product Images
  uploadImages: (unitCode, files) => {
    const formData = new FormData()
    files.forEach((file) => formData.append('files', file))
    return request(`/api/products/${unitCode}/images`, {
      method: 'POST',
      body: formData,
    })
  },
  deleteImage: (unitCode, imageId) =>
    request(`/api/products/${unitCode}/images/${imageId}`, {
      method: 'DELETE',
    }),

  // Store Settings
  getSettings: () => request('/api/settings'),
  updateSettings: (waNumber) =>
    request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ wa_number: waNumber }),
    }),

  // Chat
  // riwayat: previous turns, oldest first: [{ peran: 'pembeli' | 'asisten', teks }]
  sendChat: (message, riwayat = []) =>
    request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message, riwayat }),
    }),
}