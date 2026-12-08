import type {
  ActualTraining,
  Discipline,
  TrainingContext,
} from '@/apps/triathlon-tracker/types'
import { isComparableContinuousTraining } from './performance'

export const personalRecordDistances = {
  swim: [200, 400, 750, 1_500],
  bike: [20_000, 40_000],
  run: [1_000, 5_000, 10_000, 21_097.5, 42_195],
} as const satisfies Record<Discipline, readonly number[]>

export const personalRecordPowerDurations = [300, 1_200] as const

/** `interval`: taken from a work phase at its average speed or power. */
export type RecordSource = 'training' | 'interval'

export type DistanceRecord = {
  trainingId: string
  localDate: string
  durationSeconds: number
  source: RecordSource
}

export type PowerRecord = {
  trainingId: string
  localDate: string
  averagePowerWatts: number
  source: RecordSource
}

export type PersonalRecords = {
  distanceRecords: { targetDistanceMeters: number; record: DistanceRecord | null }[]
  powerRecords: { targetDurationSeconds: number; record: PowerRecord | null }[]
}

type Effort = {
  training: ActualTraining
  durationSeconds: number
  distanceMeters: number | null
  averagePowerWatts: number | null
  source: RecordSource
}

const isPositive = (value: number | null | undefined): value is number =>
  value !== null && value !== undefined && Number.isFinite(value) && value > 0

function isEarlier(candidate: Effort, current: { localDate: string; trainingId: string }) {
  return (
    candidate.training.localDate < current.localDate ||
    (candidate.training.localDate === current.localDate &&
      candidate.training.id < current.trainingId)
  )
}

export function getPersonalRecords(
  trainings: readonly ActualTraining[],
  options: {
    discipline: Discipline
    context: TrainingContext
    asOfLocalDate: string
  },
): PersonalRecords {
  const comparable = (
    training: ActualTraining,
    metric: 'distance' | 'power',
    intervals: boolean,
  ) =>
    isComparableContinuousTraining(
      training,
      options.discipline,
      options.context,
      options.asOfLocalDate,
      metric,
      { intervals },
    )
  const efforts = (metric: 'distance' | 'power'): Effort[] =>
    trainings.flatMap((training): Effort[] => {
      if (comparable(training, metric, false)) {
        return isPositive(training.durationSeconds)
          ? [
              {
                training,
                durationSeconds: training.durationSeconds,
                distanceMeters: training.distanceMeters,
                averagePowerWatts: training.averagePowerWatts,
                source: 'training',
              },
            ]
          : []
      }
      if (!comparable(training, metric, true)) return []
      return training.intervals.flatMap((phase): Effort[] =>
        phase.kind === 'work' && isPositive(phase.durationSeconds)
          ? [
              {
                training,
                durationSeconds: phase.durationSeconds,
                distanceMeters: phase.distanceMeters,
                averagePowerWatts: phase.averagePowerWatts,
                source: 'interval',
              },
            ]
          : [],
      )
    })

  const distanceEfforts = efforts('distance')
  const distanceRecords = personalRecordDistances[options.discipline].map(
    (targetDistanceMeters) => {
      let record: DistanceRecord | null = null
      for (const effort of distanceEfforts) {
        if (!isPositive(effort.distanceMeters)) continue
        // Whole sessions count only at their exact distance; a phase holds
        // its average speed, so any shorter target fits inside it.
        const durationSeconds =
          effort.source === 'training'
            ? effort.distanceMeters === targetDistanceMeters
              ? effort.durationSeconds
              : null
            : effort.distanceMeters >= targetDistanceMeters
              ? (effort.durationSeconds * targetDistanceMeters) / effort.distanceMeters
              : null
        if (
          durationSeconds !== null &&
          (!record ||
            durationSeconds < record.durationSeconds ||
            (durationSeconds === record.durationSeconds && isEarlier(effort, record)))
        ) {
          record = {
            trainingId: effort.training.id,
            localDate: effort.training.localDate,
            durationSeconds,
            source: effort.source,
          }
        }
      }
      return { targetDistanceMeters, record }
    },
  )

  const powerEfforts = options.discipline === 'bike' ? efforts('power') : []
  const powerRecords =
    options.discipline === 'bike'
      ? personalRecordPowerDurations.map((targetDurationSeconds) => {
          let record: PowerRecord | null = null
          for (const effort of powerEfforts) {
            const fits =
              effort.source === 'training'
                ? effort.durationSeconds === targetDurationSeconds
                : effort.durationSeconds >= targetDurationSeconds
            if (!fits || !isPositive(effort.averagePowerWatts)) continue
            if (
              !record ||
              effort.averagePowerWatts > record.averagePowerWatts ||
              (effort.averagePowerWatts === record.averagePowerWatts &&
                isEarlier(effort, record))
            ) {
              record = {
                trainingId: effort.training.id,
                localDate: effort.training.localDate,
                averagePowerWatts: effort.averagePowerWatts,
                source: effort.source,
              }
            }
          }
          return { targetDurationSeconds, record }
        })
      : []

  return { distanceRecords, powerRecords }
}
