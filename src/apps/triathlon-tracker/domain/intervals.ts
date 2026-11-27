import {
  isQualityIntensity,
  type IntervalSegment,
  type QualityIntensity,
  type RunIntensity,
} from '@/apps/triathlon-tracker/types'
import {
  formatTrainingDurationInput,
  optionalNumber,
  parseTrainingDuration,
} from './units'

export function intervalKindAt(index: number): IntervalSegment['kind'] {
  return index % 2 === 0 ? 'rest' : 'work'
}

export type IntervalPhase = 'warm-up' | 'work' | 'recovery' | 'cool-down'

export function intervalPhaseAt(index: number, count: number): IntervalPhase {
  if (index % 2 === 1) return 'work'
  if (index === 0) return 'warm-up'
  return index === count - 1 ? 'cool-down' : 'recovery'
}

export type IntervalScheme = {
  warmUpSeconds: number
  repetitions: number
  workSeconds: number
  recoverySeconds: number
  coolDownSeconds: number
}

export const defaultIntervalScheme: IntervalScheme = {
  warmUpSeconds: 600,
  repetitions: 3,
  workSeconds: 240,
  recoverySeconds: 240,
  coolDownSeconds: 300,
}

export const maximumIntervalRepetitions = 49

const qualityWarmUpSeconds = 900
const qualityCoolDownSeconds = 600
const minimumCoolDownSeconds = 300

function qualityRecoverySeconds(
  intensity: QualityIntensity,
  workSeconds: number,
) {
  if (intensity === 'vo2max') return Math.min(workSeconds, 180)
  return Math.min(180, Math.max(60, Math.round(workSeconds / 5 / 30) * 30))
}

function qualityScheme(
  intensity: QualityIntensity,
  repetitions: number,
  workSeconds: number,
): IntervalScheme {
  return {
    warmUpSeconds: qualityWarmUpSeconds,
    repetitions,
    workSeconds,
    recoverySeconds: qualityRecoverySeconds(intensity, workSeconds),
    coolDownSeconds: qualityCoolDownSeconds,
  }
}

export const intervalSchemeDefaults: Record<RunIntensity, IntervalScheme> = {
  easy: defaultIntervalScheme,
  tempo: defaultIntervalScheme,
  threshold: qualityScheme('threshold', 3, 600),
  vo2max: qualityScheme('vo2max', 4, 240),
}

export function buildIntervalScheme(scheme: IntervalScheme): number[] {
  const durations = [scheme.warmUpSeconds]
  for (let repetition = 0; repetition < scheme.repetitions; repetition += 1) {
    if (repetition > 0) durations.push(scheme.recoverySeconds)
    durations.push(scheme.workSeconds)
  }
  if (scheme.coolDownSeconds > 0) durations.push(scheme.coolDownSeconds)
  return durations
}

function fitQualityScheme(
  scheme: IntervalScheme,
  plannedDurationSeconds: number | null,
): IntervalScheme {
  if (plannedDurationSeconds === null) return scheme
  const remaining =
    plannedDurationSeconds -
    scheme.warmUpSeconds -
    scheme.repetitions * scheme.workSeconds -
    (scheme.repetitions - 1) * scheme.recoverySeconds
  return {
    ...scheme,
    coolDownSeconds: Math.max(
      minimumCoolDownSeconds,
      Math.round(remaining / 30) * 30,
    ),
  }
}

function qualitySchemeFromLabel(
  label: string,
  intensity: QualityIntensity,
): IntervalScheme | null {
  const block = /(\d+(?:[.,]\d+)?)\s*(?:min|')/i.exec(label)
  if (block) {
    const workSeconds = Math.round(Number(block[1].replace(',', '.')) * 60)
    return workSeconds > 0 ? qualityScheme(intensity, 1, workSeconds) : null
  }
  // Distance tests such as "Test 5 km" are run continuously.
  if (/\d\s*km\b/i.test(label)) return null
  return intervalSchemeDefaults[intensity]
}

export function plannedIntervalScheme(
  label: string,
  plannedDurationSeconds: number | null,
  intensity: RunIntensity = 'easy',
): IntervalScheme | null {
  const match = /(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(?:min|')/i.exec(label)
  if (!match) {
    if (!isQualityIntensity(intensity)) return null
    const scheme = qualitySchemeFromLabel(label, intensity)
    return scheme && fitQualityScheme(scheme, plannedDurationSeconds)
  }
  const repetitions = Number(match[1])
  const workSeconds = Math.round(Number(match[2].replace(',', '.')) * 60)
  if (
    repetitions < 1 ||
    repetitions > maximumIntervalRepetitions ||
    workSeconds <= 0
  ) {
    return null
  }
  if (isQualityIntensity(intensity)) {
    return fitQualityScheme(
      qualityScheme(intensity, repetitions, workSeconds),
      plannedDurationSeconds,
    )
  }
  const { warmUpSeconds, coolDownSeconds } = defaultIntervalScheme
  const remaining =
    (plannedDurationSeconds ?? 0) -
    warmUpSeconds -
    coolDownSeconds -
    repetitions * workSeconds
  const fittedRecovery =
    repetitions > 1 ? Math.round(remaining / (repetitions - 1) / 30) * 30 : 0
  return {
    warmUpSeconds,
    repetitions,
    workSeconds,
    recoverySeconds: fittedRecovery >= 60 ? fittedRecovery : workSeconds,
    coolDownSeconds,
  }
}

/**
 * Average planned pace in s/km. Work phases of quality runs use the threshold
 * pace, tempo runs the mean speed of zone 2 and threshold, the rest zone 2.
 */
export function plannedRunPaceSeconds(
  paces: { run: number; threshold: number },
  intensity: RunIntensity,
  label: string,
  plannedDurationSeconds: number | null,
) {
  const tempoPace = 2 / (1 / paces.run + 1 / paces.threshold)
  const scheme =
    intensity === 'easy'
      ? null
      : plannedIntervalScheme(label, plannedDurationSeconds, intensity)
  if (!scheme) return intensity === 'tempo' ? tempoPace : paces.run
  const workPace = isQualityIntensity(intensity) ? paces.threshold : tempoPace
  const totalSeconds = buildIntervalScheme(scheme).reduce(
    (sum, seconds) => sum + seconds,
    0,
  )
  const workSeconds = scheme.repetitions * scheme.workSeconds
  const kilometers =
    workSeconds / workPace + (totalSeconds - workSeconds) / paces.run
  return totalSeconds / kilometers
}

export function intervalSegmentsFromScheme(
  scheme: IntervalScheme,
  createId: () => string,
): IntervalSegment[] {
  return buildIntervalScheme(scheme).map((durationSeconds, index) => ({
    id: createId(),
    position: index + 1,
    kind: intervalKindAt(index),
    durationSeconds,
    distanceMeters: null,
    averageHeartRateBpm: null,
    averagePowerWatts: null,
    endHeartRateBpm: null,
  }))
}

export function insertIntervalPair<Phase>(
  phases: readonly Phase[],
  createPhase: (kind: IntervalSegment['kind'], template: Phase | undefined) => Phase,
): Phase[] {
  if (phases.length === 0) return [createPhase('rest', undefined)]
  if (phases.length === 1) {
    return [
      ...phases,
      createPhase('work', undefined),
      createPhase('rest', undefined),
    ]
  }
  const lastOf = (matches: (index: number) => boolean) =>
    phases.findLast((_, index) => matches(index))
  const lastWork = lastOf((index) => intervalKindAt(index) === 'work')
  const lastRecovery = lastOf(
    (index) =>
      index > 0 && index < phases.length - 1 && intervalKindAt(index) === 'rest',
  )
  const endsEasy = intervalKindAt(phases.length - 1) === 'rest'
  const pair = [
    createPhase('rest', lastRecovery ?? lastWork),
    createPhase('work', lastWork),
  ]
  return endsEasy
    ? [...phases.slice(0, -1), ...pair, phases[phases.length - 1]]
    : [...phases, ...pair]
}

export function removeIntervalPhase<Phase>(
  phases: readonly Phase[],
  index: number,
): Phase[] {
  if (index <= 0 || index >= phases.length) return [...phases]
  if (intervalKindAt(index) === 'rest') {
    return index === phases.length - 1 ? phases.slice(0, -1) : [...phases]
  }
  const start = index > 1 ? index - 1 : index
  return [...phases.slice(0, start), ...phases.slice(start + 2)]
}

export function countWorkPhases(segments: readonly { kind: IntervalSegment['kind'] }[]) {
  return segments.filter((segment) => segment.kind === 'work').length
}

export function intervalDistanceMeters(
  durationSeconds: number | null,
  speedKilometersPerHour: number | null,
): number | null {
  if (durationSeconds === null || speedKilometersPerHour === null) return null
  return Math.round((durationSeconds * speedKilometersPerHour) / 0.36) / 10
}

export function intervalSpeedKilometersPerHour(
  segment: Pick<IntervalSegment, 'durationSeconds' | 'distanceMeters'>,
): number | null {
  if (
    segment.durationSeconds === null ||
    segment.durationSeconds <= 0 ||
    segment.distanceMeters === null
  ) {
    return null
  }
  return (
    Math.round((segment.distanceMeters / segment.durationSeconds) * 36) / 10
  )
}

export function intervalTotals(
  segments: readonly Pick<IntervalSegment, 'durationSeconds' | 'distanceMeters'>[],
) {
  const complete = (values: (number | null)[]) =>
    values.length > 0 && values.every((value) => value !== null)
      ? values.reduce<number>((sum, value) => sum + (value ?? 0), 0)
      : null
  return {
    durationSeconds: complete(segments.map((segment) => segment.durationSeconds)),
    distanceMeters: complete(segments.map((segment) => segment.distanceMeters)),
  }
}

export function elapsedAtPhaseEnds(
  durations: readonly (number | null)[],
): (number | null)[] {
  let elapsed: number | null = 0
  return durations.map((duration) => {
    elapsed = elapsed === null || duration === null ? null : elapsed + duration
    return elapsed
  })
}

export type IntervalDraft = {
  id: string
  kind: IntervalSegment['kind']
  durationMinutes: string
  distanceMeters: string
  /** km/h; running phases derive their distance from it. */
  speed: string
  averageHeartRateBpm: string
  averagePowerWatts: string
  endHeartRateBpm: string
}

const optionalText = (value: number | null | undefined) =>
  value == null ? '' : `${value}`

export function intervalToDraft(interval: IntervalSegment): IntervalDraft {
  return {
    id: interval.id,
    kind: interval.kind,
    durationMinutes: formatTrainingDurationInput(interval.durationSeconds),
    distanceMeters: optionalText(interval.distanceMeters),
    speed: optionalText(intervalSpeedKilometersPerHour(interval)),
    averageHeartRateBpm: optionalText(interval.averageHeartRateBpm),
    averagePowerWatts: optionalText(interval.averagePowerWatts),
    endHeartRateBpm: optionalText(interval.endHeartRateBpm),
  }
}

/** A speed of 0 km/h stands for a standing rest. */
export function parsePhaseSpeed(value: string) {
  const speed = optionalNumber(value)
  return speed !== null && speed >= 0 ? speed : null
}

/** An empty speed repeats the one of the previous phase of the same kind. */
export function inheritedPhaseSpeeds(phases: readonly IntervalDraft[]) {
  const speeds: (number | null)[] = []
  phases.forEach((phase, index) => {
    speeds.push(
      phase.speed.trim() === ''
        ? (speeds[index - 2] ?? null)
        : parsePhaseSpeed(phase.speed),
    )
  })
  return speeds
}

export function runIntervalSegments(phases: readonly IntervalDraft[]): IntervalSegment[] {
  const speeds = inheritedPhaseSpeeds(phases)
  return phases.map((phase, index) => {
    const durationSeconds = parseTrainingDuration(phase.durationMinutes)
    return {
      id: phase.id,
      position: index + 1,
      kind: intervalKindAt(index),
      durationSeconds,
      distanceMeters: intervalDistanceMeters(durationSeconds, speeds[index]),
      averageHeartRateBpm: optionalNumber(phase.averageHeartRateBpm),
      averagePowerWatts: optionalNumber(phase.averagePowerWatts),
      endHeartRateBpm: optionalNumber(phase.endHeartRateBpm),
    }
  })
}
