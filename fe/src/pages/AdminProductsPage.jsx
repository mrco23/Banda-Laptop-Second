import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
const PAGE_SIZES = [10, 20, 50]
const DEFAULT_PAGE_SIZE = 20

// Pagination menampilkan 3 nomor. Semua nomor dirender dalam satu jalur,
// lalu jalurnya digeser (translateX) supaya perpindahan halaman beranimasi.
const VISIBLE_PAGES = 3
const PAGE_SLOT = 38 // lebar tombol (34px) + jarak (4px), harus sama dengan CSS
const windowStart = (current, total) =>
  Math.min(Math.max(1, current - 1), Math.max(1, total - VISIBLE_PAGES + 1))

// Stagger baris tabel: halus dan singkat, jeda maksimal sampai baris ke-10.
const STAGGER_STEP_MS = 22
const STAGGER_MAX_ROWS = 10
const ROW_ENTER = [
  { opacity: 0, transform: 'translateY(4px)' },
  { opacity: 1, transform: 'none' },
]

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
  const { units, loading, toggleActive, toggleStock } = useUnits()
  const [params, setParams] = useSearchParams()
  const searchRef = useRef(null)
  const tableRef = useRef(null)
  const tbodyRef = useRef(null)
  const skipScroll = useRef(true)

  // Input punya state sendiri agar mengetik tetap responsif; URL ikut diperbarui.
  const [query, setQueryState] = useState(() => params.get('q') ?? '')
  const filter = fromParam(STATUS_PARAM, params.get('status'), 'Semua')
  const priceSort = fromParam(SORT_PARAM, params.get('harga'), 'Default')
  const isFiltered = query.trim() !== '' || filter !== 'Semua'
  const sizeParam = Number(params.get('baris'))
  const pageSize = PAGE_SIZES.includes(sizeParam) ? sizeParam : DEFAULT_PAGE_SIZE
  const requestedPage = Math.max(1, Number.parseInt(params.get('hal'), 10) || 1)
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
  // Mengubah pencarian, filter, urutan, atau jumlah baris selalu kembali ke halaman 1.
  const setQuery = (value) => {
    setQueryState(value)
    updateParams({ q: value, hal: '' })
  }
  const setFilter = (name) => updateParams({ status: STATUS_PARAM[name], hal: '' })
  const setPriceSort = (name) => updateParams({ harga: SORT_PARAM[name], hal: '' })
  const setPageSize = (size) => updateParams({ baris: size === DEFAULT_PAGE_SIZE ? '' : String(size), hal: '' })
  const goToPage = (target) => {
    if (target === page) return
    skipScroll.current = false
    updateParams({ hal: target > 1 ? String(target) : '' })
  }

  const clearSearch = () => {
    setQuery('')
    searchRef.current?.focus()
  }
  const resetAll = () => {
    setQueryState('')
    updateParams({ q: '', status: '', hal: '' })
    searchRef.current?.focus()
  }

  const rows = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const filtered = units.filter((unit) => FILTERS[filter](unit) && matchesWords(unit, words))
    const comparePrices = PRICE_SORTS[priceSort]
    return comparePrices ? filtered.sort(comparePrices) : filtered
  }, [units, query, filter, priceSort])

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  // Halaman di URL bisa melebihi jumlah halaman (mis. setelah unit dinonaktifkan).
  const page = Math.min(requestedPage, totalPages)
  const firstIndex = (page - 1) * pageSize
  const pageRows = rows.slice(firstIndex, firstIndex + pageSize)
  const lastIndex = firstIndex + pageRows.length
  const firstVisiblePage = windowStart(page, totalPages)

  // Baris muncul bergantian saat data pertama tampil, saat halaman / jumlah baris
  // berubah, dan saat filter status atau urutan harga diganti. Mengetik di
  // pencarian atau mengubah status satu unit sengaja tidak memicu animasi.
  useLayoutEffect(() => {
    const tbody = tbodyRef.current
    if (loading || !tbody) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const animations = [...tbody.rows].map((row, i) =>
      row.animate(ROW_ENTER, {
        duration: 200,
        delay: Math.min(i, STAGGER_MAX_ROWS) * STAGGER_STEP_MS,
        easing: 'cubic-bezier(.22,1,.36,1)',
        fill: 'backwards',
      }),
    )
    return () => animations.forEach((animation) => animation.cancel())
  }, [loading, page, pageSize, filter, priceSort])

  // Pindah halaman lewat tombol pagination: gulir ke atas tabel.
  useEffect(() => {
    if (skipScroll.current) return
    skipScroll.current = true
    tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [page])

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

      <section className="admin-table-card" ref={tableRef}>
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
                {name} <span className="chip-count">{loading ? '–' : units.filter(test).length}</span>
              </button>
            ))}
          </div>
          <p className="table-count" aria-live="polite">
            {loading
              ? 'Memuat unit…'
              : isFiltered ? <><b>{rows.length}</b> dari {units.length} unit</> : <><b>{units.length}</b> unit</>}
          </p>
        </div>
        <div className="table-wrap">
          <table className="products-table" aria-busy={loading}>
            <thead>
              <tr>
                <th className="col-no" scope="col">No</th>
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
            <tbody ref={tbodyRef}>
              {loading && Array.from({ length: pageSize > 10 ? 10 : pageSize }, (_, i) => (
                <tr key={`skeleton-${i}`} className="skeleton-row" aria-hidden="true">
                  <td className="col-no"><span className="skeleton sk-no" /></td>
                  <td>
                    <div className="table-product">
                      <span className="skeleton sk-thumb" />
                      <span className="sk-lines"><span className="skeleton sk-name" /><span className="skeleton sk-meta" /></span>
                    </div>
                  </td>
                  <td><span className="skeleton sk-short" /></td>
                  <td><span className="skeleton sk-price" /></td>
                  <td><span className="skeleton sk-short" /></td>
                  <td><span className="skeleton sk-pill" /></td>
                  <td><span className="skeleton sk-switch" /></td>
                  <td><span className="skeleton sk-actions" /></td>
                </tr>
              ))}
              {!loading && pageRows.map((unit, i) => (
                <tr key={unit.id_unit} className={unit.aktif ? '' : 'is-hidden'}>
                  <td className="col-no">{firstIndex + i + 1}</td>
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
          {!loading && rows.length === 0 && (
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
        {!loading && rows.length > 0 && (
          <div className="table-pagination">
            <p className="pagination-range">
              Menampilkan <b>{firstIndex + 1}–{lastIndex}</b> dari {rows.length} unit
            </p>
            <div className="page-size">
              <span id="page-size-label">Baris</span>
              <FilterMenu
                className="page-size-menu"
                label=""
                value={String(pageSize)}
                options={PAGE_SIZES.map(String)}
                onChange={(size) => setPageSize(Number(size))}
              />
            </div>
            {totalPages > 1 && (
              <nav className="pagination" aria-label="Halaman tabel produk">
                <button type="button" className="page-arrow" onClick={() => goToPage(1)} disabled={page === 1} aria-label="Halaman pertama" title="Halaman pertama">
                  <Icon name="chevronsLeft" size={16} />
                </button>
                <button type="button" className="page-arrow" onClick={() => goToPage(page - 1)} disabled={page === 1} aria-label="Halaman sebelumnya" title="Halaman sebelumnya">
                  <Icon name="chevronLeft" size={16} />
                </button>
                <div className="page-window" style={{ '--visible': Math.min(VISIBLE_PAGES, totalPages) }}>
                  <ol className="page-track" style={{ transform: `translateX(-${(firstVisiblePage - 1) * PAGE_SLOT}px)` }}>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((item) => {
                      const visible = item >= firstVisiblePage && item < firstVisiblePage + VISIBLE_PAGES
                      return (
                        <li key={item} aria-hidden={!visible}>
                          <button
                            type="button"
                            className={item === page ? 'active' : ''}
                            aria-current={item === page ? 'page' : undefined}
                            aria-label={`Halaman ${item}`}
                            tabIndex={visible ? 0 : -1}
                            onClick={() => goToPage(item)}
                          >
                            {item}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </div>
                <button type="button" className="page-arrow" onClick={() => goToPage(page + 1)} disabled={page === totalPages} aria-label="Halaman berikutnya" title="Halaman berikutnya">
                  <Icon name="chevronRight" size={16} />
                </button>
                <button type="button" className="page-arrow" onClick={() => goToPage(totalPages)} disabled={page === totalPages} aria-label="Halaman terakhir" title={`Halaman terakhir (${totalPages})`}>
                  <Icon name="chevronsRight" size={16} />
                </button>
              </nav>
            )}
          </div>
        )}
      </section>
    </>
  )
}
