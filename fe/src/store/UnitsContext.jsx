import { createContext, useContext, useEffect, useMemo, useReducer } from 'react'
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
