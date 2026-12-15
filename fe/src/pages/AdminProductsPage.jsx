import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AdminHeader } from '../components/admin/AdminLayout.jsx'
import FilterMenu from '../components/FilterMenu.jsx'
import Icon from '../components/Icon.jsx'
import UnitImage from '../components/UnitImage.jsx'
import { useUnits } from '../store/UnitsContext.jsx'
import { isReady, rupiah, statusLabel, unitName } from '../lib/format.js'

const FILTERS = {
  Semua: () => true,
  Ready: (unit) => isReady(unit),
  Terjual: (unit) => !isReady(unit),
  Nonaktif: (unit) => !unit.aktif,
}

const PRICE_SORTS = {
  Default: null,
  'Harga terendah ke tertinggi': (a, b) => a.harga_jual - b.harga_jual,
  'Harga tertinggi ke terendah': (a, b) => b.harga_jual - a.harga_jual,
}

export default function AdminProductsPage() {
  const navigate = useNavigate()
  const { units, toggleActive, toggleStock } = useUnits()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('Semua')
  const [priceSort, setPriceSort] = useState('Default')

  const rows = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    const filtered = units.filter(
      (unit) => FILTERS[filter](unit) && `${unitName(unit)} ${unit.prosesor} ${unit.id_unit}`.toLowerCase().includes(keyword),
    )
    const comparePrices = PRICE_SORTS[priceSort]
    return comparePrices ? filtered.sort(comparePrices) : filtered
  }, [units, query, filter, priceSort])

  return (
    <>
      <AdminHeader kicker="Panel Pengelolaan" title="Produk" />

      <section className="admin-table-card">
        <div className="admin-table-head">
          <div>
            <h3>Daftar Unit Laptop</h3>
            <p>Klik status untuk menandai Ready/Terjual. Matikan "Aktif" untuk menonaktifkan unit — unit nonaktif tidak tampil di katalog dan bisa diaktifkan lagi kapan saja.</p>
          </div>
          <button onClick={() => navigate('/admin/produk/baru')}><Icon name="plus" /> Tambah Unit</button>
        </div>
        <div className="table-toolbar">
          <div className="table-search">
            <Icon name="search" size={24} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari unit, prosesor, atau kode..." aria-label="Cari unit" />
          </div>
          <div className="filter-chips" role="group" aria-label="Filter unit">
            {Object.entries(FILTERS).map(([name, test]) => (
              <button key={name} className={filter === name ? 'active' : ''} aria-pressed={filter === name} onClick={() => setFilter(name)}>
                {name} <span className="chip-count">{units.filter(test).length}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Unit</th><th>Merek</th>
                <th className="price-sort-header">
                  <FilterMenu
                    label=""
                    triggerLabel="Harga"
                    value={priceSort}
                    options={Object.keys(PRICE_SORTS)}
                    onChange={setPriceSort}
                  />
                </th>
                <th>Kondisi</th><th>Status</th><th>Aktif</th><th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((unit) => (
                <tr key={unit.id_unit} className={unit.aktif ? '' : 'is-hidden'}>
                  <td>
                    <div className="table-product">
                      <UnitImage unit={unit} className="table-thumb" />
                      <span>
                        <strong>{unitName(unit)} {!unit.aktif && <em className="inactive-badge">Nonaktif</em>}</strong>
                        <small>{unit.id_unit} · {unit.prosesor}</small>
                      </span>
                    </div>
                  </td>
                  <td>{unit.merek}</td>
                  <td className="price-cell">{rupiah(unit.harga_jual)}</td>
                  <td>{unit.kondisi ?? '—'}</td>
                  <td>
                    <button
                      className={`status inline status-toggle ${isReady(unit) ? 'ready' : 'sold'}`}
                      onClick={() => toggleStock(unit.id_unit)}
                      title={isReady(unit) ? 'Tandai sebagai Terjual' : 'Tandai sebagai Ready'}
                    >
                      <i />{statusLabel(unit)}
                    </button>
                  </td>
                  <td>
                    <button
                      className="switch"
                      role="switch"
                      aria-checked={unit.aktif}
                      aria-label={`${unit.aktif ? 'Nonaktifkan' : 'Aktifkan'} ${unit.id_unit}`}
                      title={unit.aktif ? 'Nonaktifkan unit (sembunyikan dari katalog)' : 'Aktifkan unit (tampilkan di katalog)'}
                      onClick={() => toggleActive(unit.id_unit)}
                    />
                  </td>
                  <td>
                    <div className="table-actions">
                      {unit.aktif ? (
                        <Link to={`/unit/${unit.id_unit}`} title="Lihat di katalog" target="_blank"><Icon name="eye" size={17} /></Link>
                      ) : (
                        <span className="is-disabled" title="Unit nonaktif tidak tampil di katalog"><Icon name="eyeOff" size={17} /></span>
                      )}
                      <Link to={`/admin/produk/${unit.id_unit}/edit`} title="Edit"><Icon name="edit" size={17} /></Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="table-empty">Tidak ada unit yang cocok.</p>}
        </div>
      </section>
    </>
  )
}
