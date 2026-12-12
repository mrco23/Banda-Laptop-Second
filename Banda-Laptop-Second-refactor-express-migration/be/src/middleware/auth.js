import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'
import { HttpError } from '../lib/httpError.js'
import { AdminRepository } from '../repositories/adminRepository.js'

// Requires "Authorization: Bearer <token>"; sets req.admin.
export async function requireAdmin(req, res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw new HttpError(401, 'Not authenticated', { 'WWW-Authenticate': 'Bearer' })
  }

  const invalid = new HttpError(401, 'Token tidak valid atau sudah kedaluwarsa.', {
    'WWW-Authenticate': 'Bearer',
  })

  let payload
  try {
    payload = jwt.verify(token, config.jwtSecretKey, { algorithms: [config.jwtAlgorithm] })
  } catch {
    throw invalid
  }
  if (!payload?.sub || !Number.isInteger(Number(payload.sub))) throw invalid

  const admin = await AdminRepository.findById(Number(payload.sub))
  if (!admin) throw invalid

  req.admin = admin
  next()
}
