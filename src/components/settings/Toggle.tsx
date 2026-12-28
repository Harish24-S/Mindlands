import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function Toggle({
  checked,
  onChange,
  label,
  description,
  icon,
  disabled,
  bare,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description: string
  icon: ReactNode
  disabled?: boolean
  /** Without its own frame, for use inside a panel. */
  bare?: boolean
}) {
  return (
    <label
      className={cn(
        'flex items-center gap-4 phone:gap-3',
        disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        !bare && 'rounded-2xl bg-white/[0.03] border border-white/[0.06] px-4 py-3.5',
      )}
    >
      <span className="size-10 rounded-xl bg-white/[0.06] flex items-center justify-center text-ink-200 shrink-0 max-[400px]:hidden">{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-display font-semibold text-white">{label}</span>
        <span className="block text-sm text-ink-300">{description}</span>
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="w-12 h-7 rounded-full bg-white/10 peer-checked:bg-gradient-to-r peer-checked:from-violet-500 peer-checked:to-cyan-500 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-400" />
        <span
          className={cn(
            'absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform duration-300 ease-[var(--ease-spring)] [label:active_&]:scale-x-125',
            checked ? 'translate-x-5 origin-right' : 'origin-left',
          )}
        />
      </span>
    </label>
  )
}
