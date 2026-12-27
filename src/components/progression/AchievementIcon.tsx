import {
  Award,
  CalendarCheck,
  Compass,
  Eye,
  Flame,
  Grid3x3,
  Infinity as InfinityIcon,
  Map as MapIcon,
  ScanEye,
  Shapes,
  Shuffle,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { ACHIEVEMENT_MAP } from '@/lib/achievements'

const ICONS: Record<string, LucideIcon> = {
  trophy: Trophy,
  'scan-eye': ScanEye,
  compass: Compass,
  target: Target,
  zap: Zap,
  'calendar-check': CalendarCheck,
  flame: Flame,
  'grid-3x3': Grid3x3,
  shapes: Shapes,
  shuffle: Shuffle,
  eye: Eye,
  sparkles: Sparkles,
  star: Star,
  infinity: InfinityIcon,
  'trending-up': TrendingUp,
  map: MapIcon,
}

export function AchievementIcon({ id, size = 20, className }: { id: string; size?: number; className?: string }) {
  const def = ACHIEVEMENT_MAP[id]
  const Icon = (def && ICONS[def.icon]) || Award
  return <Icon size={size} className={className} aria-hidden="true" />
}
