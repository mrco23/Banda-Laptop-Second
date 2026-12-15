import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { AdminHeader } from '../components/admin/AdminLayout.jsx'
import Icon from '../components/Icon.jsx'
import { nextUnitId, useUnits } from '../store/UnitsContext.jsx'
import { rupiah } from '../lib/format.js'

const RAM_OPTIONS = [4, 8, 16, 32, 64]
const STORAGE_OPTIONS = [128, 256, 512, 1024]
const CONDITION_OPTIONS = ['Sangat Baik', 'Baik', 'Cukup']

const emptyUnit = (id) => ({
  id_unit: id,
  merek: '',
  tipe: '',
  prosesor: '',
  ram_gb: 8,
  penyimpanan_gb: 256,
  ukuran_layar_inci: 14,
  harga_jual: '',
  status_stok: 'ready',
  aktif: true,
  kondisi: null,
  kondisi_ringkas: null,
  foto: [],
})

function validate(form) {
  const errors = {}
  if (!form.merek.trim()) errors.merek = 'Merek wajib diisi.'
  if (!form.tipe.trim()) errors.tipe = 'Tipe wajib diisi.'
  if (!form.prosesor.trim()) errors.prosesor = 'Prosesor wajib diisi.'
  if (!(Number(form.harga_jual) > 0)) errors.harga_jual = 'Harga harus lebih dari 0.'
  if (!(Number(form.ukuran_layar_inci) > 0)) errors.ukuran_layar_inci = 'Ukuran layar tidak valid.'
  return errors
}

function UnitForm({ id }) {
  const navigate = useNavigate()
  const location = useLocation()
  // Kembali ke daftar Produk dengan pencarian & filter terakhir (dikirim lewat state).
  const backTo = location.state?.from?.startsWith('/admin/produk') ? location.state.from : '/admin/produk'
  const trail = [{ label: 'Produk', to: backTo }]
  const { units, saveUnit, deleteUnitImage } = useUnits()
  const existing = id ? units.find((unit) => unit.id_unit === id) : null
  const [form, setForm] = useState(() => existing ?? emptyUnit(nextUnitId(units)))
  const [errors, setErrors] = useState({})
  const [selectedFiles, setSelectedFiles] = useState([])
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [pendingDeleteImageIds, setPendingDeleteImageIds] = useState([])
  const [existingImages, setExistingImages] = useState(() => existing?.images ?? [])

  const removeExistingImage = (imageId) => {
    setExistingImages((current) => current.filter((img) => img.id !== imageId))
    setPendingDeleteImageIds((current) => (current.includes(imageId) ? current : [...current, imageId]))
  }

  const suggestions = useMemo(
    () => ({
      merek: [...new Set(units.map((unit) => unit.merek))].sort(),
      prosesor: [...new Set(units.map((unit) => unit.prosesor))].sort(),
    }),
    [units],
  )

  if (id && !existing) {
    return (
      <>
        <AdminHeader title="Unit tidak ditemukan" trail={trail} />
        <p className="text-sm text-slate-500">
          Unit {id} tidak ada.{' '}
          <Link className="font-semibold text-blue-600" to={backTo}>
            Kembali ke daftar unit
          </Link>
        </p>
      </>
    )
  }

  const set = (field) => (event) => {
    const { type, checked, value } = event.target
    setForm((current) => ({ ...current, [field]: type === 'checkbox' ? checked : value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = validate(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    setSubmitError('')
    try {
      for (const imageId of pendingDeleteImageIds) {
        await deleteUnitImage(form.id_unit, imageId)
      }
      await saveUnit(
        {
          ...form,
          merek: form.merek.trim(),
          tipe: form.tipe.trim(),
          prosesor: form.prosesor.trim(),
          ram_gb: Number(form.ram_gb),
          penyimpanan_gb: Number(form.penyimpanan_gb),
          ukuran_layar_inci: Number(form.ukuran_layar_inci),
          harga_jual: Number(form.harga_jual),
          kondisi: form.kondisi || null,
          kondisi_ringkas: form.kondisi_ringkas?.trim() || null,
        },
        selectedFiles,
      )
      navigate(backTo)
    } catch (err) {
      setSubmitError(err.message || 'Gagal menyimpan unit.')
    } finally {
      setSaving(false)
    }
  }

  const field = (name, label, input, wide = false) => (
    <label className={`${wide ? 'wide' : ''} ${errors[name] ? 'has-error' : ''}`}>
      {label}
      {input}
      {errors[name] && <small className="field-error">{errors[name]}</small>}
    </label>
  )

  return (
    <>
      <AdminHeader
        title={existing ? `Edit ${existing.id_unit}` : 'Tambah Unit Baru'}
        trail={trail}
        description={
          existing
            ? `${existing.merek} ${existing.tipe}`
            : 'Lengkapi spesifikasi, harga, dan foto unit.'
        }
      />
      <form className="product-form page-form" onSubmit={submit} noValidate>
        <div className="form-header">
          <div>
            <span>DATA UNIT · {form.id_unit}</span>
            <h3>{existing ? `${existing.merek} ${existing.tipe}` : 'Unit laptop second'}</h3>
          </div>
        </div>
        <div className="form-grid">
          {field('merek', 'Merek', <input list="merek-options" value={form.merek} onChange={set('merek')} placeholder="Contoh: Lenovo" />)}
          {field('tipe', 'Tipe', <input value={form.tipe} onChange={set('tipe')} placeholder="Contoh: ThinkPad T480" />)}
          {field('prosesor', 'Prosesor', <input list="prosesor-options" value={form.prosesor} onChange={set('prosesor')} placeholder="Contoh: Intel Core i5 Gen 8" />, true)}
          {field('ram_gb', 'RAM', <select value={form.ram_gb} onChange={set('ram_gb')}>{RAM_OPTIONS.map((gb) => <option key={gb} value={gb}>{gb} GB</option>)}</select>)}
          {field('penyimpanan_gb', 'Penyimpanan', <select value={form.penyimpanan_gb} onChange={set('penyimpanan_gb')}>{STORAGE_OPTIONS.map((gb) => <option key={gb} value={gb}>{gb} GB</option>)}</select>)}
          {field('ukuran_layar_inci', 'Ukuran layar (inci)', <input type="number" step="0.1" min="10" max="18" value={form.ukuran_layar_inci} onChange={set('ukuran_layar_inci')} />)}
          {field(
            'harga_jual',
            <>Harga jual {Number(form.harga_jual) > 0 && <em className="field-hint">{rupiah(Number(form.harga_jual))}</em>}</>,
            <input type="number" min="0" step="50000" value={form.harga_jual} onChange={set('harga_jual')} placeholder="5300000" />,
          )}
          {field(
            'kondisi',
            'Kondisi',
            <select value={form.kondisi ?? ''} onChange={set('kondisi')}>
              <option value="">Belum dinilai</option>
              {CONDITION_OPTIONS.map((option) => <option key={option}>{option}</option>)}
            </select>,
          )}
          {field(
            'status_stok',
            'Status ketersediaan',
            <select value={form.status_stok} onChange={set('status_stok')}>
              <option value="ready">Ready</option>
              <option value="sold">Terjual</option>
            </select>,
          )}
          {field(
            'kondisi_ringkas',
            'Catatan kondisi',
            <textarea rows={3} value={form.kondisi_ringkas ?? ''} onChange={set('kondisi_ringkas')} placeholder="Contoh: baterai 85%, lecet halus di bodi, keyboard normal" />,
            true,
          )}
          <label className="wide">
            Foto unit
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
            />
            {selectedFiles.length > 0 && (
              <small className="field-hint">{selectedFiles.length} foto baru siap diunggah.</small>
            )}
            {existingImages.length > 0 && (
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                {existingImages.map((img) => (
                  <div key={img.id} style={{ position: 'relative' }}>
                    <img
                      src={img.image_url}
                      alt={existing.tipe}
                      style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 8 }}
                    />
                    <button
                      type="button"
                      onClick={() => removeExistingImage(img.id)}
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        background: 'rgba(0,0,0,0.7)',
                        color: '#fff',
                        borderRadius: 999,
                        padding: '2px 6px',
                        fontSize: 11,
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            )}
            {submitError && <small className="field-error">{submitError}</small>}
          </label>
          <label className="wide checkbox-row">
            <input type="checkbox" checked={form.aktif} onChange={set('aktif')} />
            <span>Unit aktif — tampil di katalog (matikan untuk menonaktifkan, unit tidak dihapus)</span>
          </label>
        </div>
        <div className="form-actions">
          <button type="button" className="cancel" onClick={() => navigate(backTo)}>Batal</button>
          <button type="submit" className="save" disabled={saving}><Icon name="check" /> {saving ? 'Menyimpan...' : 'Simpan Unit'}</button>
        </div>
        <datalist id="merek-options">{suggestions.merek.map((value) => <option key={value} value={value} />)}</datalist>
        <datalist id="prosesor-options">{suggestions.prosesor.map((value) => <option key={value} value={value} />)}</datalist>
      </form>
    </>
  )
}

export default function AdminUnitFormPage() {
  const { id } = useParams()
  return <UnitForm key={id ?? 'new'} id={id} />
}