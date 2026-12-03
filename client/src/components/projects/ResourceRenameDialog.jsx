import { useEffect, useRef, useState } from 'react'

export default function ResourceRenameDialog({ target, busy, error, onCancel, onConfirm }) {
  const dialog = useRef(null)
  const input = useRef(null)
  const [name, setName] = useState(target.name)
  const isPage = target.type === 'page'

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    input.current?.select()
    return () => element.close()
  }, [])

  const normalizedName = name.trim()

  return (
    <dialog
      ref={dialog}
      className="version-delete-dialog resource-rename-dialog"
      aria-labelledby="rename-resource-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (normalizedName) onConfirm(normalizedName)
        }}
      >
        <h2 id="rename-resource-title">{isPage ? 'Перейменувати файл' : 'Перейменувати версію'}</h2>
        <label>
          {isPage ? 'Назва файла' : 'Назва версії'}
          <input
            ref={input}
            autoComplete="off"
            disabled={busy}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
        </label>
        <small>{name.length}/100</small>
        {error && (
          <p role="alert" className="message error">
            {error}
          </p>
        )}
        <div className="editor-actions">
          <button className="button secondary" disabled={busy} onClick={onCancel} type="button">
            Скасувати
          </button>
          <button
            className="button primary"
            disabled={busy || !normalizedName || normalizedName === target.name}
            type="submit"
          >
            {busy ? 'Збереження…' : 'Зберегти'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
