import { cn } from '@/lib/utils'

export function getPodiumRankClass(rank: number) {
  return cn(
    'inline-flex shrink-0 items-center justify-center rounded-md tabular-nums',
    rank === 1 && 'bg-podium-1-strong text-foreground',
    rank === 2 && 'bg-podium-2-strong text-foreground',
    rank === 3 && 'bg-podium-3-strong text-foreground',
    (rank < 1 || rank > 3) && 'text-subtle-foreground',
  )
}
