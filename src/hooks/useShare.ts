import { useCallback, useEffect, useRef, useState } from 'react'

/** Web Share API with clipboard fallback. */
export function useShare() {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const share = useCallback(async (data: { title: string; text: string; url: string }) => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void>; canShare?: (d: ShareData) => boolean }
    if (nav.share && (!nav.canShare || nav.canShare(data))) {
      try {
        await nav.share(data)
        return 'shared' as const
      } catch {
        /* user cancelled or unsupported — fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(`${data.text}\n${data.url}`)
      setCopied(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
      return 'copied' as const
    } catch {
      window.prompt('Copy your score card:', `${data.text}\n${data.url}`)
      return 'prompt' as const
    }
  }, [])

  return { share, copied }
}
