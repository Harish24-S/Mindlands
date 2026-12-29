import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, Play } from 'lucide-react'
import { cn } from '@/lib/cn'
import { seedToCode } from '@/lib/random'
import { parseChallengeCode } from '@/lib/shareCard'
import { getGame } from '@/games/registry'

/** Paste a friend's challenge code (e.g. FF7-K3Q9Z) to play the identical seeded puzzle. */
export function ChallengeCodeEntry({ className }: { className?: string }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()
  const parsed = parseChallengeCode(value)
  const game = parsed ? getGame(parsed.gameId) : null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!parsed) {
      setError('That doesn’t look like a challenge code. They look like FF7-K3Q9Z.')
      return
    }
    navigate(`/play/${parsed.gameId}/${parsed.level}?seed=${seedToCode(parsed.seed)}&challenge=1`)
  }

  return (
    <form onSubmit={submit} className={cn('card p-5 sm:p-6', className)} aria-labelledby="code-title">
      <div className="flex items-center gap-2">
        <KeyRound size={16} className="text-violet-300" />
        <h2 id="code-title" className="font-display font-bold text-lg">
          Got a challenge code?
        </h2>
      </div>
      <p className="text-sm text-ink-300 mt-1">
        Friends can share a code from any results screen. Enter it to play the same puzzle and compare scores, even on a level you haven’t reached.
      </p>
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <label className="sr-only" htmlFor="challenge-code">
          Challenge code
        </label>
        <input
          id="challenge-code"
          value={value}
          onChange={(e) => {
            setValue(e.target.value.toUpperCase())
            setError(null)
          }}
          placeholder="FF7-K3Q9Z"
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
          className="flex-1 min-h-11 rounded-xl bg-white/[0.05] border border-white/10 px-4 font-mono tracking-wider text-white placeholder:text-ink-500 focus:outline-none focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/30"
          aria-invalid={Boolean(error)}
          aria-describedby="challenge-code-help"
        />
        <button type="submit" className="btn-primary" disabled={!parsed}>
          <Play size={16} /> Play it
        </button>
      </div>
      <p id="challenge-code-help" className={cn('text-xs mt-2', error ? 'text-coral-300' : 'text-ink-400')} aria-live="polite">
        {error ?? (parsed && game ? `${game.name} · level ${parsed.level}` : 'Codes are read on this device only — nothing is sent anywhere.')}
      </p>
    </form>
  )
}
