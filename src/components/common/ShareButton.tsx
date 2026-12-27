import { useEffect, useRef, useState } from 'react'
import { Check, Download, Share2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { drawShareCard, shareCard, type ShareCardData, type ShareOutcome } from '@/lib/shareCard'

interface Props {
  data: ShareCardData
  label?: string
  className?: string
  size?: 'sm' | 'md'
  /** Show a live preview of the card above the buttons. */
  preview?: boolean
}

/**
 * Share a score card: native share (with the PNG where the browser allows
 * files), otherwise copies text + link and offers the image as a download.
 */
export function ShareButton({ data, label = 'Share card', className, size = 'md', preview = false }: Props) {
  const [state, setState] = useState<ShareOutcome | 'busy' | null>(null)
  const timer = useRef<number | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!preview || !canvasRef.current) return
    let cancelled = false
    const run = async () => {
      try {
        if ('fonts' in document) await (document as Document & { fonts: FontFaceSet }).fonts.ready
      } catch {
        /* ignore */
      }
      if (!cancelled && canvasRef.current) drawShareCard(canvasRef.current, data)
    }
    void run()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview, JSON.stringify(data)])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const flash = (s: ShareOutcome) => {
    setState(s)
    if (timer.current) clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState(null), 2200)
  }

  const onShare = async () => {
    setState('busy')
    flash(await shareCard(data))
  }
  const onDownload = async () => {
    setState('busy')
    flash(await shareCard(data, { download: true }))
  }

  const text =
    state === 'copied'
      ? 'Copied text + link'
      : state === 'shared'
        ? 'Shared'
        : state === 'downloaded'
          ? 'Image saved'
          : state === 'failed'
            ? 'Could not share'
            : state === 'busy'
              ? 'Preparing…'
              : label

  return (
    <div className={cn('inline-flex flex-col gap-2 min-w-0 max-w-full', className)}>
      {preview && (
        <canvas
          ref={canvasRef}
          className="w-full max-w-[420px] rounded-2xl border border-white/10 shadow-[0_20px_60px_-30px_rgba(34,211,238,.6)]"
          style={{ aspectRatio: '1200 / 630' }}
          aria-label="Preview of your share card"
          role="img"
        />
      )}
      <div className="inline-flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onShare}
          disabled={state === 'busy'}
          className={cn(size === 'sm' ? 'btn-secondary text-sm py-2 px-3' : 'btn-secondary')}
          aria-live="polite"
        >
          {state === 'copied' || state === 'shared' ? <Check size={size === 'sm' ? 14 : 18} /> : <Share2 size={size === 'sm' ? 14 : 18} />} {text}
        </button>
        <button
          type="button"
          onClick={onDownload}
          disabled={state === 'busy'}
          className={cn('btn-icon', size === 'sm' && 'size-9')}
          aria-label="Download card image"
          title="Download image"
        >
          <Download size={size === 'sm' ? 14 : 18} />
        </button>
      </div>
    </div>
  )
}
