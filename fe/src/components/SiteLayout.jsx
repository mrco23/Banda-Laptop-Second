import { useState, ViewTransition } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import ChatWidget from './ChatWidget.jsx'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'
import { useUnits } from '../store/UnitsContext.jsx'
import { waLink } from '../lib/format.js'

const NAV_LINKS = [
  { to: '/#beranda', label: 'Beranda', section: 'beranda' },
  { to: '/#katalog', label: 'Katalog Laptop', section: 'katalog' },
  { to: '/#tentang', label: 'Tentang Kami', section: 'tentang' },
]

function activeSection({ pathname, hash }) {
  if (pathname.startsWith('/unit/')) return 'katalog'
  return hash.slice(1) || 'beranda'
}

function Navbar() {
  const location = useLocation()
  const { admin } = useUnits()
  const [menuOpen, setMenuOpen] = useState(false)
  const current = activeSection(location)

  const links = NAV_LINKS.map((link) => (
    <Link key={link.section} to={link.to} className={current === link.section ? 'active' : ''} onClick={() => setMenuOpen(false)}>
      {link.label}
    </Link>
  ))

  return (
    <header className="navbar">
      <div className="nav-inner">
        <Link to="/" aria-label="Banda Laptop Second, ke beranda"><Logo /></Link>
        <nav>{links}</nav>
        <div className="nav-actions">
          <Link className="search-button" to="/#katalog" aria-label="Cari laptop"><Icon name="search" /></Link>
          <Link className="admin-button" to={admin ? '/admin' : '/login'}>
            <Icon name="sliders" size={18} /> {admin ? 'Dashboard' : 'Login Admin'}
          </Link>
          <button className="mobile-menu" onClick={() => setMenuOpen((open) => !open)} aria-label="Menu" aria-expanded={menuOpen}>
            <Icon name={menuOpen ? 'x' : 'menu'} />
          </button>
        </div>
      </div>
      {menuOpen && <nav className="mobile-nav">{links}</nav>}
    </header>
  )
}

function Footer({ waNumber }) {
  return (
    <footer data-reveal>
      <div className="footer-main">
        <div>
          <Logo inverse />
          <p>Solusi mudah untuk menemukan laptop second berkualitas sesuai kebutuhan dan budget Anda.</p>
        </div>
        <div>
          <h4>Navigasi</h4>
          {NAV_LINKS.map((link) => <Link key={link.section} to={link.to}>{link.label}</Link>)}
        </div>
        <div>
          <h4>Hubungi Kami</h4>
          <p>Banda Aceh, Aceh</p>
          <p>Setiap hari, 10.00-23.00 WIB</p>
          <a className="footer-wa" href={waLink(waNumber)} target="_blank" rel="noreferrer">
            <Icon name="whatsapp" size={18} /> Chat via WhatsApp
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Banda Laptop Second. Hak cipta dilindungi.</span>
        <span>Stok & harga dapat berubah sewaktu-waktu.</span>
      </div>
    </footer>
  )
}

export default function SiteLayout() {
  const { waNumber } = useUnits()
  // The chat starts closed; visitors open it from the "Butuh bantuan?" button.
  const [chatOpen, setChatOpen] = useState(false)

  return (
    <div className="site-shell">
      <Navbar />
      {/* Persistent boundary: page changes cross-fade; named elements (unit photo/title) morph between pages. */}
      <ViewTransition>
        <Outlet context={{ openChat: () => setChatOpen(true) }} />
      </ViewTransition>
      <Footer waNumber={waNumber} />
      <ChatWidget open={chatOpen} setOpen={setChatOpen} waNumber={waNumber} />
    </div>
  )
}
