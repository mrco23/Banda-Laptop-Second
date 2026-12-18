import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { AdminHeader } from '../components/admin/AdminLayout.jsx'
import { SelectField, SuggestField } from '../components/admin/FormSelect.jsx'
import PhotoUploader from '../components/admin/PhotoUploader.jsx'
import Icon from '../components/Icon.jsx'
import { nextUnitId, useUnits } from '../store/UnitsContext.jsx'
import { rupiah } from '../lib/format.js'

const RAM_OPTIONS = [4, 8, 16, 32, 64]
const STORAGE_OPTIONS = [128, 256, 512, 1024]
const CONDITION_OPTIONS = [
  { value: '', label: 'Belum dinilai' },
  ...['Sangat Baik', 'Baik', 'Cukup'].map((grade) => ({ value: grade, label: grade })),
]
const STOCK_OPTIONS = [
  { value: 'ready', label: 'Ready' },
  { value: 'sold', label: 'Terjual' },
]

// Nilai tersimpan di luar daftar standar (mis. RAM 12 GB) tetap ditampilkan sebagai pilihan.
const gbOptions = (sizes, current) =>
  [...new Set([...sizes, current])]
    .filter(Boolean)
    .sort((a, b) => a - b)
    .map((gb) => ({ value: gb, label: `${gb} GB` }))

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
  const backTo = location.state?.from?.startsWith('/admin/produk') ? location.state.from : '/admin/produk'
  const trail = [{ label: 'Produk', to: backTo }]
  const { units, saveUnit, deleteUnitImage } = useUnits()
  const existing = id ? units.find((unit) => unit.id_unit === id) : null
  const [form, setForm] = useState(() => existing ?? emptyUnit(nextUnitId(units)))
  const [errors, setErrors] = useState({})
  const [newPhotos, setNewPhotos] = useState([])
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [removedImageIds, setRemovedImageIds] = useState([])
  const existingImages = existing?.images ?? []

  const toggleRemovedImage = (imageId) =>
    setRemovedImageIds((current) =>
      current.includes(imageId) ? current.filter((item) => item !== imageId) : [...current, imageId],
    )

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

  const change = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const set = (field) => ({ target }) => change(field)(target.type === 'checkbox' ? target.checked : target.value)

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = validate(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSaving(true)
    setSubmitError('')
    try {
      for (const image of existingImages) {
        if (removedImageIds.includes(image.id)) await deleteUnitImage(form.id_unit, image.id)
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
        newPhotos.map((photo) => photo.file),
      )
      navigate(backTo)
    } catch (err) {
      setSubmitError(err.message || 'Gagal menyimpan unit.')
    } finally {
      setSaving(false)
    }
  }

  const controlProps = (name) => ({
    id: `unit-${name}`,
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `unit-${name}-error` : undefined,
  })

  const field = (name, label, control, wide = false) => (
    <div className={`form-field ${wide ? 'wide' : ''} ${errors[name] ? 'has-error' : ''}`}>
      <label className="form-label" id={`unit-${name}-label`} htmlFor={`unit-${name}`}>{label}</label>
      {control}
      {errors[name] && <small className="field-error" id={`unit-${name}-error`}>{errors[name]}</small>}
    </div>
  )

  const textField = (name, label, props, wide) =>
    field(name, label, <input {...controlProps(name)} value={form[name]} onChange={set(name)} {...props} />, wide)

  const selectField = (name, label, options) =>
    field(name, label, <SelectField id={`unit-${name}`} label={label} value={form[name] ?? ''} options={options} onChange={change(name)} />)

  const suggestField = (name, label, placeholder, wide) =>
    field(
      name,
      label,
      <SuggestField
        id={`unit-${name}`}
        label={label}
        value={form[name]}
        suggestions={suggestions[name]}
        onChange={change(name)}
        placeholder={placeholder}
        invalid={Boolean(errors[name])}
        describedBy={errors[name] ? `unit-${name}-error` : undefined}
      />,
      wide,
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
          {suggestField('merek', 'Merek', 'Contoh: Lenovo')}
          {textField('tipe', 'Tipe', { placeholder: 'Contoh: ThinkPad T480' })}
          {suggestField('prosesor', 'Prosesor', 'Contoh: Intel Core i5 Gen 8', true)}
          {selectField('ram_gb', 'RAM', gbOptions(RAM_OPTIONS, form.ram_gb))}
          {selectField('penyimpanan_gb', 'Penyimpanan', gbOptions(STORAGE_OPTIONS, form.penyimpanan_gb))}
          {textField('ukuran_layar_inci', 'Ukuran layar (inci)', { type: 'number', inputMode: 'decimal', step: '0.1', min: '10', max: '18' })}
          {textField(
            'harga_jual',
            <>Harga jual {Number(form.harga_jual) > 0 && <em className="field-hint">{rupiah(Number(form.harga_jual))}</em>}</>,
            { type: 'number', inputMode: 'numeric', min: '0', step: '50000', placeholder: '5300000' },
          )}
          {selectField('kondisi', 'Kondisi', CONDITION_OPTIONS)}
          {selectField('status_stok', 'Status ketersediaan', STOCK_OPTIONS)}
          {field(
            'kondisi_ringkas',
            'Catatan kondisi',
            <textarea {...controlProps('kondisi_ringkas')} rows={3} value={form.kondisi_ringkas ?? ''} onChange={set('kondisi_ringkas')} placeholder="Contoh: baterai 85%, lecet halus di bodi, keyboard normal" />,
            true,
          )}
          <div className="wide">
            <PhotoUploader
              images={existingImages}
              removedIds={removedImageIds}
              onToggleRemoved={toggleRemovedImage}
              photos={newPhotos}
              onPhotosChange={setNewPhotos}
              disabled={saving}
            />
          </div>
          <label className="wide checkbox-row">
            <input type="checkbox" checked={form.aktif} onChange={set('aktif')} />
            <span>Unit aktif — tampil di katalog (matikan untuk menonaktifkan, unit tidak dihapus)</span>
          </label>
          {submitError && <p className="field-error wide" role="alert">{submitError}</p>}
        </div>
        <div className="form-actions">
          <button type="button" className="cancel" onClick={() => navigate(backTo)}>Batal</button>
          <button type="submit" className="save" disabled={saving}><Icon name="check" /> {saving ? 'Menyimpan...' : 'Simpan Unit'}</button>
        </div>
      </form>
    </>
  )
}

export default function AdminUnitFormPage() {
  const { id } = useParams()
  return <UnitForm key={id ?? 'new'} id={id} />
}