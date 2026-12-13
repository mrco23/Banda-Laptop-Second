import { HttpError } from '../lib/httpError.js'
import { serializeAdmin } from '../lib/serializers.js'
import { AdminRepository } from '../repositories/adminRepository.js'
import { createAccessToken, verifyPassword } from '../services/authService.js'

// POST /api/v1/auth/login
export async function login(req, res) {
  const { email, password } = req.validated.body

  const admin = await AdminRepository.findByEmailWithPassword(email)
  if (!admin || !(await verifyPassword(password, admin.password_hash))) {
    throw new HttpError(401, 'Email atau kata sandi salah.')
  }

  res.json({
    access_token: createAccessToken(admin.id, admin.email),
    token_type: 'bearer',
    admin: serializeAdmin(admin),
  })
}

// GET /api/v1/auth/me
export function getMe(req, res) {
  res.json(serializeAdmin(req.admin))
}
