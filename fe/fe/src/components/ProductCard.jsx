import { Link } from 'react-router'
import Icon from './Icon.jsx'
import UnitImage from './UnitImage.jsx'
import { isReady, rupiah, statusLabel, unitName, unitSpecs } from '../lib/format.js'

export default function ProductCard({ unit }) {
  const ready = isReady(unit)
  const specs = unitSpecs(unit)

  return (
    <article className={`product-card ${ready ? '' : 'is-sold'}`}>
      <div className="product-image-wrap">
        <UnitImage unit={unit} className="product-image" />
        <span className={`status ${ready ? 'ready' : 'sold'}`}><i />{statusLabel(unit)}</span>
        {unit.kondisi && <span className="condition">{unit.kondisi}</span>}
        {!ready && <span className="sold-stamp">Terjual</span>}
      </div>
      <div className="product-body">
        <span className="brand-label">{unit.merek} · {unit.id_unit}</span>
        <h3>{unitName(unit)}</h3>
        <div className="spec-grid">
          <span><Icon name="cpu" size={15} />{specs.processor}</span>
          <span><Icon name="memory" size={15} />{specs.ram}</span>
          <span><Icon name="storage" size={15} />{specs.storage}</span>
          <span><Icon name="screen" size={15} />{specs.display}</span>
        </div>
        <div className="product-footer">
          <div>
            <small>{ready ? 'Harga' : 'Terjual seharga'}</small>
            <strong>{rupiah(unit.harga_jual)}</strong>
          </div>
          <Link to={`/unit/${unit.id_unit}`} className="detail-button">
            Lihat Detail <Icon name="arrow" size={16} />
          </Link>
        </div>
      </div>
    </article>
  )
}
