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
  /** The caller places focus itself after closing (a game puts it back on the board). */
  manualReturnFocus?: boolean
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({ open, onClose, title, children, className, hideClose, manualReturnFocus }: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  // Read through refs: callers pass inline handlers, and re-running the effect would steal focus on every render.
  const onCloseRef = useRef(onClose)
  const manualRef = useRef(manualReturnFocus)
  useEffect(() => {
    onCloseRef.current = onClose
    manualRef.current = manualReturnFocus
  })

  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    // React applies autoFocus before effects run, so the opener is only known if nothing inside has focus yet.
    const active = document.activeElement as HTMLElement | null
    const opener = active && !panel?.contains(active) ? active : null
    const focusables = () => [...(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
    ;(panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel)?.focus({ preventScroll: true })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCloseRef.current) {
        e.stopPropagation() // the page underneath must not also react (Escape pauses a game)
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusables()
      if (!items.length) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const at = document.activeElement
      const outside = !panel?.contains(at)
      if (e.shiftKey && (at === first || at === panel || outside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (at === last || outside)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)

    // Lock scrolling on the root element and keep the scrollbar's space, so nothing behind the dialog moves.
    const root = document.documentElement
    const gutter = window.innerWidth - root.clientWidth
    root.style.overflow = 'hidden'
    if (gutter > 0) root.style.paddingRight = `${gutter}px`
    return () => {
      document.removeEventListener('keydown', onKey)
      root.style.overflow = ''
      root.style.paddingRight = ''
      if (!manualRef.current && opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [open])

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
        className={cn('relative glass-strong rounded-3xl w-full max-w-md max-h-full overflow-y-auto p-6 sm:p-8 animate-pop outline-none', className)}
      >
        {!hideClose && onClose && (
          <button type="button" data-sound="back" className="btn-icon absolute top-3 right-3" onClick={onClose} aria-label="Close">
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
