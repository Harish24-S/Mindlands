import { useEffect } from 'react'
import { playSound } from '@/lib/audio'

/** One soft knock for each of the last three seconds. The timer ring turns coral and pulses at the same time. */
export function useTimerWarning(active: boolean, msLeft: number) {
  const second = active ? Math.ceil(msLeft / 1000) : 0
  useEffect(() => {
    if (second >= 1 && second <= 3) playSound('timer')
  }, [second])
}
