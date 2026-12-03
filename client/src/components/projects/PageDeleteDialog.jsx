// Окремо перепитуємо перед каскадним видаленням сторінки.

import { useEffect, useRef } from 'react'

export default function PageDeleteDialog({ page, busy, error, onCancel, onConfirm }) {
  const dialog = useRef(null)

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="version-delete-dialog"
      aria-labelledby="delete-page-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <h2 id="delete-page-title">Видалити сторінку «{page.name}»?</h2>
      <p>
        Сторінку, {page.versions.length === 1 ? 'її єдину версію' : 'усі її версії'}, ключі та
        переклади буде видалено назавжди.
      </p>
      <p className="delete-version-note">Цю дію не можна скасувати.</p>
      {error && (
        <p role="alert" className="message error">
          {error}
        </p>
      )}
      <div className="editor-actions">
        <button
          autoFocus
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={onCancel}
        >
          Скасувати
        </button>
        <button
          type="button"
          className="button delete-version-confirm"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? 'Видалення…' : 'Видалити сторінку'}
        </button>
      </div>
    </dialog>
  )
}
