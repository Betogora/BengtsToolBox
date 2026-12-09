import type { ActualTraining, PerformanceEstimate } from '@/apps/triathlon-tracker/types'
import { addDaysToLocalDate } from './dates'
import { phaseHeartRates, sessionHeartRate } from './heartRateKinetics'
import { climbMeters } from './incline'

// Formulas and defaults follow Runalyze (github.com/Runalyze/Runalyze,
// branch support/4.3.x): DanielsGilbertFormula, VO2maxCalculator,
// Prognosis/VO2max, MarathonShape and the VO2max/BasicEndurance settings.
const formWindowDays = 30
const positiveElevationCorrection = 2
const minimalEffectiveVo2max = 25
const longRunMinimumKilometers = 13
const longRunWindowDays = 70
const weeklyDistanceWindowDays = 182
const minimumWeeklyDistanceWindowDays = 70
const weeklyDistanceShare = 0.67
const reasonableVo2max = { minimum: 15, maximum: 90 } as const
const calibrationCandidateCount = 3
// Runalyze calibrates with whole races only. Interval phases join in here when
// they resemble one: shorter phases are dominated by heart-rate lag and
// anaerobic share, phases with reserve or pre-fatigue understate the result.
const minimumCalibrationPhaseSeconds = 600
const minimumCalibrationHeartRateShare = 0.9

export const runFormTargetDistancesMeters = [5_000, 10_000, 21_097.5, 42_195] as const

export type RunFormSample = {
  activityId: string
  localDate: string
  /** First day the entry counted, later than `localDate` for late or edited entries. */
  availableFromLocalDate: string
  durationSeconds: number
  heartRateBpm: number
  /** Uncorrected VO2max estimate from average heart rate and pace. */
  vo2max: number
  source: 'session' | 'phases'
}

export type RunFormCalibration = {
  activityId: string
  localDate: string
  /** Index of the interval phase; `null` for a whole benchmark run. */
  phaseIndex: number | null
  factor: number
}

export type RunFormAnalysis =
  | { status: 'missing-max-heart-rate' }
  | { status: 'insufficient-data' }
  | {
      status: 'ready'
      /** Effective VO2max: 30-day form times correction factor. */
      formVo2max: number
      uncorrectedVo2max: number
      correctionFactor: number
      calibration: RunFormCalibration | null
      marathonShapePercent: number
      sampleCount: number
      estimates: PerformanceEstimate[]
    }

export function vo2maxFromVelocity(metersPerMinute: number) {
  return Math.max(
    0,
    -4.6 + 0.182253 * metersPerMinute + 0.000104 * metersPerMinute ** 2,
  )
}

function dropDead(minutes: number) {
  return (
    0.8 +
    0.1894393 * Math.exp(-0.012778 * minutes) +
    0.2989558 * Math.exp(-0.1932605 * minutes)
  )
}

export function vo2maxFromRaceResult(distanceMeters: number, durationSeconds: number) {
  const minutes = durationSeconds / 60
  const metersPerMinute = distanceMeters / minutes
  if (
    distanceMeters <= 0 ||
    minutes <= 0 ||
    metersPerMinute < 50 ||
    metersPerMinute > 1_000
  ) {
    return 0
  }
  return vo2maxFromVelocity(metersPerMinute) / dropDead(minutes)
}

export function vo2maxFromHeartRate(
  distanceMeters: number,
  durationSeconds: number,
  heartRateBpm: number,
  maxHeartRateBpm: number,
) {
  const heartRateShare = heartRateBpm / maxHeartRateBpm
  if (heartRateShare <= 0 || durationSeconds <= 0 || distanceMeters <= 0) return 0
  const expectedVo2maxShare = Math.exp((heartRateShare - 1.00466) / 0.68725)
  return vo2maxFromVelocity(
    (60 * distanceMeters) / durationSeconds / expectedVo2maxShare,
  )
}

/** Race time at which the Daniels/Gilbert estimate reaches `vo2max`, between 2 and 10 min/km. */
export function predictRaceSeconds(vo2max: number, distanceMeters: number): number | null {
  if (
    !Number.isFinite(vo2max) ||
    vo2max < reasonableVo2max.minimum ||
    vo2max > reasonableVo2max.maximum
  ) {
    return null
  }
  let fast = 0.12 * distanceMeters
  let slow = 0.6 * distanceMeters
  if (
    vo2maxFromRaceResult(distanceMeters, slow) > vo2max ||
    vo2maxFromRaceResult(distanceMeters, fast) < vo2max
  ) {
    return null
  }
  for (let step = 0; step < 60; step += 1) {
    const middle = (fast + slow) / 2
    if (vo2maxFromRaceResult(distanceMeters, middle) > vo2max) fast = middle
    else slow = middle
  }
  return (fast + slow) / 2
}

export function marathonShapeAdjustment(distanceMeters: number, shapePercent: number) {
  const required = (distanceMeters / 1_000) ** 1.23
  const shapeFactor = Math.max(0, 1 - (required - shapePercent) / 100)
  return Math.min(1, 0.6 + 0.4 * shapeFactor)
}

function daysBetween(fromLocalDate: string, toLocalDate: string) {
  return Math.round(
    (Date.parse(`${toLocalDate}T12:00:00Z`) - Date.parse(`${fromLocalDate}T12:00:00Z`)) /
      86_400_000,
  )
}

/** Last of the training date and its analytics availability dates. */
export function availableFrom(training: ActualTraining) {
  const base = training.analyticsAvailableFromLocalDate ?? training.localDate
  return [training.localDate, base, training.distanceAnalyticsAvailableFromLocalDate ?? base].reduce(
    (latest, date) => (date > latest ? date : latest),
  )
}

function isAvailable(training: ActualTraining, asOfLocalDate: string) {
  return availableFrom(training) <= asOfLocalDate
}

function isRun(training: ActualTraining) {
  return (
    training.discipline === 'run' &&
    !training.isWalk &&
    (training.durationSeconds ?? 0) > 0 &&
    Number.isFinite(training.durationSeconds) &&
    (training.distanceMeters ?? 0) > 0 &&
    Number.isFinite(training.distanceMeters)
  )
}

/** Treadmill incline enters like climbed elevation: +2 m of distance per metre up. */
function correctedDistance(distanceMeters: number, inclinePercent: number | null | undefined) {
  return (
    distanceMeters +
    positiveElevationCorrection * climbMeters(distanceMeters, Math.max(0, inclinePercent ?? 0))
  )
}

export function getRunFormSamples(
  trainings: readonly ActualTraining[],
  options: { asOfLocalDate: string; maxHeartRateBpm: number },
): RunFormSample[] {
  return trainings
    .flatMap((training): RunFormSample[] => {
      if (!isRun(training) || !isAvailable(training, options.asOfLocalDate)) return []
      const heartRate = sessionHeartRate(training)
      if (!heartRate) return []
      const vo2max = vo2maxFromHeartRate(
        correctedDistance(training.distanceMeters!, training.inclinePercent),
        training.durationSeconds!,
        heartRate.heartRateBpm,
        options.maxHeartRateBpm,
      )
      return vo2max > 0
        ? [
            {
              activityId: training.id,
              localDate: training.localDate,
              availableFromLocalDate: availableFrom(training),
              durationSeconds: training.durationSeconds!,
              heartRateBpm: heartRate.heartRateBpm,
              vo2max,
              source: heartRate.source,
            },
          ]
        : []
    })
    .sort(
      (left, right) =>
        left.localDate.localeCompare(right.localDate) ||
        left.activityId.localeCompare(right.activityId),
    )
}

/** Duration-weighted mean over the 30 days up to `asOfLocalDate`. */
export function runFormShape(samples: readonly RunFormSample[], asOfLocalDate: string) {
  const windowStart = addDaysToLocalDate(asOfLocalDate, -formWindowDays)
  let weighted = 0
  let seconds = 0
  for (const sample of samples) {
    if (
      sample.localDate < windowStart ||
      sample.localDate > asOfLocalDate ||
      sample.availableFromLocalDate > asOfLocalDate
    ) {
      continue
    }
    weighted += sample.vo2max * sample.durationSeconds
    seconds += sample.durationSeconds
  }
  return seconds > 0 ? weighted / seconds : null
}

/**
 * Highest ratio of race-time VO2max to heart-rate VO2max among the three
 * strongest efforts, as in Runalyze; `null` without any effort. Besides
 * benchmark runs, only a session's first work phase counts, from 10 minutes
 * and at an average of at least 90 % of maximum heart rate.
 */
export function getRunFormCalibration(
  trainings: readonly ActualTraining[],
  options: { asOfLocalDate: string; maxHeartRateBpm: number },
): RunFormCalibration | null {
  const candidates: (RunFormCalibration & { performance: number })[] = []
  const add = (
    training: ActualTraining,
    phaseIndex: number | null,
    distanceMeters: number,
    durationSeconds: number,
    heartRateBpm: number,
  ) => {
    const distance = correctedDistance(distanceMeters, training.inclinePercent)
    const performance = vo2maxFromRaceResult(distance, durationSeconds)
    const byHeartRate = vo2maxFromHeartRate(
      distance,
      durationSeconds,
      heartRateBpm,
      options.maxHeartRateBpm,
    )
    if (performance > 0 && byHeartRate > 0) {
      candidates.push({
        activityId: training.id,
        localDate: training.localDate,
        phaseIndex,
        factor: performance / byHeartRate,
        performance,
      })
    }
  }
  for (const training of trainings) {
    if (!isRun(training) || !isAvailable(training, options.asOfLocalDate)) continue
    if (training.isBenchmark && training.intervals.length === 0) {
      const heartRate = sessionHeartRate(training)
      if (heartRate) {
        add(training, null, training.distanceMeters!, training.durationSeconds!, heartRate.heartRateBpm)
      }
      continue
    }
    const index = training.intervals.findIndex((phase) => phase.kind === 'work')
    const phase = training.intervals[index]
    const rate = index < 0 ? null : phaseHeartRates(training.intervals)[index]
    if (
      phase &&
      rate !== null &&
      rate >= minimumCalibrationHeartRateShare * options.maxHeartRateBpm &&
      (phase.durationSeconds ?? 0) >= minimumCalibrationPhaseSeconds &&
      (phase.distanceMeters ?? 0) > 0
    ) {
      add(training, index, phase.distanceMeters!, phase.durationSeconds!, rate)
    }
  }
  const strongest = candidates
    .sort((left, right) => right.performance - left.performance)
    .slice(0, calibrationCandidateCount)
  const best = strongest.reduce<(typeof strongest)[number] | null>(
    (current, candidate) => (!current || candidate.factor > current.factor ? candidate : current),
    null,
  )
  if (!best) return null
  return {
    activityId: best.activityId,
    localDate: best.localDate,
    phaseIndex: best.phaseIndex,
    factor: best.factor,
  }
}

export function getMarathonShapePercent(
  trainings: readonly ActualTraining[],
  options: { asOfLocalDate: string; formVo2max: number },
) {
  const runs = trainings.filter(
    (training) => isRun(training) && isAvailable(training, options.asOfLocalDate),
  )
  if (runs.length === 0) return 0
  const vo2max = Math.max(options.formVo2max, minimalEffectiveVo2max)
  const weeklyTargetKilometers = vo2max ** 1.135
  const longRunTargetKilometers = Math.log(vo2max / 4) * 12
  const firstRun = runs.reduce(
    (first, training) => (training.localDate < first ? training.localDate : first),
    options.asOfLocalDate,
  )
  const weeklyWindowDays = Math.max(
    Math.min(weeklyDistanceWindowDays, daysBetween(firstRun, options.asOfLocalDate)),
    minimumWeeklyDistanceWindowDays,
  )
  let weeklyKilometers = 0
  let longRunPoints = 0
  for (const run of runs) {
    const age = daysBetween(run.localDate, options.asOfLocalDate)
    const kilometers = run.distanceMeters! / 1_000
    if (age <= weeklyWindowDays) weeklyKilometers += kilometers
    if (age <= longRunWindowDays && kilometers > longRunMinimumKilometers) {
      const share =
        (kilometers - longRunMinimumKilometers) /
        (longRunTargetKilometers - longRunMinimumKilometers)
      longRunPoints += Math.max(0, 2 - (2 / longRunWindowDays) * age) * share ** 2
    }
  }
  const weeklyShare = (weeklyKilometers * 7) / weeklyWindowDays / weeklyTargetKilometers
  const longRunShare = (longRunPoints * 7) / longRunWindowDays
  return 100 * (weeklyShare * weeklyDistanceShare + longRunShare * (1 - weeklyDistanceShare))
}

export function analyzeRunForm(
  trainings: readonly ActualTraining[],
  options: {
    asOfLocalDate: string
    maxHeartRateBpm: number | null | undefined
    targetDistancesMeters?: readonly number[]
  },
): RunFormAnalysis {
  const maxHeartRateBpm = options.maxHeartRateBpm
  if (!maxHeartRateBpm || maxHeartRateBpm <= 0) return { status: 'missing-max-heart-rate' }
  const context = { asOfLocalDate: options.asOfLocalDate, maxHeartRateBpm }
  const samples = getRunFormSamples(trainings, context)
  const uncorrectedVo2max = runFormShape(samples, options.asOfLocalDate)
  if (uncorrectedVo2max === null) return { status: 'insufficient-data' }
  const calibration = getRunFormCalibration(trainings, context)
  const correctionFactor = calibration?.factor ?? 1
  const formVo2max = uncorrectedVo2max * correctionFactor
  const marathonShapePercent = getMarathonShapePercent(trainings, {
    asOfLocalDate: options.asOfLocalDate,
    formVo2max,
  })
  const estimates = (options.targetDistancesMeters ?? runFormTargetDistancesMeters).flatMap(
    (targetDistanceMeters): PerformanceEstimate[] => {
      const seconds = predictRaceSeconds(
        formVo2max * marathonShapeAdjustment(targetDistanceMeters, marathonShapePercent),
        targetDistanceMeters,
      )
      return seconds === null
        ? []
        : [{ targetDistanceMeters, predictedDurationSeconds: seconds }]
    },
  )
  return {
    status: 'ready',
    formVo2max,
    uncorrectedVo2max,
    correctionFactor,
    calibration,
    marathonShapePercent,
    sampleCount: samples.filter(
      (sample) => sample.localDate >= addDaysToLocalDate(options.asOfLocalDate, -formWindowDays),
    ).length,
    estimates,
  }
}
