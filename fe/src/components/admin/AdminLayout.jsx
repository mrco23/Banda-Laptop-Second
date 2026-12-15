import { useState } from 'react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'
import Icon from '../Icon.jsx'
import Logo from '../Logo.jsx'
import { useUnits } from '../../store/UnitsContext.jsx'

const NAV_ITEMS = [
  { to: '/admin', end: true, icon: 'dashboard', label: 'Dashboard' },
  { to: '/admin/produk', icon: 'package', label: 'Produk' },
  { to: '/admin/pengaturan', icon: 'settings', label: 'Pengaturan' },
]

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
  const { admin, loading } = useUnits()
  const [collapsed, setCollapsed] = useState(initialCollapsed)

  if (loading) return null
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

  return (
    <div className={`admin-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className="admin-sidebar" aria-label="Navigasi admin">
        <div className="admin-sidebar-top">
          <Logo inverse />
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
        <Outlet />
      </main>
    </div>
  )
}

export function AdminHeader({ kicker, title }) {
  const navigate = useNavigate()
  const { logout } = useUnits()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header>
      <div><span>{kicker}</span><h2>{title}</h2></div>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button type="button" onClick={() => navigate('/')}><Icon name="x" /> Tutup Dashboard</button>
        <button type="button" onClick={handleLogout}><Icon name="arrow" /> Logout</button>
      </div>
    </header>
  )
}
