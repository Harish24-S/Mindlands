import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { GameId } from '@/types'

interface Isle {
  id: GameId
  left: string
  top: string
  width: string
  depth: number
  delay: string
  land: [string, string, string]
  prop: ReactNode
}

const ISLES: Isle[] = [
  {
    id: 'memory-matrix',
    left: '34%',
    top: '0%',
    width: '44%',
    depth: 10,
    delay: '-2s',
    land: ['#c4b5fd', '#8b5cf6', '#4c2a9e'],
    prop: (
      <g>
        {[
          [70, 34, 0],
          [96, 34, 1],
          [122, 34, 0],
          [70, 60, 1],
          [96, 60, 1],
          [122, 60, 0],
        ].map(([x, y, on], i) => (
          <g key={i}>
            <rect x={x} y={y + 3} width="23" height="22" rx="6" fill="#2e1a75" />
            <rect x={x} y={y} width="23" height="22" rx="6" fill={on ? '#fdf4ff' : '#7c5ce6'} />
          </g>
        ))}
      </g>
    ),
  },
  {
    id: 'focus-finder',
    left: '0%',
    top: '24%',
    width: '46%',
    depth: 18,
    delay: '-4s',
    land: ['#7de8f7', '#1fa7dc', '#0b4f85'],
    prop: (
      <g>
        <path d="M94 88 V40 H122 V88Z" fill="#e0f7ff" />
        <path d="M94 58 H122 V70 H94Z" fill="#f43f5e" />
        <path d="M88 40 H128 L108 20Z" fill="#0b4f85" />
        <circle cx="108" cy="50" r="7" fill="#fde047" />
        <path d="M100 48 L34 30 V62 L100 54Z" fill="#fde047" opacity="0.4" />
        <path d="M46 36 L49 43 L56 43.5 L50.5 48 L52.5 55 L46 51 L39.5 55 L41.5 48 L36 43.5 L43 43Z" fill="#fde047" />
      </g>
    ),
  },
  {
    id: 'pattern-pulse',
    left: '54%',
    top: '33%',
    width: '46%',
    depth: 14,
    delay: '-1s',
    land: ['#ffc2a1', '#f4516c', '#8f1d48'],
    prop: (
      <g>
        {[
          ['M52 90 V56', 52, 48, 0],
          ['M86 88 V40', 86, 32, 1],
          ['M122 88 V52', 122, 44, 0],
          ['M154 90 V60', 154, 52, 1],
        ].map(([d, x, y, k], i) => (
          <g key={i}>
            <path d={d as string} stroke="#8f1d48" strokeWidth="5" strokeLinecap="round" />
            {k ? (
              <path d="M0 -14 L14 0 L0 14 L-14 0Z" transform={`translate(${x} ${y})`} fill="#fde047" />
            ) : (
              <circle cx={x as number} cy={y as number} r="13" fill="#ffffff" />
            )}
          </g>
        ))}
      </g>
    ),
  },
  {
    id: 'switch-sprint',
    left: '22%',
    top: '52%',
    width: '48%',
    depth: 26,
    delay: '-5.5s',
    land: ['#d9f99d', '#5fc42e', '#23691f'],
    prop: (
      <g>
        <path d="M98 92 V34" stroke="#14532d" strokeWidth="6" strokeLinecap="round" />
        <path d="M98 34 H140 L152 44 L140 54 H98Z" fill="#ffffff" />
        <path d="M98 58 H58 L46 68 L58 78 H98Z" fill="#f43f5e" />
        <circle cx="116" cy="44" r="5" fill="#16a34a" />
        <rect x="74" y="63" width="10" height="10" rx="2.5" fill="#ffffff" />
      </g>
    ),
  },
]

/** The four worlds as floating islands: decorative shortcuts that drift gently and lean with the pointer. */
export function HeroIslands({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  // Pointer position goes straight into CSS variables, so moving the mouse never re-renders the page.
  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const still = document.documentElement.classList.contains('reduce-motion') || window.scrollY > 700
        el.style.setProperty('--px', still ? '0' : (e.clientX / window.innerWidth - 0.5).toFixed(3))
        el.style.setProperty('--py', still ? '0' : (e.clientY / window.innerHeight - 0.5).toFixed(3))
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div ref={ref} className={className} aria-hidden="true">
      {ISLES.map((p) => (
        <div key={p.id} className="isle" style={{ left: p.left, top: p.top, width: p.width, ['--depth' as string]: p.depth, ['--delay' as string]: p.delay }}>
          <Link to={`/play/${p.id}`} tabIndex={-1}>
            <svg viewBox="0 0 200 170" className="block w-full overflow-visible">
              <path d="M14 94 C22 120 52 130 66 150 C74 162 92 168 104 156 C120 138 168 128 186 94Z" fill={p.land[2]} />
              <path d="M14 94 C30 112 66 116 84 134 C100 122 164 116 186 94Z" fill={p.land[1]} opacity="0.55" />
              <ellipse cx="100" cy="94" rx="87" ry="23" fill={p.land[1]} />
              <ellipse cx="100" cy="89" rx="84" ry="20" fill={p.land[0]} />
              {p.prop}
            </svg>
          </Link>
        </div>
      ))}
    </div>
  )
}
