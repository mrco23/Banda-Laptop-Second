import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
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

// Nilai di URL (?q=&status=&harga=) supaya pencarian tetap ada setelah edit unit.
const STATUS_PARAM = { Ready: 'ready', Terjual: 'terjual', Nonaktif: 'nonaktif' }
const SORT_PARAM = { 'Harga terendah ke tertinggi': 'naik', 'Harga tertinggi ke terendah': 'turun' }
const fromParam = (map, value, fallback) =>
  Object.keys(map).find((key) => map[key] === value) ?? fallback

// Semua kata harus muncul, urutan bebas: "t480 lenovo" cocok dengan "Lenovo ThinkPad T480".
const matchesWords = (unit, words) => {
  const text = `${unitName(unit)} ${unit.prosesor} ${unit.id_unit}`.toLowerCase()
  return words.every((word) => text.includes(word))
}

export default function AdminProductsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { units, toggleActive, toggleStock } = useUnits()
  const [params, setParams] = useSearchParams()
  const searchRef = useRef(null)

  // Input punya state sendiri agar mengetik tetap responsif; URL ikut diperbarui.
  const [query, setQueryState] = useState(() => params.get('q') ?? '')
  const filter = fromParam(STATUS_PARAM, params.get('status'), 'Semua')
  const priceSort = fromParam(SORT_PARAM, params.get('harga'), 'Default')
  const isFiltered = query.trim() !== '' || filter !== 'Semua'
  // Halaman form kembali ke daftar dengan pencarian & filter yang sama.
  const backState = { from: location.pathname + location.search }

  const updateParams = (changes) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }
  const setQuery = (value) => {
    setQueryState(value)
    updateParams({ q: value })
  }
  const setFilter = (name) => updateParams({ status: STATUS_PARAM[name] })
  const setPriceSort = (name) => updateParams({ harga: SORT_PARAM[name] })

  const clearSearch = () => {
    setQuery('')
    searchRef.current?.focus()
  }
  const resetAll = () => {
    setQueryState('')
    updateParams({ q: '', status: '' })
    searchRef.current?.focus()
  }

  const rows = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const filtered = units.filter((unit) => FILTERS[filter](unit) && matchesWords(unit, words))
    const comparePrices = PRICE_SORTS[priceSort]
    return comparePrices ? filtered.sort(comparePrices) : filtered
  }, [units, query, filter, priceSort])

  return (
    <>
      <AdminHeader
        title="Produk"
        description="Kelola unit, status stok, dan tampilan unit di katalog."
        actions={
          <button type="button" className="primary" onClick={() => navigate('/admin/produk/baru', { state: backState })} aria-label="Tambah Unit" title="Tambah Unit">
            <Icon name="plus" /> Tambah Unit
          </button>
        }
      />

      <section className="admin-table-card">
        <div className="admin-table-head">
          <div>
            <h3>Daftar Unit Laptop</h3>
            <p>Klik status untuk menandai Ready/Terjual. Matikan "Aktif" untuk menonaktifkan unit — unit nonaktif tidak tampil di katalog dan bisa diaktifkan lagi kapan saja.</p>
          </div>
        </div>
        <div className="table-toolbar">
          <div className="table-search">
            <Icon name="search" size={18} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && query) {
                  event.preventDefault()
                  setQuery('')
                }
              }}
              placeholder="Cari merek, tipe, atau kode"
              aria-label="Cari unit"
            />
            {query && (
              <button type="button" className="search-clear" onClick={clearSearch} aria-label="Hapus pencarian" title="Hapus pencarian (Esc)">
                <Icon name="x" size={14} />
              </button>
            )}
          </div>
          <div className="filter-chips" role="group" aria-label="Filter unit">
            {Object.entries(FILTERS).map(([name, test]) => (
              <button key={name} className={filter === name ? 'active' : ''} aria-pressed={filter === name} onClick={() => setFilter(name)}>
                {name} <span className="chip-count">{units.filter(test).length}</span>
              </button>
            ))}
          </div>
          <p className="table-count" aria-live="polite">
            {isFiltered ? <><b>{rows.length}</b> dari {units.length} unit</> : <><b>{units.length}</b> unit</>}
          </p>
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
                      <Link to={`/admin/produk/${unit.id_unit}/edit`} state={backState} title="Edit"><Icon name="edit" size={17} /></Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="table-empty">
              <Icon name="search" size={22} />
              <p>
                {query.trim()
                  ? <>Tidak ada unit untuk <b>“{query.trim()}”</b>{filter !== 'Semua' && <> dengan status <b>{filter}</b></>}.</>
                  : <>Belum ada unit dengan status <b>{filter}</b>.</>}
              </p>
              {isFiltered && (
                <button type="button" className="cancel" onClick={resetAll}>Reset pencarian &amp; filter</button>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
