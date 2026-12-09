import type { ActualTraining, CyclingContext } from '@/apps/triathlon-tracker/types'
import { cyclingPowerAtSpeed, cyclingSpeedAtPower } from './cyclingPower'
import { addDaysToLocalDate } from './dates'
import { getBikeEfficiencyTrend } from './efficiency'
import { availableFrom } from './runForm'

// Radform: estimated FTP from heart rate and speed. Each ride's speed at the
// reference heart rate becomes flat-road power, which scales linearly with the
// heart-rate reserve (Karvonen; Swain: %HRR ≈ %VO2R) up to an assumed
// threshold heart rate. Race times hold an intensity factor of that FTP; the
// factors are mid-range age-group pacing targets (TrainingPeaks, BestBikeSplit).
const thresholdShareOfMaxHeartRate = 0.88
const formWindowDays = 30

export const bikeRaceIntensityFactors: ReadonlyMap<number, number> = new Map([
  [20_000, 0.95],
  [40_000, 0.88],
  [90_000, 0.75],
  [180_000, 0.7],
])

export type BikeFormSample = {
  activityId: string
  localDate: string
  /** Day from which an edited or back-dated ride may count. */
  availableFromLocalDate: string
  /** Estimated FTP of this ride in watts. */
  ftpWatts: number
  averageHeartRateBpm: number
  speedMetersPerSecond: number
  source: 'continuous' | 'intervals'
}

type BikeFormOptions = {
  context: CyclingContext
  asOfLocalDate: string
  maxHeartRateBpm: number | null | undefined
  restingHeartRateBpm: number | null | undefined
  weightKg: number | null | undefined
}

/** Empty without maximum heart rate, resting heart rate or weight. */
export function getBikeFormSamples(
  trainings: readonly ActualTraining[],
  options: BikeFormOptions,
): BikeFormSample[] {
  const { maxHeartRateBpm, restingHeartRateBpm, weightKg } = options
  if (!maxHeartRateBpm || !restingHeartRateBpm || !weightKg || weightKg <= 0) return []
  const trend = getBikeEfficiencyTrend(trainings, {
    context: options.context,
    asOfLocalDate: options.asOfLocalDate,
    restingHeartRateBpm,
    weightKg,
  })
  if (!trend) return []
  const thresholdHeartRate = thresholdShareOfMaxHeartRate * maxHeartRateBpm
  const scale =
    (thresholdHeartRate - restingHeartRateBpm) /
    (trend.referenceHeartRateBpm - restingHeartRateBpm)
  if (!(scale > 0)) return []
  const byId = new Map(trainings.map((training) => [training.id, training]))
  return trend.points.flatMap((point) => {
    const ftpWatts = cyclingPowerAtSpeed(point.normalizedSpeedMetersPerSecond, weightKg) * scale
    // Interval lines can cross the reference heart rate below zero watts.
    if (!(ftpWatts > 0)) return []
    const training = byId.get(point.activityId)
    return {
      activityId: point.activityId,
      localDate: point.localDate,
      availableFromLocalDate: training ? availableFrom(training) : point.localDate,
      ftpWatts,
      averageHeartRateBpm: point.averageHeartRateBpm,
      speedMetersPerSecond: point.speedMetersPerSecond,
      source: point.source,
    }
  })
}

/** Mean FTP estimate of the rides in the 30 days up to the date; `null` without rides. */
export function bikeFormAt(samples: readonly BikeFormSample[], asOfLocalDate: string) {
  const windowStart = addDaysToLocalDate(asOfLocalDate, -formWindowDays)
  const recent = samples.filter(
    (sample) =>
      sample.localDate >= windowStart &&
      sample.localDate <= asOfLocalDate &&
      sample.availableFromLocalDate <= asOfLocalDate,
  )
  return recent.length > 0
    ? recent.reduce((sum, sample) => sum + sample.ftpWatts, 0) / recent.length
    : null
}

/** Flat-course time at the distance's race intensity; `null` for distances without one. */
export function predictBikeRaceSeconds(ftpWatts: number, distanceMeters: number, weightKg: number) {
  const intensity = bikeRaceIntensityFactors.get(distanceMeters)
  if (intensity === undefined || !(ftpWatts > 0) || !(weightKg > 0)) return null
  return distanceMeters / cyclingSpeedAtPower(ftpWatts * intensity, weightKg)
}
