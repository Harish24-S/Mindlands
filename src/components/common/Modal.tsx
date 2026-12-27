import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface Props {
  open: boolean
  onClose?: () => void
  title?: string
  children: ReactNode
  className?: string
  /** Hide the close button (e.g. pause menu that must use explicit actions). */
  hideClose?: boolean
}

export function Modal({ open, onClose, title, children, className, hideClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <div className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm animate-[fadeIn_.2s_ease]" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn('relative glass-strong rounded-3xl w-full max-w-md p-6 sm:p-8 animate-pop outline-none', className)}
      >
        {!hideClose && onClose && (
          <button type="button" className="btn-icon absolute top-3 right-3" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        )}
        {title && <h2 className="text-2xl font-bold mb-4 pr-10">{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  )
}
