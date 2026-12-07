import { useState } from 'react'
import Icon from './Icon.jsx'
import { waLink } from '../lib/format.js'

const QUICK_QUESTIONS = [
  'Cari laptop untuk kuliah',
  'Laptop budget 6 juta',
  'Laptop untuk programming',
  'Cek ketersediaan laptop',
  'Tanya spesifikasi produk',
]

// UI only for now: replies are placeholders until the intent model + OpenAI backend is connected.
export default function ChatWidget({ open, setOpen, waNumber }) {
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [dimensions, setDimensions] = useState(null)

  const submit = () => {
    if (message.trim()) {
      setSent(true)
      setMessage('')
    }
  }

  const toggleSize = () => {
    if (expanded) {
      setDimensions(null)
      setExpanded(false)
      return
    }
    setDimensions({
      width: Math.min(560, window.innerWidth * 0.9),
      height: Math.min(760, window.innerHeight * 0.9),
    })
    setExpanded(true)
  }

  const beginResize = (event) => {
    event.preventDefault()
    const chat = event.currentTarget.parentElement
    if (!chat) return
    const startX = event.clientX
    const startY = event.clientY
    const { width: startWidth, height: startHeight } = chat.getBoundingClientRect()
    document.body.classList.add('chat-resizing')

    const resize = (moveEvent) => {
      setDimensions({
        width: Math.min(Math.max(360, startWidth + startX - moveEvent.clientX), window.innerWidth * 0.9),
        height: Math.min(Math.max(575, startHeight + startY - moveEvent.clientY), window.innerHeight * 0.9),
      })
      setExpanded(false)
    }
    const stopResize = () => {
      document.body.classList.remove('chat-resizing')
      window.removeEventListener('pointermove', resize)
      window.removeEventListener('pointerup', stopResize)
    }
    window.addEventListener('pointermove', resize)
    window.addEventListener('pointerup', stopResize, { once: true })
  }

  if (!open) {
    return (
      <button className="chat-fab" onClick={() => setOpen(true)} aria-label="Buka AI Shopping Assistant">
        <span><Icon name="bot" size={27} /></span>
        <div><strong>Butuh bantuan?</strong><small>Tanya AI Assistant</small></div>
        <i />
      </button>
    )
  }

  return (
    <aside
      className={`chat-window ${expanded ? 'chat-expanded' : ''}`}
      style={dimensions ? { width: dimensions.width, height: dimensions.height } : undefined}
    >
      <button className="chat-resize-handle" onPointerDown={beginResize} aria-label="Ubah ukuran jendela chat" title="Tarik untuk mengubah ukuran">
        <span />
      </button>
      <div className="chat-header">
        <div className="bot-avatar"><Icon name="bot" size={24} /></div>
        <div><strong>AI Shopping Assistant</strong><span><i /> Online</span></div>
        <div className="chat-header-actions">
          <button
            className="chat-expand-button"
            onClick={toggleSize}
            aria-label={expanded ? 'Perkecil chat' : 'Perbesar chat'}
            title={expanded ? 'Perkecil' : 'Perbesar'}
          >
            <Icon name={expanded ? 'shrink' : 'expand'} size={17} />
          </button>
          <button onClick={() => setOpen(false)} aria-label="Tutup chat"><Icon name="x" size={19} /></button>
        </div>
      </div>
      <div className="chat-body">
        <div className="ai-message">
          Halo! Saya asisten virtual Banda Laptop Second. Saya siap membantu menemukan laptop yang sesuai kebutuhan Anda.
          <small>10:24</small>
        </div>
        <p className="quick-label">Pertanyaan cepat</p>
        <div className="quick-actions">
          {QUICK_QUESTIONS.map((item) => (
            <button key={item} onClick={() => setMessage(item)}>{item}</button>
          ))}
        </div>
        <div className="user-message">Saya mencari laptop untuk kuliah dengan budget Rp6 juta.<small>10:25</small></div>
        <div className="ai-message">
          Baik! Saya bisa membantu mencari laptop yang sesuai dengan budget Anda. Apakah Anda lebih mengutamakan performa, kapasitas RAM, atau daya tahan baterai?
          <small>10:25</small>
        </div>
        {sent && (
          <div className="ai-message">
            Terima kasih! Fitur chatbot sedang disiapkan. Untuk saat ini, silakan hubungi penjual via WhatsApp untuk informasi stok terbaru.
            <small>Baru saja</small>
          </div>
        )}
      </div>
      <div className="chat-input">
        <input
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && submit()}
          placeholder="Tanyakan sesuatu tentang laptop..."
        />
        <button onClick={submit} aria-label="Kirim pesan"><Icon name="send" size={18} /></button>
      </div>
      <a className="chat-whatsapp" href={waLink(waNumber)} target="_blank" rel="noreferrer">
        <Icon name="whatsapp" size={17} /> Hubungi Penjual via WhatsApp
      </a>
    </aside>
  )
}
