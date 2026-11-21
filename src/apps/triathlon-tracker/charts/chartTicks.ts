export function evenlySpacedTicks<T>(values: readonly T[], maxTicks: number): T[] {
  if (values.length === 0) return []
  const step = Math.max(1, Math.ceil(values.length / Math.max(1, Math.floor(maxTicks))))
  return values.filter((_, index) => (values.length - 1 - index) % step === 0)
}

export function evenlySpacedTimestamps(
  minimum: number,
  maximum: number,
  maxTicks: number,
): number[] {
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) return []
  if (maximum <= minimum) return [minimum]
  const count = Math.max(2, Math.floor(maxTicks))
  return Array.from(
    { length: count },
    (_, index) => minimum + ((maximum - minimum) * index) / (count - 1),
  )
}

export function maxTicksForWidth(width: number, pixelsPerTick = 72) {
  return Math.max(2, Math.floor(width / pixelsPerTick))
}

export function niceVolumeTicks(maximum: number, maxIntervals = 4): number[] {
  if (!Number.isFinite(maximum) || maximum <= 0) return [0, 1]
  for (let magnitude = 1; ; magnitude *= 10) {
    for (const factor of [1, 2, 5]) {
      const step = factor * magnitude
      const intervals = Math.ceil(maximum / step)
      if (intervals <= maxIntervals) {
        return Array.from({ length: intervals + 1 }, (_, index) => index * step)
      }
    }
  }
}
