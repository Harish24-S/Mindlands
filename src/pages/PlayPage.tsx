import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { GameShell } from '@/components/games/GameShell'
import { getDailyChallenge, isValidDateKey, todayKey } from '@/lib/dailyChallenge'
import { QUEST_MAX_STEPS } from '@/lib/quest'
import { codeToSeed } from '@/lib/random'
import { store } from '@/lib/store'
import { LEVELS_PER_GAME } from '@/lib/scoring'
import { getGame } from '@/games/registry'
import type { PlayMode } from '@/types'

/** /play/:gameId/:levelId — levelId = 1..12 (?warmup=1) | endless | daily (?date=) | quest (?date=&step=) ; optional ?seed=, and &challenge=1 for a friend's code */
export function PlayPage() {
  const { gameId, levelId } = useParams()
  const [params] = useSearchParams()
  const game = getGame(gameId)
  if (!game) return <Navigate to="/games" replace />

  const seed = codeToSeed(params.get('seed'))
  let mode: PlayMode | null = null
  if (levelId === 'endless') mode = { kind: 'endless' }
  else if (levelId === 'daily') {
    const date = params.get('date')
    mode = { kind: 'daily', date: isValidDateKey(date) && date <= todayKey() ? date : todayKey() }
    // One game a day: a link to another game on that date would record a puzzle nobody else gets.
    const { gameId: right } = getDailyChallenge(mode.date)
    if (right !== game.id) return <Navigate to={`/play/${right}/daily?date=${mode.date}`} replace />
  } else if (levelId === 'quest') {
    const date = params.get('date')
    const step = Number(params.get('step') ?? '1')
    mode = { kind: 'quest', date: isValidDateKey(date) ? date : todayKey(), step: Number.isInteger(step) && step >= 1 && step <= QUEST_MAX_STEPS ? step : 1 }
    const right = store.get().quests[mode.date]?.steps[mode.step - 1]?.gameId
    if (right && right !== game.id) return <Navigate to={`/play/${right}/quest?date=${mode.date}&step=${mode.step}`} replace />
  } else {
    const n = Number(levelId)
    if (Number.isInteger(n) && n >= 1 && n <= LEVELS_PER_GAME)
      mode = {
        kind: 'level',
        level: n,
        warmup: params.get('warmup') === '1' || undefined,
        challenge: (params.get('challenge') === '1' && seed !== null) || undefined,
      }
  }
  if (!mode) return <Navigate to={`/play/${game.id}`} replace />

  const key = `${game.id}-${levelId}-${params.get('date') ?? ''}-${params.get('step') ?? ''}-${params.get('remix') ?? ''}-${params.get('warmup') ?? ''}-${params.get('challenge') ?? ''}`
  return <GameShell key={key} gameId={game.id} mode={mode} seedParam={seed} />
}
