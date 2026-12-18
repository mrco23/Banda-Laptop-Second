import { useMemo } from 'react'
import { Link } from 'react-router'
import { AdminHeader } from '../components/admin/AdminLayout.jsx'
import Icon from '../components/Icon.jsx'
import UnitImage from '../components/UnitImage.jsx'
import { useUnits } from '../store/UnitsContext.jsx'
import { isReady, rupiah, statusLabel, unitName } from '../lib/format.js'

const RECENT_LIMIT = 5
const unitNumber = (unit) => Number(unit.id_unit.replace(/\D/g, '')) || 0

export default function AdminDashboardPage() {
  const { units } = useUnits()

  const stats = useMemo(() => {
    const activeUnits = units.filter((unit) => unit.aktif)
    const readyActive = activeUnits.filter(isReady)
    const byBrand = new Map()
    for (const unit of activeUnits) {
      const entry = byBrand.get(unit.merek) ?? { brand: unit.merek, ready: 0, sold: 0 }
      entry[isReady(unit) ? 'ready' : 'sold'] += 1
      byBrand.set(unit.merek, entry)
    }
    const brands = [...byBrand.values()].sort((a, b) => b.ready + b.sold - (a.ready + a.sold) || a.brand.localeCompare(b.brand))
    return {
      total: units.length,
      ready: readyActive.length,
      sold: activeUnits.length - readyActive.length,
      inactive: units.length - activeUnits.length,
      readyValue: readyActive.reduce((sum, unit) => sum + unit.harga_jual, 0),
      brands,
      maxBrand: Math.max(1, ...brands.map((entry) => entry.ready + entry.sold)),
      recent: [...units].sort((a, b) => unitNumber(b) - unitNumber(a)).slice(0, RECENT_LIMIT),
    }
  }, [units])

  return (
    <>
      <AdminHeader
        title="Dashboard"
        description={`Ringkasan katalog: ${stats.total} unit, ${stats.ready} siap dijual.`}
      />

      <div className="summary-grid">
        <div><span className="summary-icon blue"><Icon name="package" /></span><p>Total Unit<strong>{stats.total}</strong><small>Semua unit yang tercatat</small></p></div>
        <div><span className="summary-icon green"><Icon name="check" /></span><p>Unit Ready<strong>{stats.ready}</strong><small>Unit tersedia untuk dibeli</small></p></div>
        <div><span className="summary-icon red"><Icon name="tag" /></span><p>Unit terjual<strong>{stats.sold}</strong><small>Unit yang sudah terjual</small></p></div>
        <div><span className="summary-icon gray"><Icon name="power" /></span><p>Unit nonaktif<strong>{stats.inactive}</strong><small>Unit tidak tampil di katalog</small></p></div>
      </div>

      <div className="dashboard-grid">
        <section className="admin-table-card">
          <div className="admin-table-head">
            <div>
              <h3>Stok per Merek</h3>
              <p>Unit aktif di katalog · nilai unit ready {rupiah(stats.readyValue)}</p>
            </div>
          </div>
          <ul className="brand-list">
            {stats.brands.map((entry) => (
              <li key={entry.brand}>
                <strong>{entry.brand}</strong>
                <span className="brand-track" aria-hidden="true">
                  <i style={{ width: `${(entry.ready / stats.maxBrand) * 100}%` }} />
                  <b style={{ width: `${(entry.sold / stats.maxBrand) * 100}%` }} />
                </span>
                <small>{entry.ready} ready · {entry.sold} terjual</small>
              </li>
            ))}
            {stats.brands.length === 0 && <li className="table-empty">Belum ada unit aktif.</li>}
          </ul>
          <div className="brand-legend"><span><i className="ready" /> Ready</span><span><i className="sold" /> Terjual</span></div>
        </section>

        <section className="admin-table-card">
          <div className="admin-table-head">
            <div>
              <h3>Unit Terbaru</h3>
              <p>{RECENT_LIMIT} unit dengan kode terakhir</p>
            </div>
          </div>
          <ul className="recent-list">
            {stats.recent.map((unit) => (
              <li key={unit.id_unit}>
                <Link to={`/admin/produk/${unit.id_unit}/edit`} className={unit.aktif ? '' : 'is-hidden'}>
                  <div className="table-product">
                    <UnitImage unit={unit} className="table-thumb" />
                    <span>
                      <strong>{unitName(unit)} {!unit.aktif && <em className="inactive-badge">Nonaktif</em>}</strong>
                      <small>{unit.id_unit} · {rupiah(unit.harga_jual)}</small>
                    </span>
                  </div>
                  <span className={`status inline ${isReady(unit) ? 'ready' : 'sold'}`}><i />{statusLabel(unit)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/admin/produk" className="card-footer-link">Kelola semua produk <Icon name="arrow" size={15} /></Link>
        </section>
      </div>
    </>
  )
}
