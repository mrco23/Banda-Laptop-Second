import Icon from './Icon.jsx'
import { unitName } from '../lib/format.js'

// The dataset has no photos yet, so units without one get a branded placeholder.
export default function UnitImage({ unit, className = '', index = 0 }) {
  const src = unit.foto?.[index]
  if (src) return <img src={src} alt={unitName(unit)} className={className} />

  return (
    <div className={`unit-placeholder ${className}`} role="img" aria-label={`Foto ${unitName(unit)} belum tersedia`}>
      <Icon name="laptop" size={44} strokeWidth={1.3} />
      <span>{unit.merek}</span>
    </div>
  )
}
