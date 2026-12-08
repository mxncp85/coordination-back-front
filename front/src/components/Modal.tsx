import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ModalProps {
  label: string
  onClose: () => void
  maxWidth?: number
  children: ReactNode
}

function Modal({ label, onClose, maxWidth = 680, children }: ModalProps) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="overlay">
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        style={{ maxWidth }}
      >
        {children}
      </div>
    </div>,
    document.body
  )
}

export default Modal
