import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Icon from './Icon.jsx'
import { rupiah, unitWaMessage, waLink } from '../lib/format.js'
import { sendChat } from '../lib/chatApi.js'

const QUICK_QUESTIONS = [
  'Cari laptop untuk kuliah',
  'Laptop budget 6 juta',
  'Laptop untuk programming',
  'Cek ketersediaan laptop',
  'Tanya spesifikasi produk',
]

const MAX_HISTORY = 6  

// Opening messages for the WhatsApp links, so the seller knows where the buyer came from.
const WA_MESSAGE_GENERAL = 'Halo Banda Laptop Second, saya mau tanya tentang laptop yang tersedia.'
const WA_MESSAGE_FROM_CHAT = 'Halo Banda Laptop Second, saya mau tanya lebih lanjut setelah chat dengan asisten AI.'

// The first recommended unit names the laptop; otherwise a general follow-up message.
const sellerMessage = (msg) => (msg.units?.length ? unitWaMessage(msg.units[0]) : WA_MESSAGE_FROM_CHAT)

function formatTime() {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

const TYPE_INTERVAL = 18 
const TYPE_MAX_TICKS = 90 

// Samakan dengan media query layar penuh .chat-window di index.css
const FULLSCREEN_QUERY = '(max-width: 700px), (max-height: 480px)'

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function TypewriterText({ text, onDone, onProgress }) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const step = Math.max(1, Math.ceil(text.length / TYPE_MAX_TICKS))
    const id = setInterval(() => {
      setCount((c) => Math.min(text.length, c + step))
    }, TYPE_INTERVAL)
    return () => clearInterval(id)
  }, [text])

  useEffect(() => {
    onProgress?.()
    if (count >= text.length) onDone()
  }, [count, text.length, onDone, onProgress])

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, count)}
        <span className="typing-caret" />
      </span>
    </>
  )
}

export default function ChatWidget({ open, setOpen, waNumber }) {
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([])
  const [sending, setSending] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [dimensions, setDimensions] = useState(null)
  const bodyRef = useRef(null)

  const scrollToBottom = () => {
    const body = bodyRef.current
    if (body) body.scrollTop = body.scrollHeight
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, sending])

  const submit = async (overrideText) => {
    const text = (typeof overrideText === 'string' ? overrideText : message).trim()
    if (!text || sending) return

    const riwayat = messages
      .filter((m) => m.text && !m.error)
      .slice(-MAX_HISTORY)
      .map((m) => ({ peran: m.sender === 'user' ? 'pembeli' : 'asisten', teks: m.text.slice(0, 2000) }))

    setMessages((prev) => [...prev, { sender: 'user', text, time: formatTime() }])
    setMessage('')
    setSending(true)

    try {
      const res = await sendChat(text, riwayat)
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: res.reply,
          units: res.recommended_units || [],
          needsSeller: Boolean(res.perlu_penjual),
          typing: !prefersReducedMotion(),
          time: formatTime(),
        },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'Maaf, asisten sedang mengalami gangguan. Silakan hubungi penjual via WhatsApp untuk informasi stok terbaru.',
          error: true,
          typing: !prefersReducedMotion(),
          time: formatTime(),
        },
      ])
    } finally {
      setSending(false)
    }
  }

  const finishTyping = (index) => {
    setMessages((prev) => prev.map((m, i) => (i === index && m.typing ? { ...m, typing: false } : m)))
  }

  // Chat menutupi seluruh layar HP, jadi harus ditutup agar halaman unit yang dibuka terlihat.
  const closeIfFullscreen = () => {
    if (window.matchMedia(FULLSCREEN_QUERY).matches) setOpen(false)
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
      <div className="chat-body" ref={bodyRef}>
        <div className="ai-message">
          Halo! Saya asisten virtual Banda Laptop Second. Saya siap membantu menemukan laptop yang sesuai kebutuhan Anda.
          <small>Online</small>
        </div>
        <p className="quick-label">Pertanyaan cepat</p>
        <div className="quick-actions">
          {QUICK_QUESTIONS.map((item) => (
            <button key={item} onClick={() => submit(item)} disabled={sending}>{item}</button>
          ))}
        </div>
        {messages.map((msg, index) => (
          <div
            key={index}
            className={msg.sender === 'user' ? 'user-message' : 'ai-message'}
            style={{ whiteSpace: 'pre-line' }}
          >
            {msg.typing ? <TypewriterText text={msg.text} onDone={() => finishTyping(index)} onProgress={scrollToBottom} /> : msg.text}
            {!msg.typing && msg.units?.length > 0 && (
              <div className="chat-reveal" style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.5rem' }}>
                {msg.units.map((u) => (
                  <Link
                    key={u.id_unit}
                    to={`/unit/${u.id_unit}`}
                    className="chat-unit-link"
                    onClick={closeIfFullscreen}
                    style={{
                      display: 'block',
                      padding: '0.45rem 0.65rem',
                      borderRadius: 8,
                      background: 'rgba(15, 23, 42, 0.06)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      textDecoration: 'none',
                    }}
                  >
                    {u.merek} {u.tipe} · {rupiah(u.harga_jual)}
                  </Link>
                ))}
              </div>
            )}
            {!msg.typing && msg.needsSeller && (
              <a
                className="chat-reveal"
                href={waLink(waNumber, sellerMessage(msg))}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.5rem', fontWeight: 600 }}
              >
                <Icon name="whatsapp" size={15} /> Tanya admin via WhatsApp
              </a>
            )}
            {!msg.typing && <small className="chat-reveal">{msg.time}</small>}
          </div>
        ))}
        {sending && (
          <div className="ai-message typing-bubble" role="status" aria-label="Asisten sedang mengetik">
            <span /><span /><span />
          </div>
        )}
      </div>
      <div className="chat-input">
        <input
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && submit()}
          placeholder="Tanyakan sesuatu tentang laptop..."
          aria-label="Tulis pesan"
          enterKeyHint="send"
          disabled={sending}
        />
        <button onClick={() => submit()} disabled={sending} aria-label="Kirim pesan">
          <Icon name="send" size={18} />
        </button>
      </div>
      <a className="chat-whatsapp" href={waLink(waNumber, WA_MESSAGE_GENERAL)} target="_blank" rel="noreferrer">
        <Icon name="whatsapp" size={17} /> Hubungi Penjual via WhatsApp
      </a>
    </aside>
  )
}
