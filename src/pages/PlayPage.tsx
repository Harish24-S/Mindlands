import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { GameShell } from '@/components/games/GameShell'
import { isValidDateKey, todayKey } from '@/lib/dailyChallenge'
import { QUEST_MAX_STEPS } from '@/lib/quest'
import { codeToSeed } from '@/lib/random'
import { LEVELS_PER_GAME } from '@/lib/scoring'
import { getGame } from '@/games/registry'
import type { PlayMode } from '@/types'

/** /play/:gameId/:levelId — levelId = 1..12 (?warmup=1) | endless | daily (?date=) | quest (?date=&step=) ; optional ?seed= */
export function PlayPage() {
  const { gameId, levelId } = useParams()
  const [params] = useSearchParams()
  const game = getGame(gameId)
  if (!game) return <Navigate to="/games" replace />

  let mode: PlayMode | null = null
  if (levelId === 'endless') mode = { kind: 'endless' }
  else if (levelId === 'daily') {
    const date = params.get('date')
    mode = { kind: 'daily', date: isValidDateKey(date) ? date : todayKey() }
  } else if (levelId === 'quest') {
    const date = params.get('date')
    const step = Number(params.get('step') ?? '1')
    mode = { kind: 'quest', date: isValidDateKey(date) ? date : todayKey(), step: Number.isInteger(step) && step >= 1 && step <= QUEST_MAX_STEPS ? step : 1 }
  } else {
    const n = Number(levelId)
    if (Number.isInteger(n) && n >= 1 && n <= LEVELS_PER_GAME) mode = { kind: 'level', level: n, warmup: params.get('warmup') === '1' || undefined }
  }
  if (!mode) return <Navigate to={`/play/${game.id}`} replace />

  const key = `${game.id}-${levelId}-${params.get('date') ?? ''}-${params.get('step') ?? ''}-${params.get('remix') ?? ''}`
  return <GameShell key={key} gameId={game.id} mode={mode} seedParam={codeToSeed(params.get('seed'))} />
}
