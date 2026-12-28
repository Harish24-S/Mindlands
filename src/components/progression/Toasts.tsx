import { useEffect, useRef, useSyncExternalStore } from 'react'
import { Award, Sparkles } from 'lucide-react'
import { ACHIEVEMENT_MAP } from '@/lib/achievements'
import { burst, GOLD } from '@/lib/fx'
import { AchievementBadge } from './AchievementBadge'

export interface Toast {
  id: number
  kind: 'achievement' | 'levelup' | 'info'
  title: string
  body?: string
  achievementId?: string
}

let toasts: Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const toast = {
  push(t: Omit<Toast, 'id'>) {
    toasts = [...toasts, { ...t, id: nextId++ }]
    emit()
  },
  achievement(id: string) {
    const a = ACHIEVEMENT_MAP[id]
    if (!a) return
    toast.push({ kind: 'achievement', title: 'Achievement unlocked', body: a.name, achievementId: id })
  },
  levelUp(level: number, title: string | null) {
    toast.push({ kind: 'levelup', title: `Level ${level}!`, body: title ? `New title: ${title}.` : 'Your level badge just moved up.' })
  },
  dismiss(id: number) {
    toasts = toasts.filter((t) => t.id !== id)
    emit()
  },
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

function ToastItem({ t }: { t: Toast }) {
  useEffect(() => {
    const id = window.setTimeout(() => toast.dismiss(t.id), t.kind === 'info' ? 9000 : 4200)
    return () => clearTimeout(id)
  }, [t.id, t.kind])
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (t.kind === 'info') return
    const id = window.setTimeout(() => burst(ref.current?.firstElementChild, { colors: GOLD, count: 14, shape: 'star', power: 4 }), 380)
    return () => clearTimeout(id)
  }, [t.kind])
  return (
    <div
      ref={ref}
      className="glass-strong rounded-2xl px-4 py-3 flex items-center gap-3 min-w-[260px] max-w-sm pointer-events-auto border-amber-400/30 animate-[slideDown_.35s_var(--ease-spring)_both]"
      role="status"
    >
      {t.kind === 'achievement' && t.achievementId ? (
        <AchievementBadge id={t.achievementId} unlocked size={44} animate />
      ) : (
        <span className="size-10 rounded-xl bg-gradient-to-br from-amber-400 to-coral-500 text-ink-900 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(251,191,36,0.5)] animate-[badgeIn_.7s_var(--ease-spring)_both]">
          {t.kind === 'levelup' ? <Sparkles size={20} /> : <Award size={20} />}
        </span>
      )}
      <div className="min-w-0">
        <div className="text-xs uppercase tracking-wider text-amber-300 font-bold">{t.title}</div>
        {t.body && <div className="font-display font-semibold text-white truncate">{t.body}</div>}
      </div>
      <button type="button" className="btn-icon ml-auto -mr-2 shrink-0" onClick={() => toast.dismiss(t.id)} aria-label="Dismiss">
        ✕
      </button>
    </div>
  )
}

export function ToastHost() {
  const list = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => toasts,
  )
  return (
    <div
      className="fixed top-20 phone:top-[calc(var(--safe-t)+0.5rem)] inset-x-0 z-[70] flex flex-col items-center gap-2 px-4 pointer-events-none"
      aria-live="polite"
    >
      {list.map((t) => (
        <ToastItem key={t.id} t={t} />
      ))}
    </div>
  )
}
