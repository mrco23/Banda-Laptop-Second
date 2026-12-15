import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getAuthToken, setAuthToken } from '../lib/api.js'

export const DEFAULT_WA_NUMBER = '6281234567890'

const UnitsContext = createContext(null)

export function UnitsProvider({ children }) {
  const [units, setUnits] = useState([])
  const [waNumber, setWaNumberState] = useState(DEFAULT_WA_NUMBER)
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)
  // true selama token tersimpan masih dicek ke server, supaya halaman admin
  // tidak keburu mengarahkan ke /login sebelum hasilnya keluar.
  const [authChecking, setAuthChecking] = useState(() => Boolean(getAuthToken()))
  const [authError, setAuthError] = useState('')

  const refreshData = useCallback(async () => {
    try {
      const [productsData, settingsData] = await Promise.all([
        api.getProducts(true),
        api.getSettings(),
      ])
      setUnits(productsData)
      if (settingsData?.wa_number) {
        setWaNumberState(settingsData.wa_number)
      }
    } catch (err) {
      console.error('Gagal memuat data dari backend:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  // Token hanya dihapus kalau server menolaknya (401/403). Kalau server tidak
  // bisa dihubungi, token tetap disimpan dan admin bisa mencoba lagi.
  const verifyToken = useCallback(() => {
    if (!getAuthToken()) return Promise.resolve()
    return api
      .getMe()
      .then((me) => {
        setAdmin(me)
        setAuthError('')
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) {
          setAuthToken(null)
        } else {
          console.error('Gagal memeriksa sesi admin:', err)
          setAuthError('Tidak dapat terhubung ke server.')
        }
      })
      .finally(() => setAuthChecking(false))
  }, [])

  const retryAuth = useCallback(() => {
    setAuthChecking(true)
    setAuthError('')
    refreshData()
    verifyToken()
  }, [refreshData, verifyToken])

  useEffect(() => {
    refreshData()
    verifyToken()
  }, [refreshData, verifyToken])

  const login = useCallback(async (email, password, rememberMe = true) => {
    const res = await api.login(email, password)
    setAuthToken(res.access_token, rememberMe)
    setAdmin(res.admin)
    setAuthError('')
    return res.admin
  }, [])

  const logout = useCallback(() => {
    setAuthToken(null)
    setAdmin(null)
  }, [])

  const toggleActive = useCallback(
    async (id) => {
      const target = units.find((u) => u.id_unit === id)
      if (!target) return
      const updated = await api.updateProduct(id, { aktif: !target.aktif })
      setUnits((prev) => prev.map((u) => (u.id_unit === id ? updated : u)))
    },
    [units],
  )

  const toggleStock = useCallback(
    async (id) => {
      const target = units.find((u) => u.id_unit === id)
      if (!target) return
      const nextStatus = target.status_stok === 'ready' ? 'sold' : 'ready'
      const updated = await api.updateProduct(id, { status_stok: nextStatus })
      setUnits((prev) => prev.map((u) => (u.id_unit === id ? updated : u)))
    },
    [units],
  )

  const saveUnit = useCallback(
    async (unitPayload, newFiles = []) => {
      const exists = units.some((u) => u.id_unit === unitPayload.id_unit)
      const saved = exists
        ? await api.updateProduct(unitPayload.id_unit, unitPayload)
        : await api.createProduct(unitPayload)

      if (newFiles.length > 0) {
        await api.uploadImages(saved.id_unit, newFiles)
      }
      await refreshData()
    },
    [units, refreshData],
  )

  const deleteUnitImage = useCallback(
    async (unitCode, imageId) => {
      await api.deleteImage(unitCode, imageId)
      await refreshData()
    },
    [refreshData],
  )

  const setWaNumber = useCallback(async (nextWaNumber) => {
    const updated = await api.updateSettings(nextWaNumber)
    setWaNumberState(updated.wa_number)
  }, [])

  const value = useMemo(
    () => ({
      units,
      publicUnits: units.filter((unit) => unit.aktif),
      waNumber,
      admin,
      loading,
      authChecking,
      authError,
      retryAuth,
      login,
      logout,
      toggleActive,
      toggleStock,
      saveUnit,
      deleteUnitImage,
      setWaNumber,
    }),
    [
      units,
      waNumber,
      admin,
      loading,
      authChecking,
      authError,
      retryAuth,
      login,
      logout,
      toggleActive,
      toggleStock,
      saveUnit,
      deleteUnitImage,
      setWaNumber,
    ],
  )

  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>
}

export function useUnits() {
  const context = useContext(UnitsContext)
  if (!context) throw new Error('useUnits must be used inside <UnitsProvider>')
  return context
}

export function nextUnitId(units) {
  const max = units.reduce(
    (highest, unit) => Math.max(highest, Number(unit.id_unit.replace(/\D/g, '')) || 0),
    0,
  )
  return `LP${String(max + 1).padStart(3, '0')}`
}