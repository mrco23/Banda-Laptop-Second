import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'

export default function FilterMenu({ label, value, options, onChange, triggerLabel = value, className = '' }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  return (
    <div className={`filter-menu ${className} ${open ? 'open' : ''}`} ref={rootRef}>
      {label && <span className="filter-label">{label}</span>}
      <button
        className="filter-trigger"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{triggerLabel}</span>
        <Icon name="chevron" size={16} />
      </button>
      {open && (
        <div className="filter-popover" role="listbox" aria-label={label}>
          {options.map((option) => {
            const selected = option === value
            return (
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={selected ? 'selected' : ''}
                key={option}
                onClick={() => {
                  onChange(option)
                  setOpen(false)
                }}
              >
                <span>{option}</span>
                {selected && <span className="option-check"><Icon name="check" size={14} /></span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
