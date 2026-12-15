import { http } from './http.js'

// Token helpers live in http.js (shared with the axios client).
export { getAuthToken, setAuthToken } from './http.js'

// All calls go through the axios client in http.js: it adds the Bearer token,
// returns response.data directly, and rejects with an Error that carries
// .status and .detail from the backend.
export const api = {
  // Auth
  login: (email, password) => http.post('/auth/login', { email, password }),
  getMe: () => http.get('/auth/me'),

  // Products
  getProducts: (includeInactive = true) =>
    http.get('/products', { params: { include_inactive: includeInactive } }),
  createProduct: (unit) => http.post('/products', unit),
  updateProduct: (unitCode, payload) => http.put(`/products/${unitCode}`, payload),
  deleteProduct: (unitCode) => http.delete(`/products/${unitCode}`),

  // Product Images
  uploadImages: (unitCode, files) => {
    const formData = new FormData()
    files.forEach((file) => formData.append('files', file))
    // Several photos can take longer than the client's 15s default.
    return http.post(`/products/${unitCode}/images`, formData, { timeout: 60000 })
  },
  deleteImage: (unitCode, imageId) =>
    http.delete(`/products/${unitCode}/images/${imageId}`),

  // Store Settings
  getSettings: () => http.get('/settings'),
  updateSettings: (waNumber) => http.put('/settings', { wa_number: waNumber }),

  // Chat: see chatApi.js
}
