import { http } from './http.js'

export { getAuthToken, setAuthToken } from './http.js'

export const api = {
  login: (email, password) => http.post('/auth/login', { email, password }),
  getMe: () => http.get('/auth/me'),
  getProducts: (includeInactive = true) =>
    http.get('/products', { params: { include_inactive: includeInactive } }),
  createProduct: (unit) => http.post('/products', unit),
  updateProduct: (unitCode, payload) => http.put(`/products/${unitCode}`, payload),
  deleteProduct: (unitCode) => http.delete(`/products/${unitCode}`),

  uploadImages: (unitCode, files) => {
    const formData = new FormData()
    files.forEach((file) => formData.append('files', file))
    return http.post(`/products/${unitCode}/images`, formData, { timeout: 60000 })
  },
  deleteImage: (unitCode, imageId) =>
    http.delete(`/products/${unitCode}/images/${imageId}`),

  getSettings: () => http.get('/settings'),
  updateSettings: (waNumber) => http.put('/settings', { wa_number: waNumber }),

}
