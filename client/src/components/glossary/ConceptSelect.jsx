import { useEffect, useRef } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export default function ConceptSelect({ value, options, onChange, disabled }) {
  const label = 'Поняття'
  const dropdown = useRef(null)
  useEffect(() => {
    function closeOutside(event) {
      if (!dropdown.current?.contains(event.target)) dropdown.current?.removeAttribute('open')
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])
  const selected = options.find((item) => item.id === value)
  return (
    <details
      className="glossary-concept-dropdown"
      ref={dropdown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          event.currentTarget.removeAttribute('open')
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          dropdown.current.removeAttribute('open')
          dropdown.current.querySelector('summary').focus()
        }
        if (disabled) return
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          dropdown.current.open = true
          const options = [...dropdown.current.querySelectorAll('.glossary-concept-option')]
          const index = options.indexOf(document.activeElement)
          const next =
            event.key === 'ArrowDown'
              ? (index + 1) % options.length
              : index <= 0
                ? options.length - 1
                : index - 1
          options[next]?.focus()
        }
      }}
    >
      <summary
        aria-label={label}
        aria-disabled={disabled}
        onClick={(event) => {
          if (disabled) event.preventDefault()
        }}
      >
        <span>{selected?.label ?? '-'}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="glossary-concept-menu" role="group" aria-label={label}>
        {options.map((item) => (
          <button
            className={`glossary-concept-option${item.id === value ? ' selected' : ''}`}
            key={item.id}
            type="button"
            disabled={disabled}
            aria-pressed={item.id === value}
            onClick={() => {
              onChange(item.id)
              dropdown.current.removeAttribute('open')
              dropdown.current.querySelector('summary').focus()
            }}
          >
            <span>{item.label}</span>
            {item.id === value && <Check size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </details>
  )
}
