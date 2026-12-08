import type {
  ActualTraining,
  BikeDistanceAnalysis,
  BikePerformanceAnalysis,
  BikePowerAnalysis,
  CyclingContext,
  Discipline,
  DistancePerformanceAnalysis,
  InsufficientPerformanceAnalysis,
  PerformanceEstimate,
  SwimmingContext,
  TrainingContext,
} from '@/apps/triathlon-tracker/types'
import { defaultTrainingContexts } from '@/apps/triathlon-tracker/types'
import { getRollingMonthWindowStart, isInLocalDateWindow } from './dates'

type DistanceSample = {
  training: ActualTraining
  durationSeconds: number
  distanceMeters: number
}

type PowerSample = {
  training: ActualTraining
  durationSeconds: number
  averagePowerWatts: number
}

type LinearFit = {
  slope: number
  intercept: number
}

type DistanceModel = {
  kind: 'critical-swim-speed' | 'power-law'
  predict: (distanceMeters: number) => number | null
  criticalSpeedMetersPerSecond?: number
  distanceCapacityMeters?: number
  powerLawExponent?: number
}

export type DistanceAnalysisOptions<Context> = {
  context: Context
  asOfLocalDate: string
  targetDistancesMeters?: readonly number[]
}

export type BikeAnalysisOptions = DistanceAnalysisOptions<CyclingContext> & {
  weightKg: number | null
}

export type DistanceActivityPerformancePoint = {
  activityId: string
  localDate: string
  speedKilometersPerHour: number
}

const maximumModelError = 0.1
const performanceWindowMonths = 3

function preferBenchmarks<T extends { training: ActualTraining }>(
  samples: T[],
): T[] {
  const benchmarks = samples.filter((sample) => sample.training.isBenchmark)
  return benchmarks.length > 0 ? benchmarks : samples
}

const insufficient = (
  availableAnchors: number,
  requiredAnchors = 3,
): InsufficientPerformanceAnalysis => ({
  status: 'insufficient-data',
  availableAnchors,
  requiredAnchors,
})

export function linearRegression(
  points: readonly [number, number][],
): LinearFit | null {
  if (points.length < 2) {
    return null
  }
  const meanX = points.reduce((sum, [x]) => sum + x, 0) / points.length
  const meanY = points.reduce((sum, [, y]) => sum + y, 0) / points.length
  const varianceX = points.reduce((sum, [x]) => sum + (x - meanX) ** 2, 0)
  if (varianceX === 0) {
    return null
  }
  const covariance = points.reduce(
    (sum, [x, y]) => sum + (x - meanX) * (y - meanY),
    0,
  )
  const slope = covariance / varianceX
  return { slope, intercept: meanY - slope * meanX }
}

export function isComparableContinuousTraining(
  training: ActualTraining,
  discipline: Discipline,
  context: TrainingContext,
  asOfLocalDate: string,
  metric: 'distance' | 'power',
  variant: { isWalk?: boolean; allowIncline?: boolean; intervals?: boolean } = {},
) {
  const baseAvailability =
    training.analyticsAvailableFromLocalDate ?? training.localDate
  const metricAvailability =
    metric === 'distance'
      ? training.distanceAnalyticsAvailableFromLocalDate
      : training.powerAnalyticsAvailableFromLocalDate
  return (
    training.discipline === discipline &&
    Boolean(training.isWalk) === Boolean(variant.isWalk) &&
    (variant.allowIncline || !(training.inclinePercent ?? 0)) &&
    (training.context === context ||
      (training.context === null &&
        defaultTrainingContexts[discipline] === context)) &&
    training.intervals.length > 0 === Boolean(variant.intervals) &&
    baseAvailability <= asOfLocalDate &&
    (metricAvailability ?? baseAvailability) <= asOfLocalDate &&
    training.localDate <= asOfLocalDate
  )
}

export function getDistanceActivityPerformancePoints(
  trainings: readonly ActualTraining[],
  options: {
    discipline: Discipline
    context: TrainingContext
    fromLocalDate: string
    asOfLocalDate: string
  },
): DistanceActivityPerformancePoint[] {
  return trainings.flatMap((training) => {
    if (
      !isComparableContinuousTraining(
        training,
        options.discipline,
        options.context,
        options.asOfLocalDate,
        'distance',
      ) ||
      training.localDate < options.fromLocalDate ||
      training.durationSeconds === null ||
      !Number.isFinite(training.durationSeconds) ||
      training.durationSeconds <= 0 ||
      training.distanceMeters === null ||
      !Number.isFinite(training.distanceMeters) ||
      training.distanceMeters <= 0
    ) {
      return []
    }
    return [
      {
        activityId: training.id,
        localDate: training.localDate,
        speedKilometersPerHour:
          (training.distanceMeters / training.durationSeconds) * 3.6,
      },
    ]
  })
}

function eligibleDistanceSamples(
  trainings: readonly ActualTraining[],
  discipline: Discipline,
  context: TrainingContext,
  asOfLocalDate: string,
): DistanceSample[] {
  const windowStart = getRollingMonthWindowStart(
    asOfLocalDate,
    performanceWindowMonths,
  )
  return trainings.flatMap((training) => {
    if (
      !isComparableContinuousTraining(
        training,
        discipline,
        context,
        asOfLocalDate,
        'distance',
      ) ||
      !isInLocalDateWindow(training.localDate, windowStart, asOfLocalDate) ||
      training.durationSeconds === null ||
      !Number.isFinite(training.durationSeconds) ||
      training.durationSeconds <= 0 ||
      training.distanceMeters === null ||
      !Number.isFinite(training.distanceMeters) ||
      training.distanceMeters <= 0
    ) {
      return []
    }
    return [
      {
        training,
        durationSeconds: training.durationSeconds,
        distanceMeters: training.distanceMeters,
      },
    ]
  })
}

function durationBucket(durationSeconds: number): number {
  return Math.floor(Math.log2(Math.max(durationSeconds, 60) / 60))
}

function selectDistanceAnchors(
  samples: readonly DistanceSample[],
): DistanceSample[] {
  const fastestByDistance = new Map<number, DistanceSample>()
  samples.forEach((sample) => {
    const current = fastestByDistance.get(sample.distanceMeters)
    if (!current || sample.durationSeconds < current.durationSeconds) {
      fastestByDistance.set(sample.distanceMeters, sample)
    }
  })

  const strongestByDuration = new Map<number, DistanceSample>()
  fastestByDistance.forEach((sample) => {
    const bucket = durationBucket(sample.durationSeconds)
    const current = strongestByDuration.get(bucket)
    const speed = sample.distanceMeters / sample.durationSeconds
    const currentSpeed = current
      ? current.distanceMeters / current.durationSeconds
      : 0
    if (!current || speed > currentSpeed) {
      strongestByDuration.set(bucket, sample)
    }
  })
  return [...strongestByDuration.values()].sort(
    (left, right) => left.durationSeconds - right.durationSeconds,
  )
}

function hasDistanceDiversity(samples: readonly DistanceSample[]): boolean {
  if (samples.length < 3) {
    return false
  }
  const distances = samples.map((sample) => sample.distanceMeters)
  const durations = samples.map((sample) => sample.durationSeconds)
  return (
    Math.max(...distances) / Math.min(...distances) >= 1.5 &&
    Math.max(...durations) / Math.min(...durations) >= 2
  )
}

function fitPowerLaw(samples: readonly DistanceSample[]): DistanceModel | null {
  const fit = linearRegression(
    samples.map((sample) => [
      Math.log(sample.distanceMeters),
      Math.log(sample.durationSeconds),
    ]),
  )
  if (!fit || fit.slope < 1 || fit.slope > 1.5) {
    return null
  }
  const coefficient = Math.exp(fit.intercept)
  return {
    kind: 'power-law',
    powerLawExponent: fit.slope,
    predict: (distanceMeters) => coefficient * distanceMeters ** fit.slope,
  }
}

function crossValidationError(
  samples: readonly DistanceSample[],
  fitModel: (subset: readonly DistanceSample[]) => DistanceModel | null,
): number {
  const relativeErrors = samples.map((sample, heldOutIndex) => {
    const model = fitModel(samples.filter((_, index) => index !== heldOutIndex))
    const predicted = model?.predict(sample.distanceMeters)
    return predicted === null || predicted === undefined
      ? Number.POSITIVE_INFINITY
      : Math.abs(predicted - sample.durationSeconds) / sample.durationSeconds
  })
  return relativeErrors.reduce((sum, error) => sum + error, 0) / samples.length
}

function buildDistanceResult(
  model: DistanceModel,
  anchors: readonly DistanceSample[],
  targetDistances: readonly number[],
  supportingTrainingCount = anchors.length,
  allowPartialEstimates = false,
): DistancePerformanceAnalysis | null {
  const distances = anchors.map((anchor) => anchor.distanceMeters)
  const minimumDistance = Math.min(...distances)
  const maximumDistance = Math.max(...distances)
  const estimates = targetDistances.flatMap<PerformanceEstimate>(
    (targetDistance) => {
      if (allowPartialEstimates && (
        !Number.isFinite(targetDistance) || targetDistance <= 0 ||
        targetDistance > maximumDistance * 4
      )) return []
      const predictedDuration = model.predict(targetDistance)
      return predictedDuration === null ||
        !Number.isFinite(predictedDuration) ||
        predictedDuration <= 0
        ? []
        : [
            {
              targetDistanceMeters: targetDistance,
              predictedDurationSeconds: predictedDuration,
              ...(allowPartialEstimates
                ? {
                    extrapolated:
                      targetDistance < minimumDistance ||
                      targetDistance > maximumDistance,
                  }
                : {}),
            },
          ]
    },
  )
  if (
    estimates.length === 0 ||
    (!allowPartialEstimates && estimates.length !== targetDistances.length)
  ) {
    return null
  }

  return {
    status: 'ready',
    basis: anchors.every((sample) => sample.training.isBenchmark)
      ? 'benchmark'
      : 'training',
    model: model.kind,
    anchorIds: anchors.map((sample) => sample.training.id),
    supportingTrainingCount,
    estimates,
    criticalSpeedMetersPerSecond: model.criticalSpeedMetersPerSecond,
    distanceCapacityMeters: model.distanceCapacityMeters,
    powerLawExponent: model.powerLawExponent,
  }
}

function fastestAtDistance(
  samples: readonly DistanceSample[],
  distanceMeters: number,
): DistanceSample | null {
  return (
    samples
      .filter((sample) => sample.distanceMeters === distanceMeters)
      .sort((left, right) => left.durationSeconds - right.durationSeconds)[0] ??
    null
  )
}

function fitCss(
  twoHundred: DistanceSample,
  fourHundred: DistanceSample,
): DistanceModel | null {
  const timeDifference =
    fourHundred.durationSeconds - twoHundred.durationSeconds
  if (timeDifference <= 0) {
    return null
  }
  const criticalSpeed = 200 / timeDifference
  const distanceCapacity = 200 - criticalSpeed * twoHundred.durationSeconds
  if (criticalSpeed <= 0 || distanceCapacity < 0) {
    return null
  }
  return {
    kind: 'critical-swim-speed',
    criticalSpeedMetersPerSecond: criticalSpeed,
    distanceCapacityMeters: distanceCapacity,
    predict: (distanceMeters) => {
      const duration = (distanceMeters - distanceCapacity) / criticalSpeed
      return duration > 0 ? duration : null
    },
  }
}

// Shorter sets such as 50-m drills sit outside the CSS duration range.
const minimumSwimPhaseMeters = 200

/** Work phases of interval swims from 200 m as separate efforts. */
function eligibleSwimPhaseSamples(
  trainings: readonly ActualTraining[],
  context: SwimmingContext,
  asOfLocalDate: string,
): DistanceSample[] {
  const windowStart = getRollingMonthWindowStart(asOfLocalDate, performanceWindowMonths)
  return trainings.flatMap((training) =>
    isComparableContinuousTraining(training, 'swim', context, asOfLocalDate, 'distance', {
      intervals: true,
    }) && isInLocalDateWindow(training.localDate, windowStart, asOfLocalDate)
      ? training.intervals.flatMap((phase) =>
          phase.kind === 'work' &&
          (phase.durationSeconds ?? 0) > 0 &&
          (phase.distanceMeters ?? 0) >= minimumSwimPhaseMeters
            ? [
                {
                  training,
                  durationSeconds: phase.durationSeconds!,
                  distanceMeters: phase.distanceMeters!,
                },
              ]
            : [],
        )
      : [],
  )
}

export function analyzeSwim(
  trainings: readonly ActualTraining[],
  options: DistanceAnalysisOptions<SwimmingContext>,
): DistancePerformanceAnalysis | InsufficientPerformanceAnalysis {
  const samples = preferBenchmarks([
    ...eligibleDistanceSamples(
      trainings,
      'swim',
      options.context,
      options.asOfLocalDate,
    ),
    ...eligibleSwimPhaseSamples(trainings, options.context, options.asOfLocalDate),
  ])
  const anchors = selectDistanceAnchors(samples)
  const twoHundred = fastestAtDistance(samples, 200)
  const fourHundred = fastestAtDistance(samples, 400)
  const css = twoHundred && fourHundred ? fitCss(twoHundred, fourHundred) : null
  const cssAnchors: DistanceSample[] = []
  if (css && twoHundred && fourHundred) {
    cssAnchors.push(
      twoHundred,
      fourHundred,
      ...anchors.filter(
        (sample) => sample !== twoHundred && sample !== fourHundred,
      ),
    )
  }
  const cssValidated =
    css &&
    cssAnchors.length >= 2 &&
    (cssAnchors.every((sample) => sample.training.isBenchmark) ||
      cssAnchors.length >= 3) &&
    cssAnchors.every(
      (sample) =>
        Math.abs(
          (css.predict(sample.distanceMeters) ?? 0) - sample.durationSeconds,
        ) /
          sample.durationSeconds <=
        maximumModelError,
    )
  const powerLaw =
    hasDistanceDiversity(anchors) &&
    crossValidationError(anchors, fitPowerLaw) <= maximumModelError
      ? fitPowerLaw(anchors)
      : null
  const model = cssValidated ? css : powerLaw
  const modelAnchors = cssValidated ? cssAnchors : anchors
  if (!model)
    return insufficient(
      anchors.length,
      samples.some((sample) => sample.training.isBenchmark) ? 2 : 3,
    )
  return (
    buildDistanceResult(
      model,
      modelAnchors,
      options.targetDistancesMeters ?? [750, 1_500],
      samples.length,
      options.targetDistancesMeters !== undefined,
    ) ??
    insufficient(modelAnchors.length)
  )
}

function eligiblePowerSamples(
  trainings: readonly ActualTraining[],
  context: CyclingContext,
  asOfLocalDate: string,
): PowerSample[] {
  const windowStart = getRollingMonthWindowStart(
    asOfLocalDate,
    performanceWindowMonths,
  )
  return trainings.flatMap((training) => {
    if (
      !isComparableContinuousTraining(
        training,
        'bike',
        context,
        asOfLocalDate,
        'power',
      ) ||
      !isInLocalDateWindow(training.localDate, windowStart, asOfLocalDate) ||
      training.durationSeconds === null ||
      !Number.isFinite(training.durationSeconds) ||
      training.durationSeconds <= 0 ||
      training.averagePowerWatts === null ||
      !Number.isFinite(training.averagePowerWatts) ||
      training.averagePowerWatts <= 0
    ) {
      return []
    }
    return [
      {
        training,
        durationSeconds: training.durationSeconds,
        averagePowerWatts: training.averagePowerWatts,
      },
    ]
  })
}

function selectPowerAnchors(samples: readonly PowerSample[]): PowerSample[] {
  const strongestByDuration = new Map<number, PowerSample>()
  samples.forEach((sample) => {
    const bucket = durationBucket(sample.durationSeconds)
    const current = strongestByDuration.get(bucket)
    if (!current || sample.averagePowerWatts > current.averagePowerWatts) {
      strongestByDuration.set(bucket, sample)
    }
  })
  return [...strongestByDuration.values()].sort(
    (left, right) => left.durationSeconds - right.durationSeconds,
  )
}

function analyzeBikePower(
  anchors: readonly PowerSample[],
  weightKg: number | null,
): BikePowerAnalysis | null {
  if (
    anchors.length < 3 ||
    anchors.at(-1)!.durationSeconds / anchors[0].durationSeconds < 2
  ) {
    return null
  }
  const fit = linearRegression(
    anchors.map((sample) => [
      sample.durationSeconds,
      sample.averagePowerWatts * sample.durationSeconds,
    ]),
  )
  if (
    !fit ||
    fit.slope <= 0 ||
    fit.intercept <= 0 ||
    anchors.some(
      (sample) =>
        Math.abs(
          fit.slope +
            fit.intercept / sample.durationSeconds -
            sample.averagePowerWatts,
        ) /
          sample.averagePowerWatts >
        maximumModelError,
    )
  ) {
    return null
  }
  return {
    status: 'ready',
    basis: anchors.every((sample) => sample.training.isBenchmark)
      ? 'benchmark'
      : 'training',
    model: 'critical-power',
    anchorIds: anchors.map((sample) => sample.training.id),
    criticalPowerWatts: fit.slope,
    criticalPowerWattsPerKg:
      weightKg !== null && weightKg > 0 ? fit.slope / weightKg : null,
    workCapacityJoules: fit.intercept,
  }
}

function analyzeBikeDistance(
  samples: readonly DistanceSample[],
  targetDistancesMeters: readonly number[] | undefined,
): BikeDistanceAnalysis | null {
  const anchors = selectDistanceAnchors(samples)
  if (!hasDistanceDiversity(anchors)) {
    return null
  }
  const model = fitPowerLaw(anchors)
  if (
    !model ||
    crossValidationError(anchors, fitPowerLaw) > maximumModelError
  ) {
    return null
  }
  const result = buildDistanceResult(
    model,
    anchors,
    targetDistancesMeters?.filter((distance) =>
      distance <= Math.max(...anchors.map((anchor) => anchor.distanceMeters)) * 2,
    ) ?? [20_000, 40_000],
    samples.length,
    targetDistancesMeters !== undefined,
  )
  return result?.model === 'power-law' ? (result as BikeDistanceAnalysis) : null
}

export function analyzeBike(
  trainings: readonly ActualTraining[],
  options: BikeAnalysisOptions,
): BikePerformanceAnalysis {
  const powerSamples = eligiblePowerSamples(
    trainings,
    options.context,
    options.asOfLocalDate,
  )
  const powerAnchors = selectPowerAnchors(
    preferBenchmarks(powerSamples.filter(
      (sample) =>
        sample.durationSeconds >= 120 && sample.durationSeconds <= 1200,
    )),
  )
  const powerResult = analyzeBikePower(powerAnchors, options.weightKg)
  const distanceSamples = eligibleDistanceSamples(
    trainings,
    'bike',
    options.context,
    options.asOfLocalDate,
  )
  const distanceResult = analyzeBikeDistance(
    preferBenchmarks(distanceSamples),
    options.targetDistancesMeters,
  )
  if (powerResult) {
    return options.targetDistancesMeters && distanceResult
      ? { ...powerResult, distanceAnalysis: distanceResult }
      : powerResult
  }
  return (
    distanceResult ??
    insufficient(
      Math.max(
        powerAnchors.length,
        selectDistanceAnchors(distanceSamples).length,
      ),
    )
  )
}
