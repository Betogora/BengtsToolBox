import type { ActualTraining, IntervalSegment } from '@/apps/triathlon-tracker/types'

export const heartRateTimeConstantSeconds = 60

/**
 * Heart rate a phase was heading towards, from first-order kinetics:
 * HR(t) = HRss + (HRstart − HRss)·e^(−t/τ). Without a start value only
 * phases of three time constants count, where the end value is settled.
 */
export function steadyStateHeartRate(
  endBpm: number,
  startBpm: number | null,
  durationSeconds: number,
): number | null {
  const decay = Math.exp(-durationSeconds / heartRateTimeConstantSeconds)
  if (startBpm === null) {
    return durationSeconds >= 3 * heartRateTimeConstantSeconds ? endBpm : null
  }
  return (endBpm - startBpm * decay) / (1 - decay)
}

/** Mean of the same kinetic curve over the phase: HRss + (HRstart − HRss)·τ/T·(1 − e^(−T/τ)). */
export function averagePhaseHeartRate(
  endBpm: number,
  startBpm: number | null,
  durationSeconds: number,
): number | null {
  const steady = steadyStateHeartRate(endBpm, startBpm, durationSeconds)
  if (steady === null) return null
  if (startBpm === null) return steady
  const ratio = heartRateTimeConstantSeconds / durationSeconds
  return (
    steady +
    (startBpm - steady) *
      ratio *
      (1 - Math.exp(-durationSeconds / heartRateTimeConstantSeconds))
  )
}

export function isPlausibleHeartRate(heartRate: number | null): heartRate is number {
  return heartRate !== null && Number.isFinite(heartRate) && heartRate >= 30 && heartRate <= 250
}

/** Average heart rate per phase; estimated from end values where no average was logged. */
export function phaseHeartRates(intervals: readonly IntervalSegment[]): (number | null)[] {
  return intervals.map((phase, index) => {
    if (isPlausibleHeartRate(phase.averageHeartRateBpm)) return phase.averageHeartRateBpm
    const end = phase.endHeartRateBpm ?? null
    if (!isPlausibleHeartRate(end) || !phase.durationSeconds) return null
    const previous = intervals[index - 1]?.endHeartRateBpm ?? null
    return averagePhaseHeartRate(
      end,
      isPlausibleHeartRate(previous) ? previous : null,
      phase.durationSeconds,
    )
  })
}

/** Session average, or the duration-weighted phase average when only phases carry heart rate. */
export function sessionHeartRate(training: ActualTraining): {
  heartRateBpm: number
  source: 'session' | 'phases'
} | null {
  if (isPlausibleHeartRate(training.averageHeartRateBpm)) {
    return { heartRateBpm: training.averageHeartRateBpm, source: 'session' }
  }
  if (training.intervals.length === 0) return null
  const rates = phaseHeartRates(training.intervals)
  let weighted = 0
  let seconds = 0
  for (const [index, phase] of training.intervals.entries()) {
    const rate = rates[index]
    if (rate === null || !phase.durationSeconds || phase.durationSeconds <= 0) return null
    weighted += rate * phase.durationSeconds
    seconds += phase.durationSeconds
  }
  return seconds > 0 ? { heartRateBpm: weighted / seconds, source: 'phases' } : null
}
