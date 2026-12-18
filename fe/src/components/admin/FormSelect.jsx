import { useEffect, useRef, useState } from 'react'
import Icon from '../Icon.jsx'

function OptionList({ id, label, options, value, active, onActive, onSelect }) {
  const listRef = useRef(null)

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    // preventDefault menjaga fokus tetap di trigger, sehingga blur hanya terjadi saat klik di luar
    <ul className="form-options" id={id} role="listbox" aria-label={label} ref={listRef} onMouseDown={(event) => event.preventDefault()}>
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <li
            key={option.value}
            id={`${id}-${index}`}
            role="option"
            aria-selected={selected}
            className={`${selected ? 'selected' : ''} ${index === active ? 'active' : ''}`}
            onMouseMove={() => onActive(index)}
            onClick={() => onSelect(option.value)}
          >
            <span>{option.label}</span>
            {selected && <Icon name="check" size={16} strokeWidth={2.4} />}
          </li>
        )
      })}
    </ul>
  )
}

export function SelectField({ id, label, value, options, onChange }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = `${id}-list`
  const selectedIndex = options.findIndex((option) => option.value === value)

  const show = () => {
    setActive(Math.max(selectedIndex, 0))
    setOpen(true)
  }

  const select = (next) => {
    onChange(next)
    setOpen(false)
  }

  const onKeyDown = (event) => {
    const { key } = event
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault()
        show()
      }
      return
    }

    const last = options.length - 1
    if (key === 'ArrowDown') setActive(Math.min(active + 1, last))
    else if (key === 'ArrowUp') setActive(Math.max(active - 1, 0))
    else if (key === 'Home') setActive(0)
    else if (key === 'End') setActive(last)
    else if (key === 'Enter' || key === ' ') select(options[active].value)
    else if (key === 'Escape') setOpen(false)
    else return
    event.preventDefault()
  }

  return (
    <div className={`form-select ${open ? 'open' : ''}`}>
      <button
        type="button"
        id={id}
        className="form-select-trigger"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={`${id}-label ${id}`}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={(event) => {
          event.currentTarget.focus()
          if (open) setOpen(false)
          else show()
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      >
        <span>{options[selectedIndex]?.label ?? 'Pilih'}</span>
        <Icon name="chevron" size={18} />
      </button>
      {open && (
        <OptionList id={listId} label={label} options={options} value={value} active={active} onActive={setActive} onSelect={select} />
      )}
    </div>
  )
}

// Input teks bebas dengan daftar saran, pengganti <datalist>.
export function SuggestField({ id, label, value, suggestions, onChange, placeholder, invalid, describedBy }) {
  const [open, setOpen] = useState(false)
  const [filtering, setFiltering] = useState(false)
  const [active, setActive] = useState(-1)
  const inputRef = useRef(null)
  const listId = `${id}-list`
  const query = filtering ? value.trim().toLowerCase() : ''
  const options = suggestions
    .filter((item) => item.toLowerCase().includes(query))
    .map((item) => ({ value: item, label: item }))
  const visible = open && options.length > 0

  const showAll = () => {
    setFiltering(false)
    setActive(-1)
    setOpen(true)
  }

  const select = (next) => {
    onChange(next)
    setOpen(false)
  }

  const onKeyDown = (event) => {
    const { key } = event
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      if (!visible) showAll()
      else if (key === 'ArrowDown') setActive(Math.min(active + 1, options.length - 1))
      else setActive(Math.max(active - 1, 0))
    } else if (visible && key === 'Enter' && active >= 0) {
      event.preventDefault()
      select(options[active].value)
    } else if (visible && key === 'Escape') {
      event.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className={`form-select ${visible ? 'open' : ''}`}>
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={listId}
        aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value)
          setFiltering(true)
          setActive(-1)
          setOpen(true)
        }}
        onClick={() => !open && showAll()}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      {suggestions.length > 0 && (
        <button
          type="button"
          className="form-select-toggle"
          tabIndex={-1}
          aria-label={`Tampilkan pilihan ${label}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            inputRef.current.focus()
            if (visible) setOpen(false)
            else showAll()
          }}
        >
          <Icon name="chevron" size={18} />
        </button>
      )}
      {visible && (
        <OptionList id={listId} label={label} options={options} value={value} active={active} onActive={setActive} onSelect={select} />
      )}
    </div>
  )
}
