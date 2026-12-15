import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import Icon from '../Icon.jsx'
import Logo from '../Logo.jsx'
import { useUnits } from '../../store/UnitsContext.jsx'

const NAV_ITEMS = [
  { to: '/admin', end: true, icon: 'dashboard', label: 'Dashboard' },
  { to: '/admin/produk', icon: 'package', label: 'Produk' },
  { to: '/admin/pengaturan', icon: 'settings', label: 'Pengaturan' },
]

// Halaman yang menampilkan skeleton-nya sendiri saat data dimuat.
const PAGES_WITH_OWN_LOADING = new Set(['/admin/produk', '/admin/pengaturan'])

const COLLAPSED_KEY = 'banda-laptop-second:sidebar-collapsed'
const MOBILE_QUERY = '(max-width: 700px)'

const isMobile = () => window.matchMedia(MOBILE_QUERY).matches

// On phones the sidebar starts as an icon rail and opens over the content;
// on larger screens the last choice is remembered.
function initialCollapsed() {
  if (isMobile()) return true
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

export default function AdminLayout() {
  const { admin, loading, authChecking, authError, retryAuth, logout } = useUnits()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(initialCollapsed)

  // Selama token dicek: tampilkan kerangka panel admin, bukan layar kosong.
  if (authChecking) {
    return (
      <div className={`admin-shell admin-shell-loading ${collapsed ? 'sidebar-collapsed' : ''}`}>
        <aside className="admin-sidebar" aria-hidden="true" />
        <main className="admin-main"><AdminPageSkeleton /></main>
      </div>
    )
  }
  if (!admin && authError) {
    return (
      <div className="admin-offline" role="alert">
        <Icon name="refresh" size={26} />
        <h1>Server tidak dapat dihubungi</h1>
        <p>Sesi admin Anda masih tersimpan. Pastikan backend berjalan, lalu coba lagi.</p>
        <button type="button" className="save" onClick={retryAuth}>
          <Icon name="refresh" size={16} /> Coba lagi
        </button>
      </div>
    )
  }
  if (!admin) return <Navigate to="/login" replace />

  const toggleSidebar = () => {
    const next = !collapsed
    setCollapsed(next)
    if (isMobile()) return
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0')
    } catch {
      // Storage unavailable: the choice just won't be remembered.
    }
  }

  const closeOnMobile = () => {
    if (isMobile()) setCollapsed(true)
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className={`admin-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className="admin-sidebar" aria-label="Navigasi admin">
        <div className="admin-sidebar-top">
          <Link to="/" className="admin-logo-link" aria-label="Ke beranda Banda Laptop Second" title="Ke beranda">
            <Logo inverse />
          </Link>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
            title={collapsed ? 'Buka sidebar' : 'Tutup sidebar'}
          >
            <Icon name={collapsed ? 'panelOpen' : 'panelClose'} size={18} />
          </button>
        </div>
        <nav>
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} title={item.label} onClick={closeOnMobile}>
              <Icon name={item.icon} /> <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <button type="button" className="sidebar-logout" onClick={handleLogout} title="Keluar dari panel admin">
          <Icon name="power" /> <span className="nav-label">Keluar</span>
        </button>
        <div className="admin-user">
          <div>BL</div>
          <span>
            <strong>Admin Toko</strong>
            <small>{admin.email || 'Pengelola produk'}</small>
          </span>
        </div>
      </aside>
      <button type="button" className="sidebar-backdrop" aria-label="Tutup sidebar" tabIndex={-1} onClick={() => setCollapsed(true)} />
      <main className="admin-main">
        {loading && !PAGES_WITH_OWN_LOADING.has(pathname) ? <AdminPageSkeleton /> : <Outlet />}
      </main>
    </div>
  )
}

// Kerangka abu-abu untuk halaman yang belum punya skeleton sendiri
// (Dashboard, Form Unit) selama data pertama dimuat.
function AdminPageSkeleton() {
  return (
    <div className="admin-page-skeleton" aria-busy="true" aria-label="Memuat data">
      <span className="skeleton sk-crumb" />
      <span className="skeleton sk-title" />
      <span className="skeleton sk-text" />
      <div className="sk-cards">
        {[0, 1, 2, 3].map((key) => <span key={key} className="skeleton sk-card" />)}
      </div>
      <span className="skeleton sk-panel" />
    </div>
  )
}

// Judul halaman admin.
// - trail: halaman induk di breadcrumb, mis. [{ label: 'Produk', to: '/admin/produk' }]
// - crumb: label halaman ini di breadcrumb (default: title)
// - actions: aksi utama halaman, tampil di kanan judul
export function AdminHeader({ title, description, trail = [], crumb, actions }) {
  useEffect(() => {
    const previous = document.title
    document.title = `${title} · Admin Banda Laptop`
    return () => {
      document.title = previous
    }
  }, [title])

  return (
    <header className="admin-page-header">
      <div className="admin-page-title">
        <nav aria-label="Breadcrumb">
          <ol className="admin-breadcrumb">
            <li><Link to="/admin">Admin</Link></li>
            {trail.map((item) => (
              <li key={item.to}><Link to={item.to}>{item.label}</Link></li>
            ))}
            <li aria-current="page">{crumb ?? title}</li>
          </ol>
        </nav>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="admin-page-actions">{actions}</div>}
    </header>
  )
}
