import { ViewTransition } from 'react'
import { Link } from 'react-router'
import Icon from './Icon.jsx'
import UnitImage from './UnitImage.jsx'
import { unitPhotoTransitionName, unitTitleTransitionName } from '../lib/transitionNames.js'
import { isReady, rupiah, statusLabel, unitName, unitSpecs } from '../lib/format.js'

// `index` staggers the entrance animation (see .product-grid > .product-card in index.css).
export default function ProductCard({ unit, index = 0 }) {
  const ready = isReady(unit)
  const specs = unitSpecs(unit)

  return (
    <article className={`product-card ${ready ? '' : 'is-sold'}`} style={{ '--i': index }}>
      {/* Shared element: morphs into the photo frame on /unit/:id (see UnitDetailPage). */}
      <ViewTransition name={unitPhotoTransitionName(unit.id_unit)} share="unit-photo">
        <div className="product-image-wrap">
          <UnitImage unit={unit} className="product-image" />
          <span className={`status ${ready ? 'ready' : 'sold'}`}><i />{statusLabel(unit)}</span>
          {unit.kondisi && <span className="condition">{unit.kondisi}</span>}
          {!ready && <span className="sold-stamp">Terjual</span>}
        </div>
      </ViewTransition>
      <div className="product-body">
        <span className="brand-label">{unit.merek} · {unit.id_unit}</span>
        <ViewTransition name={unitTitleTransitionName(unit.id_unit)} share="unit-title">
          <h3>{unitName(unit)}</h3>
        </ViewTransition>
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

// Placeholder with the same layout as ProductCard, shown while the catalog loads.
export function ProductCardSkeleton() {
  return (
    <article className="product-card skeleton-card" aria-hidden="true">
      <div className="product-image-wrap skeleton" />
      <div className="product-body">
        <span className="skeleton skeleton-line" style={{ width: '38%' }} />
        <span className="skeleton skeleton-title" />
        <div className="spec-grid">
          <span className="skeleton skeleton-line" />
          <span className="skeleton skeleton-line" />
          <span className="skeleton skeleton-line" />
          <span className="skeleton skeleton-line" />
        </div>
        <div className="product-footer">
          <div>
            <span className="skeleton skeleton-line" style={{ width: 42 }} />
            <span className="skeleton skeleton-price" />
          </div>
          <span className="skeleton skeleton-button" />
        </div>
      </div>
    </article>
  )
}
