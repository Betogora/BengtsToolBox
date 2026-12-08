import { useEffect, useMemo, useRef, useState } from 'react'

import { evenlySpacedTimestamps, maxTicksForWidth } from './chartTicks'
import type { SelectedPoint } from './chartTypes'

export function formatClock(value: number) {
  const rounded = Math.max(0, Math.round(value))
  const hours = Math.floor(rounded / 3600)
  const minutes = Math.floor((rounded % 3600) / 60)
  const seconds = rounded % 60
  return hours > 0
    ? `${hours}:${`${minutes}`.padStart(2, '0')}:${`${seconds}`.padStart(2, '0')}`
    : `${minutes}:${`${seconds}`.padStart(2, '0')}`
}

export function disciplineKey(value: unknown) {
  const normalized = String(value).replace(/Hours|Kilometers/, '')
  if (normalized === 'swim') return 'triathlon.discipline.swim' as const
  if (normalized === 'bike') return 'triathlon.discipline.bike' as const
  if (normalized === 'strength') return 'triathlon.discipline.strength' as const
  return 'triathlon.discipline.run' as const
}

export const gridProps = {
  stroke: 'var(--border-strong, var(--border))',
  strokeDasharray: '1 5',
  strokeLinecap: 'round' as const,
  vertical: false,
}
export const tickStyle = { fill: 'var(--muted-foreground)', fontSize: 11 }
export const activityOpacity = 0.45
export const dimmedOpacity = 0.25
const halfDayMs = 43_200_000
const dayMs = 2 * halfDayMs

export function canHover() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: hover)').matches === true
  )
}

export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    setWidth(Math.round(element.getBoundingClientRect().width))
    // Deferring the update to the next frame avoids ResizeObserver loop errors
    // when the re-rendered tick labels change the observed layout again.
    let frame = 0
    const observer = new ResizeObserver(([entry]) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() =>
        setWidth(Math.round(entry.contentRect.width)),
      )
    })
    observer.observe(element)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])
  return [ref, width] as const
}

export function endLabel(lastIndex: number, text: string, color: string, opacity = 1) {
  return function EndLabel(props: { x?: number | string; y?: number | string; index?: number }) {
    const x = Number(props.x)
    const y = Number(props.y)
    if (props.index !== lastIndex || !Number.isFinite(x) || !Number.isFinite(y)) {
      return <g key={`end-${props.index}`} />
    }
    return (
      <text
        key={`end-${props.index}`}
        x={x + 8}
        y={y}
        dy="0.35em"
        fill={color}
        fillOpacity={opacity}
        fontSize={11}
        fontWeight={600}
      >
        {text}
      </text>
    )
  }
}

export function usePinnedTimeAxis(span: readonly [number, number] | null) {
  const [pinned, setPinned] = useState<SelectedPoint | null>(null)
  const [hovered, setHovered] = useState<SelectedPoint | null>(null)
  const [canvasRef, width] = useElementWidth<HTMLDivElement>()
  const start = span?.[0] ?? null
  const end = span?.[1] ?? null
  const emptyEndDate = new Date().toISOString().slice(0, 10)
  const axis = useMemo(() => {
    const emptyEnd = Date.parse(`${emptyEndDate}T12:00:00Z`)
    const startTimestamp = start ?? emptyEnd - 27 * dayMs
    const endTimestamp = end ?? emptyEnd
    // Keeps edge points (radius plus pin ring) inside the plot clip.
    const padding = Math.max(halfDayMs, (endTimestamp - startTimestamp) * 0.03)
    return {
      domain: [startTimestamp - padding, endTimestamp + padding] as [number, number],
      ticks: evenlySpacedTimestamps(
        startTimestamp,
        endTimestamp,
        Math.min(5, maxTicksForWidth(width - 60, 84)),
      ),
    }
  }, [emptyEndDate, end, start, width])
  const togglePin = (point: SelectedPoint) =>
    setPinned((current) => (current?.key === point.key ? null : point))
  return {
    pinned,
    setPinned,
    hovered,
    setHovered,
    togglePin,
    canvasRef,
    ...axis,
  }
}
