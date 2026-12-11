// Seeds the first admin, the default store settings, and products from fe/src/data/units.json.
// Run: npm run seed  (safe to run repeatedly: existing rows are skipped)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { hashPassword } from '../src/services/authService.js'
import { AdminRepository } from '../src/repositories/adminRepository.js'
import { ProductRepository, toProductColumns } from '../src/repositories/productRepository.js'
import { DEFAULT_WA_NUMBER, StoreSettingRepository } from '../src/repositories/storeSettingRepository.js'

const INITIAL_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@bandalaptop.com'
const INITIAL_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin123!'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UNITS_PATH = path.resolve(__dirname, '../../fe/src/data/units.json')

async function seedAdmin() {
  if (await AdminRepository.existsByEmail(INITIAL_ADMIN_EMAIL)) {
    return console.log(`[=] Admin already exists: ${INITIAL_ADMIN_EMAIL}`)
  }
  await AdminRepository.create({
    email: INITIAL_ADMIN_EMAIL,
    passwordHash: await hashPassword(INITIAL_ADMIN_PASSWORD),
  })
  console.log(`[+] Created admin: ${INITIAL_ADMIN_EMAIL}`)
}

async function seedSettings() {
  const existing = await StoreSettingRepository.findFirst()
  if (existing) return console.log(`[=] Store setting already exists: ${existing.whatsapp_number}`)

  await StoreSettingRepository.create(DEFAULT_WA_NUMBER)
  console.log(`[+] Created store setting with WA: ${DEFAULT_WA_NUMBER}`)
}

async function seedProducts() {
  if (!fs.existsSync(UNITS_PATH)) {
    return console.log(`[!] units.json not found at ${UNITS_PATH} (skipped product seed)`)
  }
  const units = JSON.parse(fs.readFileSync(UNITS_PATH, 'utf-8'))
  const existingCodes = new Set(await ProductRepository.listUnitCodes())

  const rows = units
    .filter((unit) => !existingCodes.has(unit.id_unit))
    .map((unit) => ({
      unit_code: unit.id_unit,
      ...toProductColumns({
        ...unit,
        ukuran_layar_inci: unit.ukuran_layar_inci || null,
        status_stok: unit.status_stok ?? 'ready',
        aktif: unit.aktif ?? true,
        kondisi: unit.kondisi ?? null,
        kondisi_ringkas: unit.kondisi_ringkas ?? null,
      }),
    }))

  await ProductRepository.createMany(rows)
  console.log(`[+] Seeded ${rows.length} laptop units from units.json`)
}

try {
  await seedAdmin()
  await seedSettings()
  await seedProducts()
  console.log('Database seeding complete!')
} catch (err) {
  console.error('[X] Error seeding database:', err.message ?? err)
  process.exitCode = 1
}
