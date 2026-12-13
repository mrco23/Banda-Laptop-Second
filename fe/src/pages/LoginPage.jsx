import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Icon from '../components/Icon.jsx'
import Logo from '../components/Logo.jsx'
import { useUnits } from '../store/UnitsContext.jsx'
import { isReady } from '../lib/format.js'
import { Navigate } from 'react-router'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Success card shows its progress bar, then the page fades out before opening the dashboard.
const SUCCESS_DELAY_MS = 900
const LEAVE_DELAY_MS = 250

export default function LoginPage() {
  const navigate = useNavigate()
  const { units, login, admin, loading } = useUnits()
  const [submitting, setSubmitting] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [errors, setErrors] = useState({})
  const [success, setSuccess] = useState(false)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (!success) return undefined
    const leaveTimer = window.setTimeout(() => setLeaving(true), SUCCESS_DELAY_MS)
    const navigateTimer = window.setTimeout(() => navigate('/admin'), SUCCESS_DELAY_MS + LEAVE_DELAY_MS)
    return () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(navigateTimer)
    }
  }, [success, navigate])

  if (!loading && admin && !success) {
  return <Navigate to="/admin" replace />
  }

  const submit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (!EMAIL_PATTERN.test(email)) nextErrors.email = 'Masukkan alamat email yang valid.'
    if (!password.trim()) nextErrors.password = 'Password wajib diisi.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    try {
      await login(email.trim(), password, rememberMe)
      setSuccess(true)
    } catch (err) {
      setErrors({ password: err.message || 'Email atau password salah.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-orb orb-one" />
      <div className="login-orb orb-two" />
      <section className={`login-shell ${leaving ? 'is-leaving' : ''}`}>
        <div className="login-form-side">
          <div className="login-topbar">
            <Link to="/" className="login-logo-link" aria-label="Ke beranda"><Logo /></Link>
            <Link to="/" className="back-home"><Icon name="arrow" size={18} /> Kembali ke Beranda</Link>
          </div>
          <div className="login-form-wrap">
            <div className="login-heading">
              <span className="login-eyebrow"><Icon name="shield" size={18} /> AKSES KHUSUS ADMIN</span>
              <h1>Selamat datang kembali</h1>
              <p>Masuk untuk mengelola produk dan informasi katalog Banda Laptop Second.</p>
            </div>
            {success ? (
              <div className="login-success" role="status">
                <span><Icon name="check" size={30} /></span>
                <h2>Login berhasil</h2>
                <p>Mengarahkan Anda ke Dashboard Admin...</p>
                <i />
              </div>
            ) : (
              <form className="login-form" onSubmit={submit} noValidate>
                <label className={errors.email ? 'has-error' : ''}>
                  <span>Email</span>
                  <div className="login-input">
                    <Icon name="mail" size={18} />
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value)
                        setErrors((current) => ({ ...current, email: undefined }))
                      }}
                      placeholder="admin@bandalaptop.com"
                      autoComplete="email"
                    />
                  </div>
                  {errors.email && <small>{errors.email}</small>}
                </label>
                <label className={errors.password ? 'has-error' : ''}>
                  <span>Password</span>
                  <div className="login-input">
                    <Icon name="lock" size={18} />
                    <input
                      type="password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        setErrors((current) => ({ ...current, password: undefined }))
                      }}
                      placeholder="Masukkan password"
                      autoComplete="current-password"
                    />
                  </div>
                  {errors.password && <small>{errors.password}</small>}
                </label>
                <div className="forgot-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(event) => setRememberMe(event.target.checked)}
                    />{' '}
                    <span>Ingat saya</span>
                  </label>
                  {/* <Link to="/login">Lupa password?</Link> */}
                </div>
                <button className="login-submit" type="submit" disabled={submitting}>
                  {submitting ? 'Memproses...' : 'Masuk'} <Icon name="arrow" size={18} />
                </button>
                <p className="admin-note"><Icon name="shield" size={18} /> Halaman ini hanya dapat diakses oleh pengelola Banda Laptop Second.</p>
              </form>
            )}
          </div>
          <p className="login-copyright">© 2026 Banda Laptop Second</p>
        </div>
        <div className="login-visual-side">
          <div className="login-visual-copy">
            <span>KELOLA DENGAN MUDAH</span>
            <h2>Satu dashboard untuk seluruh katalog Anda.</h2>
            <p>Perbarui produk, pantau ketersediaan, dan berikan informasi terbaik untuk pelanggan.</p>
          </div>
          <div className="login-laptop-frame"><img src="/assets/banda-laptop-hero.png" alt="Laptop bisnis Banda Laptop Second" /></div>
          <div className="login-float-card login-float-products">
            <span><Icon name="package" size={18} /></span>
            <p><strong>{units.length} Unit</strong><small>Terkelola dalam katalog</small></p>
          </div>
          <div className="login-float-card login-float-ready">
            <span><Icon name="check" size={18} /></span>
            <p><strong>{units.filter(isReady).length} Laptop Ready</strong><small>Siap ditawarkan</small></p>
          </div>
          <div className="login-visual-trust"><Icon name="shield" size={18} /> Sistem pengelolaan katalog yang aman dan praktis</div>
        </div>
      </section>
    </main>
  )
}
