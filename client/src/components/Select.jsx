import { Children, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'
import '../styles/Select.css'

export default function Select({ children, value, onChange, disabled, required, ...props }) {
  const options = Children.toArray(children).filter(Boolean)
  const current = options.find((item) => String(item.props.value) === String(value)) ?? options[0]
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({})
  const trigger = useRef(null)
  const menu = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (event) => {
      if (!trigger.current?.contains(event.target) && !menu.current?.contains(event.target))
        setOpen(false)
    }
    const dismiss = () => setOpen(false)
    document.addEventListener('pointerdown', close)
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    menu.current?.querySelector('[aria-selected="true"]')?.focus()
    return () => {
      document.removeEventListener('pointerdown', close)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [open])
  function show() {
    const rect = trigger.current.getBoundingClientRect()
    const below = window.innerHeight - rect.bottom
    setPosition({
      left: Math.min(rect.left, window.innerWidth - rect.width - 8),
      width: rect.width,
      ...(below >= 200
        ? { top: rect.bottom + 6, maxHeight: Math.min(260, below - 14) }
        : { bottom: window.innerHeight - rect.top + 6, maxHeight: Math.min(260, rect.top - 14) })
    })
    setOpen(true)
  }
  function keys(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      trigger.current.focus()
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      if (!open) {
        show()
        return
      }
      const items = [...menu.current.querySelectorAll('button:not(:disabled)')]
      const index = items.indexOf(document.activeElement)
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[next]?.focus()
    }
    if (event.key === 'Tab') setOpen(false)
    if (event.key.length === 1 && event.key !== ' ') {
      const items = [...(menu.current?.querySelectorAll('button:not(:disabled)') ?? [])]
      items
        .find((item) =>
          item.textContent.toLocaleLowerCase().startsWith(event.key.toLocaleLowerCase())
        )
        ?.focus()
    }
  }
  return (
    <>
      <button
        {...props}
        ref={trigger}
        type="button"
        className={'app-select ' + (props.className ?? '')}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={required}
        onKeyDown={keys}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span>{current?.props.children}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open &&
        !disabled &&
        createPortal(
          <div
            ref={menu}
            className="app-select-menu"
            style={position}
            role="listbox"
            aria-label={props['aria-label']}
            onKeyDown={keys}
          >
            {options.map((item, index) => (
              <button
                type="button"
                role="option"
                key={item.key ?? index}
                aria-selected={item === current}
                disabled={item.props.disabled}
                onClick={() => {
                  onChange?.({ target: { value: String(item.props.value ?? '') } })
                  setOpen(false)
                  trigger.current.focus()
                }}
              >
                <span>{item.props.children}</span>
                {item === current && <Check size={16} aria-hidden="true" />}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  )
}
