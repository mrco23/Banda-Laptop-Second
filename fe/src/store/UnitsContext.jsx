/* import { createContext, useContext, useEffect, useMemo, useReducer } from 'react'
import seedUnits from '../data/units.json'

// Prototype store: until the backend exists, admin changes live in this
// browser's localStorage, seeded from units.json (built from the Excel dataset).
// Units are never deleted: admins deactivate them (aktif: false) instead.
const STORAGE_KEY = 'banda-laptop-second:v1'
export const DEFAULT_WA_NUMBER = '6280000000000'

const initialState = () => ({ units: seedUnits, waNumber: DEFAULT_WA_NUMBER })

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved && Array.isArray(saved.units) && typeof saved.waNumber === 'string') return saved
  } catch {
    // Storage unavailable or corrupted: fall back to the seed data.
  }
  return initialState()
}

const updateUnit = (units, id, change) => units.map((unit) => (unit.id_unit === id ? { ...unit, ...change(unit) } : unit))

function reducer(state, action) {
  switch (action.type) {
    case 'toggleActive':
      return { ...state, units: updateUnit(state.units, action.id, (unit) => ({ aktif: !unit.aktif })) }
    case 'toggleStock':
      return {
        ...state,
        units: updateUnit(state.units, action.id, (unit) => ({ status_stok: unit.status_stok === 'ready' ? 'sold' : 'ready' })),
      }
    case 'save': {
      const exists = state.units.some((unit) => unit.id_unit === action.unit.id_unit)
      return {
        ...state,
        units: exists ? updateUnit(state.units, action.unit.id_unit, () => action.unit) : [action.unit, ...state.units],
      }
    }
    case 'setWaNumber':
      return { ...state, waNumber: action.waNumber }
    case 'reset':
      return initialState()
    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}

const UnitsContext = createContext(null)

export function UnitsProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore quota or privacy-mode errors; state still works in memory.
    }
  }, [state])

  const value = useMemo(
    () => ({
      ...state,
      publicUnits: state.units.filter((unit) => unit.aktif),
      toggleActive: (id) => dispatch({ type: 'toggleActive', id }),
      toggleStock: (id) => dispatch({ type: 'toggleStock', id }),
      saveUnit: (unit) => dispatch({ type: 'save', unit }),
      setWaNumber: (waNumber) => dispatch({ type: 'setWaNumber', waNumber }),
      resetData: () => dispatch({ type: 'reset' }),
    }),
    [state],
  )

  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUnits() {
  const context = useContext(UnitsContext)
  if (!context) throw new Error('useUnits must be used inside <UnitsProvider>')
  return context
}

// eslint-disable-next-line react-refresh/only-export-components
export function nextUnitId(units) {
  const max = units.reduce((highest, unit) => Math.max(highest, Number(unit.id_unit.replace(/\D/g, '')) || 0), 0)
  return `LP${String(max + 1).padStart(3, '0')}`
}

*/

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getAuthToken, setAuthToken } from '../lib/api.js'

export const DEFAULT_WA_NUMBER = '6281234567890'

const UnitsContext = createContext(null)

export function UnitsProvider({ children }) {
  const [units, setUnits] = useState([])
  const [waNumber, setWaNumberState] = useState(DEFAULT_WA_NUMBER)
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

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

  useEffect(() => {
    refreshData()
    if (getAuthToken()) {
      api.getMe().then(setAdmin).catch(() => setAuthToken(null))
    }
  }, [refreshData])

  const login = useCallback(async (email, password, rememberMe = true) => {
    const res = await api.login(email, password)
    setAuthToken(res.access_token, rememberMe)
    setAdmin(res.admin)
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

// eslint-disable-next-line react-refresh/only-export-components
export function useUnits() {
  const context = useContext(UnitsContext)
  if (!context) throw new Error('useUnits must be used inside <UnitsProvider>')
  return context
}

// eslint-disable-next-line react-refresh/only-export-components
export function nextUnitId(units) {
  const max = units.reduce(
    (highest, unit) => Math.max(highest, Number(unit.id_unit.replace(/\D/g, '')) || 0),
    0,
  )
  return `LP${String(max + 1).padStart(3, '0')}`
}