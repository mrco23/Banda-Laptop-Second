import { useEffect, useRef, useState } from 'react'
import { AdminHeader } from '../components/admin/AdminLayout.jsx'
import Icon from '../components/Icon.jsx'
import { useUnits } from '../store/UnitsContext.jsx'
import { waLink } from '../lib/format.js'

// Sama dengan aturan backend (be/src/lib/schemas.js): 62 + 8–13 digit.
const WA_PATTERN = /^62\d{8,13}$/
const LOCAL_MIN = 8
const LOCAL_MAX = 13

// Input hanya menyimpan bagian setelah +62. Nomor yang ditempel dalam format
// 0812…, 62812… atau +62 812-… dirapikan otomatis.
function toLocalPart(raw) {
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('62') && digits.length >= 10) digits = digits.slice(2)
  else if (digits.startsWith('0')) digits = digits.slice(1)
  return digits.slice(0, LOCAL_MAX)
}

const localOf = (number) => (number?.startsWith('62') ? number.slice(2) : number ?? '')

// 81234567890 -> "812-3456-7890"
const groupLocal = (local) =>
  [local.slice(0, 3), local.slice(3, 7), local.slice(7)].filter(Boolean).join('-')

const formatWa = (number) => `+62 ${groupLocal(localOf(number))}`

export default function AdminSettingsPage() {
  const { waNumber, setWaNumber, loading } = useUnits()
  const [editing, setEditing] = useState(false)
  const [local, setLocal] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState('')
  const [notice, setNotice] = useState('')
  const inputRef = useRef(null)

  const fullNumber = `62${local}`
  const isValid = WA_PATTERN.test(fullNumber)
  const isChanged = fullNumber !== waNumber
  const canSave = isValid && isChanged && !saving

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const startEdit = () => {
    setLocal(localOf(waNumber))
    setSubmitted(false)
    setApiError('')
    setNotice('')
    setEditing(true)
  }

  const cancelEdit = () => {
    if (saving) return
    setEditing(false)
  }

  const submit = async (event) => {
    event.preventDefault()
    setSubmitted(true)
    if (!isValid || !isChanged || saving) return
    setSaving(true)
    setApiError('')
    try {
      await setWaNumber(fullNumber)
      setEditing(false)
      setNotice('Nomor WhatsApp berhasil diperbarui.')
    } catch (err) {
      setApiError(err.message || 'Gagal menyimpan nomor. Coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  let hint = { tone: '', text: 'Ketik nomor tanpa 0 di depan, contoh 812 3456 7890.' }
  if (apiError) {
    hint = { tone: 'is-error', text: apiError }
  } else if (local && !isValid) {
    hint = {
      tone: submitted ? 'is-error' : '',
      text: `Nomor terlalu pendek: ${local.length} dari minimal ${LOCAL_MIN} digit setelah +62.`,
    }
  } else if (local && !isChanged) {
    hint = { tone: '', text: 'Nomor ini sama dengan nomor yang sedang aktif.' }
  } else if (isValid) {
    hint = { tone: 'is-ok', text: `Format valid: ${formatWa(fullNumber)}. Pembeli akan diarahkan ke nomor ini.` }
  } else if (submitted) {
    hint = { tone: 'is-error', text: 'Nomor WhatsApp wajib diisi.' }
  }

  return (
    <>
      <AdminHeader kicker="Panel Pengelolaan" title="Pengaturan" />
      <section className="admin-table-card settings-card">
        <div className="admin-table-head">
          <div>
            <h3>Nomor WhatsApp Penjual</h3>
            <p>Dipakai oleh tombol WhatsApp di katalog, halaman unit, dan chatbot.</p>
          </div>
        </div>

        {!editing ? (
          <div className="wa-current">
            <span className="wa-current-icon"><Icon name="whatsapp" size={20} /></span>
            <div className="wa-current-text">
              <small>Nomor aktif</small>
              {loading ? (
                <strong className="wa-skeleton" aria-label="Memuat nomor" />
              ) : (
                <strong>{formatWa(waNumber)}</strong>
              )}
            </div>
            <div className="wa-current-actions">
              <a className="cancel" href={waLink(waNumber)} target="_blank" rel="noreferrer">
                <Icon name="send" size={14} /> Uji chat
              </a>
              <button type="button" className="save" onClick={startEdit} disabled={loading}>
                <Icon name="edit" size={14} /> Ubah
              </button>
            </div>
          </div>
        ) : (
          <form
            className="settings-form wa-edit"
            onSubmit={submit}
            onKeyDown={(event) => event.key === 'Escape' && cancelEdit()}
            noValidate
          >
            <label className={hint.tone === 'is-error' ? 'has-error' : ''}>
              Nomor WhatsApp baru
              <div className="login-input wa-input">
                <Icon name="whatsapp" size={18} />
                <span className="wa-prefix">+62</span>
                <input
                  ref={inputRef}
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={local}
                  onChange={(event) => {
                    setLocal(toLocalPart(event.target.value))
                    setApiError('')
                  }}
                  placeholder="81234567890"
                  aria-describedby="wa-hint"
                  aria-invalid={hint.tone === 'is-error'}
                  disabled={saving}
                />
              </div>
              <small id="wa-hint" className={`wa-hint ${hint.tone}`} aria-live="polite">
                {hint.tone === 'is-ok' && <Icon name="check" size={12} />}
                {hint.text}
              </small>
            </label>
            <div className="settings-actions">
              <button type="button" className="cancel" onClick={cancelEdit} disabled={saving}>
                Batal
              </button>
              <button type="submit" className="save" disabled={!canSave}>
                {saving ? (
                  <><span className="btn-spinner" aria-hidden="true" /> Menyimpan…</>
                ) : (
                  <><Icon name="check" /> Simpan</>
                )}
              </button>
            </div>
          </form>
        )}

        {notice && (
          <p className="settings-notice" role="status">
            <Icon name="check" size={14} /> {notice}
          </p>
        )}
      </section>
    </>
  )
}
