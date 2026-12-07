import { useState } from 'react'
import { AdminHeader } from '../components/admin/AdminLayout.jsx'
import Icon from '../components/Icon.jsx'
import { useUnits } from '../store/UnitsContext.jsx'
import { waLink } from '../lib/format.js'

const WA_PATTERN = /^62\d{8,13}$/

export default function AdminSettingsPage() {
  const { waNumber, setWaNumber, resetData } = useUnits()
  const [value, setValue] = useState(waNumber)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const submit = (event) => {
    event.preventDefault()
    const normalized = value.replace(/[\s+-]/g, '').replace(/^0/, '62')
    if (!WA_PATTERN.test(normalized)) {
      setError('Gunakan format 62 diikuti nomor, contoh 6281234567890.')
      return
    }
    setWaNumber(normalized)
    setValue(normalized)
    setSaved(true)
  }

  const confirmReset = () => {
    if (window.confirm('Kembalikan semua data unit dan nomor WhatsApp ke data awal dari dataset? Perubahan admin di browser ini akan hilang.')) {
      resetData()
      window.location.reload()
    }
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
        <form className="settings-form" onSubmit={submit} noValidate>
          <label className={error ? 'has-error' : ''}>
            Nomor WhatsApp
            <div className="login-input">
              <Icon name="whatsapp" size={18} />
              <input
                inputMode="tel"
                value={value}
                onChange={(event) => {
                  setValue(event.target.value)
                  setError('')
                  setSaved(false)
                }}
                placeholder="6281234567890"
              />
            </div>
            {error && <small className="field-error">{error}</small>}
            {saved && <small className="field-success">Nomor tersimpan.</small>}
          </label>
          <div className="settings-actions">
            <a className="cancel" href={waLink(waNumber)} target="_blank" rel="noreferrer">Uji tautan</a>
            <button type="submit" className="save"><Icon name="check" /> Simpan</button>
          </div>
        </form>
      </section>

      <section className="admin-table-card settings-card">
        <div className="admin-table-head">
          <div>
            <h3>Data prototipe</h3>
            <p>Selama backend belum tersedia, perubahan admin disimpan di browser ini saja.</p>
          </div>
          <button className="danger-outline" onClick={confirmReset}><Icon name="refresh" /> Reset ke dataset</button>
        </div>
      </section>
    </>
  )
}
