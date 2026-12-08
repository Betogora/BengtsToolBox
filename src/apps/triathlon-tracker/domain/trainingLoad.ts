import type { ActualTraining } from '@/apps/triathlon-tracker/types'
import { addDaysToLocalDate } from './dates'
import { sessionHeartRate } from './heartRateKinetics'

// Banister TRIMP with the male coefficients Runalyze uses by default
// (Trimp/Calculator.php); the tracker stores no sex.
const trimpFactor = 0.64
const trimpExponent = 1.92
// Runalyze's fallback when no resting heart rate is stored.
const defaultRestingHeartRateBpm = 60
// Performance-management time constants (Banister/Coggan, TrainingPeaks).
const fitnessDays = 42
const fatigueDays = 7

export type TrainingLoadDay = {
  localDate: string
  load: number
  fitness: number
  fatigue: number
}

/** Banister TRIMP from the session's average heart rate; `null` without heart rate. */
export function trainingImpulse(
  training: ActualTraining,
  heartRates: { maxHeartRateBpm: number; restingHeartRateBpm?: number | null },
): number | null {
  const rest = heartRates.restingHeartRateBpm ?? defaultRestingHeartRateBpm
  const heartRate = sessionHeartRate(training)
  const minutes = (training.durationSeconds ?? 0) / 60
  if (!heartRate || minutes <= 0 || heartRates.maxHeartRateBpm <= rest) return null
  const reserve = Math.min(
    1,
    Math.max(0, (heartRate.heartRateBpm - rest) / (heartRates.maxHeartRateBpm - rest)),
  )
  return minutes * reserve * trimpFactor * Math.exp(trimpExponent * reserve)
}

/** Daily load with fitness (42-day) and fatigue (7-day) moving averages up to `toLocalDate`. */
export function getTrainingLoadHistory(
  trainings: readonly ActualTraining[],
  options: {
    toLocalDate: string
    maxHeartRateBpm: number
    restingHeartRateBpm?: number | null
  },
): TrainingLoadDay[] {
  const loadByDate = new Map<string, number>()
  for (const training of trainings) {
    if (training.localDate > options.toLocalDate) continue
    const load = trainingImpulse(training, options)
    if (load === null) continue
    loadByDate.set(training.localDate, (loadByDate.get(training.localDate) ?? 0) + load)
  }
  if (loadByDate.size === 0) return []
  const days: TrainingLoadDay[] = []
  let fitness = 0
  let fatigue = 0
  for (
    let localDate = [...loadByDate.keys()].sort()[0];
    localDate <= options.toLocalDate;
    localDate = addDaysToLocalDate(localDate, 1)
  ) {
    const load = loadByDate.get(localDate) ?? 0
    fitness += (load - fitness) / fitnessDays
    fatigue += (load - fatigue) / fatigueDays
    days.push({ localDate, load, fitness, fatigue })
  }
  return days
}
