import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Icon from '../components/Icon.jsx'
import Logo from '../components/Logo.jsx'
import RollingNumber from '../components/RollingNumber.jsx'
import { useUnits } from '../store/UnitsContext.jsx'
import { isReady } from '../lib/format.js'
import { Navigate } from 'react-router'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const SUCCESS_DELAY_MS = 900
const LEAVE_DELAY_MS = 250
// Stat cards pop in at ~0.9s (see .login-float-card in index.css); numbers roll once they are visible.
const STAT_ROLL_DELAY_MS = 1100

const SHAKE_KEYFRAMES = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-8px)' },
  { transform: 'translateX(7px)' },
  { transform: 'translateX(-5px)' },
  { transform: 'translateX(3px)' },
  { transform: 'translateX(0)' },
]

const isPlainClick = (event) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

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
  const [goingHome, setGoingHome] = useState(false)
  const [shakeCount, setShakeCount] = useState(0)
  const formRef = useRef(null)

  // Error shake: replays on every failed attempt, even when the message stays the same.
  useEffect(() => {
    if (!shakeCount || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    formRef.current
      ?.querySelectorAll('.has-error .login-input')
      .forEach((element) => element.animate(SHAKE_KEYFRAMES, { duration: 420, easing: 'ease-in-out' }))
  }, [shakeCount])

  // "Kembali ke Beranda": show the loading state and fade the card out before leaving.
  useEffect(() => {
    if (!goingHome) return undefined
    const timer = window.setTimeout(() => navigate('/'), LEAVE_DELAY_MS + 100)
    return () => window.clearTimeout(timer)
  }, [goingHome, navigate])

  const goHome = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    setGoingHome(true)
    setLeaving(true)
  }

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
    if (Object.keys(nextErrors).length) {
      setShakeCount((count) => count + 1)
      return
    }

    setSubmitting(true)
    try {
      await login(email.trim(), password, rememberMe)
      setSuccess(true)
    } catch (err) {
      setErrors({ password: err.message || 'Email atau password salah.' })
      setShakeCount((count) => count + 1)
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
            <Link to="/" className={`back-home ${goingHome ? 'is-loading' : ''}`} onClick={goHome} aria-busy={goingHome}>
              {goingHome ? <span className="btn-spinner" aria-hidden="true" /> : <Icon name="arrow" size={18} />} Kembali ke Beranda
            </Link>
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
              <form className="login-form" onSubmit={submit} noValidate ref={formRef}>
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
                <button className={`login-submit ${submitting ? 'is-loading' : ''}`} type="submit" disabled={submitting} aria-busy={submitting}>
                  {/* key: label and icon fade in again whenever the loading state flips */}
                  <span key={submitting ? 'busy' : 'idle'} className="btn-swap">
                    {submitting ? 'Memproses...' : 'Masuk'}
                    {submitting ? <span className="btn-spinner" aria-hidden="true" /> : <Icon name="arrow" size={18} />}
                  </span>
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
            <p><strong><RollingNumber value={units.length} startDelay={STAT_ROLL_DELAY_MS} /> Unit</strong><small>Terkelola dalam katalog</small></p>
          </div>
          <div className="login-float-card login-float-ready">
            <span><Icon name="check" size={18} /></span>
            <p><strong><RollingNumber value={units.filter(isReady).length} startDelay={STAT_ROLL_DELAY_MS + 150} /> Laptop Ready</strong><small>Siap ditawarkan</small></p>
          </div>
          <div className="login-visual-trust"><Icon name="shield" size={18} /> Sistem pengelolaan katalog yang aman dan praktis</div>
        </div>
      </section>
    </main>
  )
}
