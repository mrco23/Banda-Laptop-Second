import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'

// bcryptjs reads the $2b$ hashes that passlib created, so existing admins still log in.
export const hashPassword = (plain) => bcrypt.hash(plain, 12)
export const verifyPassword = (plain, hashed) => bcrypt.compare(plain, hashed)

export function createAccessToken(adminId, email) {
  return jwt.sign({ sub: String(adminId), email }, config.jwtSecretKey, {
    algorithm: config.jwtAlgorithm,
    expiresIn: config.accessTokenExpireMinutes * 60,
  })
}
