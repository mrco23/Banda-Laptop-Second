import { useLayoutEffect, useState, ViewTransition } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import Icon from '../components/Icon.jsx'
import ProductCard from '../components/ProductCard.jsx'
import UnitImage from '../components/UnitImage.jsx'
import { unitPhotoTransitionName, unitTitleTransitionName } from '../lib/transitionNames.js'
import { useUnits } from '../store/UnitsContext.jsx'
import { isReady, rupiah, statusLabel, unitName, unitWaMessage, waLink } from '../lib/format.js'
import { useReveal } from '../lib/useReveal.js'

const SIMILAR_COUNT = 3

function similarUnits(unit, units) {
  return units
    .filter((other) => other.id_unit !== unit.id_unit)
    .sort(
      (a, b) =>
        Number(isReady(b)) - Number(isReady(a)) ||
        Number(b.merek === unit.merek) - Number(a.merek === unit.merek) ||
        Math.abs(a.harga_jual - unit.harga_jual) - Math.abs(b.harga_jual - unit.harga_jual),
    )
    .slice(0, SIMILAR_COUNT)
}

export default function UnitDetailPage() {
  const { id } = useParams()
  const { publicUnits, waNumber } = useUnits()
  const { openChat } = useOutletContext()
  const unit = publicUnits.find((item) => item.id_unit === id)
  // Remember which unit the selected photo belongs to, so it resets when the unit changes.
  // `prev` is the photo sliding out and `dir` the slide direction (1 = next, -1 = previous).
  const [photo, setPhoto] = useState({ id, index: 0, prev: null, dir: 1 })
  const { index: photoIndex, prev: prevPhoto, dir: photoDir } = photo.id === id ? photo : { index: 0, prev: null, dir: 1 }
  const setPhotoIndex = (index) => {
    if (index === photoIndex) return
    setPhoto({ id, index, prev: photoIndex, dir: index > photoIndex ? 1 : -1 })
  }
  const clearPrevPhoto = () => setPhoto((current) => ({ ...current, prev: null }))

  useReveal([id])

  // Layout effect + instant: the page must already be at the top when the view transition
  // snapshots it, otherwise the shared photo morphs toward the old scroll position.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [id])

  if (!unit) {
    return (
      <main className="unit-page">
        <div className="empty-state">
          <Icon name="search" size={30} />
          <h3>Unit tidak ditemukan</h3>
          <p>Unit dengan kode {id} tidak ada atau sedang tidak ditampilkan.</p>
          <Link to="/#katalog" className="detail-button mx-auto mt-4 w-fit">Kembali ke Katalog <Icon name="arrow" size={16} /></Link>
        </div>
      </main>
    )
  }

  const ready = isReady(unit)
  const specs = [
    { icon: 'cpu', label: 'Prosesor', value: unit.prosesor },
    { icon: 'memory', label: 'RAM', value: `${unit.ram_gb} GB` },
    { icon: 'storage', label: 'Penyimpanan', value: `${unit.penyimpanan_gb} GB` },
    { icon: 'screen', label: 'Layar', value: `${unit.ukuran_layar_inci} inci` },
    { icon: 'laptop', label: 'Merek', value: unit.merek },
    { icon: 'tag', label: 'Kode Unit', value: unit.id_unit },
  ]

  return (
    <main className="unit-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Beranda</Link>
        <span>/</span>
        <Link to="/#katalog">Katalog Laptop</Link>
        <span>/</span>
        <strong>{unitName(unit)}</strong>
      </nav>

      <article className={`detail-modal unit-detail ${ready ? '' : 'is-sold'}`}>
        <div className="detail-visual">
          {/* Shared element with the catalog card's photo. key: a new unit (via "Unit Serupa") remounts it so React pairs it with that card. */}
          <ViewTransition key={unit.id_unit} name={unitPhotoTransitionName(unit.id_unit)} share="unit-photo">
            <div className="detail-image" style={{ '--dir': photoDir }}>
              {/* Directional slide: the old photo leaves toward one side while the new one enters from the other. */}
              {prevPhoto !== null && (
                <div key={`out-${prevPhoto}-${photoIndex}`} className="photo-slide is-leaving" onAnimationEnd={clearPrevPhoto}>
                  <UnitImage unit={unit} index={prevPhoto} />
                </div>
              )}
              <div key={`in-${photoIndex}`} className={`photo-slide ${prevPhoto !== null ? 'is-entering' : ''}`}>
                <UnitImage unit={unit} index={photoIndex} />
              </div>
              {!ready && <span className="sold-stamp">Terjual</span>}
            </div>
          </ViewTransition>
          {unit.foto.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {unit.foto.map((src, index) => (
                <button
                  key={src}
                  className={`thumbnail ${index === photoIndex ? '' : 'border-transparent!'}`}
                  onClick={() => setPhotoIndex(index)}
                  aria-label={`Foto ${index + 1}`}
                  aria-pressed={index === photoIndex}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
          <div className="detail-note">
            <Icon name="shield" size={18} />
            <span><strong>Sudah melalui pengecekan</strong>Unit diperiksa sebelum ditampilkan</span>
          </div>
        </div>

        <div className="detail-content">
          <div className="detail-topline">
            <span>{unit.merek} · {unit.id_unit}</span>
            <span className={`status inline ${ready ? 'ready' : 'sold'}`}><i />{statusLabel(unit)}</span>
          </div>
          <ViewTransition key={unit.id_unit} name={unitTitleTransitionName(unit.id_unit)} share="unit-title">
            <h1 className="detail-title">{unitName(unit)}</h1>
          </ViewTransition>
          <p className="detail-price">{rupiah(unit.harga_jual)}</p>
          <div className="condition-row"><span>Kondisi</span><strong>{unit.kondisi ?? 'Belum dinilai'}</strong></div>

          <h4>Spesifikasi lengkap</h4>
          <div className="full-specs">
            {specs.map((spec) => (
              <div key={spec.label}><Icon name={spec.icon} /><span>{spec.label}<em>{spec.value}</em></span></div>
            ))}
          </div>

          <h4>Catatan kondisi</h4>
          <p className="description">
            {unit.kondisi_ringkas ??
              'Unit telah diperiksa sebelum ditampilkan. Tanyakan detail kondisi fisik, kesehatan baterai, dan kelengkapan langsung kepada penjual.'}
          </p>

          {ready ? (
            <div className="modal-actions">
              <button className="ai-button" onClick={openChat}><Icon name="sparkles" /> Tanya AI tentang Unit Ini</button>
              <a className="wa-button" href={waLink(waNumber, unitWaMessage(unit))} target="_blank" rel="noreferrer">
                <Icon name="whatsapp" /> Hubungi via WhatsApp
              </a>
            </div>
          ) : (
            <>
              <div className="sold-notice">
                <Icon name="tag" size={18} />
                <span><strong>Unit ini sudah terjual</strong>Lihat unit serupa yang masih tersedia, atau minta AI mencarikan pilihan lain.</span>
              </div>
              <div className="modal-actions">
                <button className="ai-button" onClick={openChat}><Icon name="sparkles" /> Cari Alternatif dengan AI</button>
                <a className="wa-button" href="#serupa"><Icon name="arrow" /> Lihat Unit Serupa</a>
              </div>
            </>
          )}
        </div>
      </article>

      <section className="similar-section" id="serupa" data-reveal>
        <div className="section-heading">
          <div>
            <span>REKOMENDASI</span>
            <h2>Unit Serupa</h2>
            <p>Pilihan lain dengan merek atau rentang harga yang mirip.</p>
          </div>
        </div>
        <div className="product-grid">
          {similarUnits(unit, publicUnits).map((item) => <ProductCard key={item.id_unit} unit={item} />)}
        </div>
      </section>
    </main>
  )
}
