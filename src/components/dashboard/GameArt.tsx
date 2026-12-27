import type { GameId } from '@/types'

const HEX: Record<string, string> = { violet: '#a78bfa', cyan: '#22d3ee', coral: '#fb7185', lime: '#a3e635', amber: '#fbbf24', blue: '#60a5fa' }

/**
 * Small procedural illustrations that give each game card its own identity.
 * Pure SVG, no assets. Each is 120×120 and meant to sit in a card corner.
 */
export function GameArt({ gameId, size = 120, className }: { gameId: GameId; size?: number; className?: string }) {
  const common = { width: size, height: size, viewBox: '0 0 120 120', className, 'aria-hidden': true as const, focusable: 'false' as const }
  switch (gameId) {
    case 'focus-finder': {
      // 4×4 grid of soft tiles with one glowing target + crosshair
      const cells = Array.from({ length: 16 }, (_, i) => ({ x: 8 + (i % 4) * 27, y: 8 + Math.floor(i / 4) * 27, t: i === 9 }))
      return (
        <svg {...common}>
          {cells.map((c, i) => (
            <rect
              key={i}
              x={c.x}
              y={c.y}
              width={22}
              height={22}
              rx={6}
              fill={c.t ? HEX.cyan : 'rgba(255,255,255,0.06)'}
              stroke={c.t ? HEX.cyan : 'rgba(255,255,255,0.08)'}
              opacity={c.t ? 1 : 0.9}
              style={c.t ? { filter: `drop-shadow(0 0 8px ${HEX.cyan})` } : undefined}
            />
          ))}
          <circle cx={46} cy={73} r={20} fill="none" stroke={HEX.cyan} strokeWidth={1.5} strokeDasharray="6 5" opacity={0.8} />
        </svg>
      )
    }
    case 'memory-matrix': {
      const path = [
        [0, 0],
        [1, 0],
        [1, 1],
        [2, 1],
        [2, 2],
      ]
      const pt = (c: number, r: number) => [16 + c * 36, 16 + r * 36] as const
      return (
        <svg {...common}>
          {Array.from({ length: 9 }, (_, i) => {
            const [x, y] = pt(i % 3, Math.floor(i / 3))
            const on = path.some(([c, r]) => c === i % 3 && r === Math.floor(i / 3))
            return (
              <rect
                key={i}
                x={x - 12}
                y={y - 12}
                width={24}
                height={24}
                rx={7}
                fill={on ? HEX.violet : 'rgba(255,255,255,0.06)'}
                opacity={on ? 0.95 : 1}
                style={on ? { filter: `drop-shadow(0 0 8px ${HEX.violet})` } : undefined}
              />
            )
          })}
          <polyline
            points={path.map(([c, r]) => pt(c, r).join(',')).join(' ')}
            fill="none"
            stroke="#fff"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.85}
          />
          {path.map(([c, r], i) => {
            const [x, y] = pt(c, r)
            return (
              <text key={i} x={x} y={y + 4} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff" fontFamily="Outfit, sans-serif">
                {i + 1}
              </text>
            )
          })}
        </svg>
      )
    }
    case 'pattern-pulse':
      return (
        <svg {...common}>
          <circle cx={22} cy={40} r={11} fill={HEX.coral} />
          <rect x={44} y={29} width={22} height={22} rx={5} fill={HEX.amber} />
          <circle cx={88} cy={40} r={11} fill={HEX.coral} />
          <rect x={22 - 11} y={80 - 11} width={22} height={22} rx={5} fill={HEX.amber} />
          <circle cx={55} cy={80} r={11} fill={HEX.coral} />
          <rect x={77} y={69} width={22} height={22} rx={6} fill="none" stroke={HEX.cyan} strokeWidth={2} strokeDasharray="4 3" />
          <text x={88} y={85} textAnchor="middle" fontSize={16} fontWeight={800} fill={HEX.cyan} fontFamily="Outfit, sans-serif">
            ?
          </text>
        </svg>
      )
    case 'switch-sprint':
      return (
        <svg {...common}>
          <path d="M18 40 H78" stroke={HEX.lime} strokeWidth={6} strokeLinecap="round" />
          <path d="M66 28 L80 40 L66 52" fill="none" stroke={HEX.lime} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M102 80 H42" stroke={HEX.coral} strokeWidth={6} strokeLinecap="round" />
          <path d="M54 68 L40 80 L54 92" fill="none" stroke={HEX.coral} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={98} cy={40} r={10} fill={HEX.lime} opacity={0.9} />
          <rect x={12} y={70} width={20} height={20} rx={5} fill={HEX.coral} opacity={0.9} />
        </svg>
      )
  }
}
