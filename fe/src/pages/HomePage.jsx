import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router'
import FilterMenu from '../components/FilterMenu.jsx'
import Icon from '../components/Icon.jsx'
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard.jsx'
import RollingNumber from '../components/RollingNumber.jsx'
import { useUnits } from '../store/UnitsContext.jsx'
import { isReady, unitName } from '../lib/format.js'
import { useReveal } from '../lib/useReveal.js'

const PAGE_SIZE = 9
const SKELETON_COUNT = 6
const ALL_BRANDS = 'Semua Merek'
const PRICE_RANGES = {
  'Semua Harga': () => true,
  '< Rp5 juta': (price) => price < 5_000_000,
  'Rp5–6 juta': (price) => price >= 5_000_000 && price < 6_000_000,
  'Rp6–7 juta': (price) => price >= 6_000_000 && price < 7_000_000,
  '≥ Rp7 juta': (price) => price >= 7_000_000,
}
const STATUS_FILTERS = {
  'Semua Status': () => true,
  Ready: (unit) => isReady(unit),
  Terjual: (unit) => !isReady(unit),
}
const SORTS = {
  Rekomendasi: (a, b) => Number(isReady(b)) - Number(isReady(a)),
  'Harga Termurah': (a, b) => a.harga_jual - b.harga_jual,
  'Harga Termahal': (a, b) => b.harga_jual - a.harga_jual,
}

function scrollToSection(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
}

export default function HomePage() {
  const { publicUnits, loading } = useUnits()
  const location = useLocation()
  const [brand, setBrand] = useState(ALL_BRANDS)
  const [price, setPrice] = useState('Semua Harga')
  const [status, setStatus] = useState('Semua Status')
  const [sort, setSort] = useState('Rekomendasi')
  const [query, setQuery] = useState('')
  const [heroQuery, setHeroQuery] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)

  useReveal()

  useEffect(() => {
    if (location.hash) scrollToSection(location.hash.slice(1))
    else window.scrollTo(0, 0)
  }, [location.hash])

  const brands = useMemo(() => [...new Set(publicUnits.map((unit) => unit.merek))].sort(), [publicUnits])
  const readyUnits = publicUnits.filter(isReady)
  const cheapestReady = readyUnits.length ? Math.min(...readyUnits.map((unit) => unit.harga_jual)) : null

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return publicUnits
      .filter(
        (unit) =>
          (brand === ALL_BRANDS || unit.merek === brand) &&
          STATUS_FILTERS[status](unit) &&
          PRICE_RANGES[price](unit.harga_jual) &&
          `${unitName(unit)} ${unit.prosesor} ${unit.id_unit}`.toLowerCase().includes(keyword),
      )
      .sort(SORTS[sort])
  }, [publicUnits, brand, price, status, sort, query])

  const resetting = (setter) => (value) => {
    setter(value)
    setLimit(PAGE_SIZE)
  }

  const submitHeroSearch = (event) => {
    event.preventDefault()
    resetting(setQuery)(heroQuery)
    scrollToSection('katalog')
  }

  return (
    <main>
      {/* No data-reveal here: the hero runs its own staged entrance (see "Hero" in index.css). */}
      <section className="hero" id="beranda">
        <div className="hero-glow" />
        <div className="hero-content">
          <div className="hero-copy">
            <div className="eyebrow"><Icon name="sparkles" size={16} /> Partner laptop second terpercaya</div>
            <h1>Temukan Laptop Second <span>Berkualitas</span> untuk Kebutuhan Anda</h1>
            <p>Pilihan laptop bekas berkualitas dengan harga terjangkau. Temukan laptop yang sesuai dengan kebutuhan dan budget Anda.</p>
            <form className="hero-search" onSubmit={submitHeroSearch}>
              <Icon name="search" />
              <input value={heroQuery} onChange={(event) => setHeroQuery(event.target.value)} placeholder="Cari laptop berdasarkan merek atau tipe..." aria-label="Cari laptop" />
              <button type="submit">Jelajahi Katalog <Icon name="arrow" size={18} /></button>
            </form>
            <div className="hero-benefits">
              <span><b><Icon name="shield" size={18} /></b><em><strong>Kualitas jelas</strong>Unit sudah diperiksa</em></span>
              <span>
                <b><Icon name="wallet" size={18} /></b>
                <em><strong>Harga terjangkau</strong>{cheapestReady ? `Mulai ${Math.floor(cheapestReady / 1_000_000)} jutaan` : 'Sesuai budget'}</em>
              </span>
              <span><b><Icon name="bot" size={18} /></b><em><strong>Asisten AI</strong>Rekomendasi personal</em></span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-image-card"><img src="/assets/banda-laptop-hero.png" alt="Laptop bisnis second berkualitas" /></div>
            <div className="floating-card rating">
              <div className="avatar-stack"><span>BL</span><span><Icon name="check" size={15} /></span></div>
              <p><strong>Unit berkualitas</strong><small>Siap mendukung produktivitasmu</small></p>
            </div>
            <div className="floating-card stock">
              <span><Icon name="package" /></span>
              <p><strong>{readyUnits.length} Laptop Ready</strong><small>Stok diperbarui berkala</small></p>
            </div>
          </div>
        </div>
      </section>

      <section className="catalog-section" id="katalog" data-reveal>
        <div className="section-heading">
          <div>
            <span>KATALOG PILIHAN</span>
            <h2>Katalog Laptop Kami</h2>
            <p>Setiap unit punya kondisi dan harga sendiri. Unit yang sudah terjual tetap ditampilkan sebagai referensi.</p>
          </div>
          <div className="result-count"><strong>{loading ? '…' : <RollingNumber value={filtered.length} />}</strong><span>unit ditemukan</span></div>
        </div>
        <div className="filter-bar">
          <div className="catalog-search">
            <Icon name="search" size={19} />
            <input value={query} onChange={(event) => resetting(setQuery)(event.target.value)} placeholder="Cari nama, tipe, atau prosesor..." aria-label="Cari di katalog" />
          </div>
          <FilterMenu label="Merek" value={brand} options={[ALL_BRANDS, ...brands]} onChange={resetting(setBrand)} />
          <FilterMenu label="Rentang Harga" value={price} options={Object.keys(PRICE_RANGES)} onChange={resetting(setPrice)} />
          <FilterMenu label="Status" value={status} options={Object.keys(STATUS_FILTERS)} onChange={resetting(setStatus)} />
          <FilterMenu label="Urutkan" value={sort} options={Object.keys(SORTS)} onChange={resetting(setSort)} />
        </div>
        <div className="product-grid" aria-busy={loading}>
          {loading ? (
            <>
              <span className="sr-only" role="status">Memuat katalog laptop…</span>
              {Array.from({ length: SKELETON_COUNT }, (_, i) => <ProductCardSkeleton key={i} />)}
            </>
          ) : (
            // Each "load more" batch staggers from the start again.
            filtered.slice(0, limit).map((unit, i) => <ProductCard key={unit.id_unit} unit={unit} index={i % PAGE_SIZE} />)
          )}
        </div>
        {filtered.length > limit && (
          <div className="load-more">
            <button onClick={() => setLimit((current) => current + PAGE_SIZE)}>
              Tampilkan lebih banyak <span>({filtered.length - limit} unit lagi)</span>
            </button>
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="empty-state">
            <Icon name="search" size={30} />
            <h3>Unit tidak ditemukan</h3>
            <p>Coba ubah kata kunci atau filter pencarian Anda.</p>
          </div>
        )}
        <p className="data-note">* Status stok diperbarui oleh admin. Hubungi penjual untuk memastikan ketersediaan unit.</p>
      </section>

      <section className="about-section" id="tentang" data-reveal>
        <div>
          <span className="about-icon"><Icon name="laptop" size={34} /></span>
          <p className="about-kicker">KENAPA BANDA LAPTOP SECOND?</p>
          <h2>Laptop tepat, untuk langkah yang lebih hebat.</h2>
        </div>
        <p>Kami membantu pelajar, profesional, dan pelaku usaha menemukan laptop second berkualitas tanpa harus bingung memilih. Setiap detail unit kami sajikan secara jelas dan transparan, dilengkapi dengan asisten belanja AI yang membantu Anda menemukan rekomendasi paling pas sesuai kebutuhan dan budget.

Kami melayani COD untuk area Banda Aceh dan Aceh Besar agar transaksi bisa dilakukan secara langsung dan lebih meyakinkan, kami juga  mendukung pengiriman ke luar kota via delivery.</p>
        <div className="about-stats">
          <span><strong>{publicUnits.length}+</strong>Unit telah ditawarkan</span>
          <span><strong>{brands.length}</strong>Merek tepercaya</span>
          <span><strong>AI</strong>Asisten personal</span>
        </div>
      </section>
    </main>
  )
}
