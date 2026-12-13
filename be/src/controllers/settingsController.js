import { serializeSetting } from '../lib/serializers.js'
import { DEFAULT_WA_NUMBER, StoreSettingRepository } from '../repositories/storeSettingRepository.js'

// GET /api/v1/settings (creates the default row on first call)
export async function getSettings(req, res) {
  const setting =
    (await StoreSettingRepository.findFirst()) ?? (await StoreSettingRepository.create(DEFAULT_WA_NUMBER))
  res.json(serializeSetting(setting))
}

// PUT /api/v1/settings  { wa_number: "62..." }
export async function updateSettings(req, res) {
  const { wa_number: waNumber } = req.validated.body
  const existing = await StoreSettingRepository.findFirst()
  const setting = existing
    ? await StoreSettingRepository.update(existing.id, waNumber)
    : await StoreSettingRepository.create(waNumber)
  res.json(serializeSetting(setting))
}
