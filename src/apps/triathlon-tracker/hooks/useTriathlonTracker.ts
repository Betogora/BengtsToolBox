import { useMemo } from 'react'

import {
  addDaysToLocalDate,
  getCurrentLocalDate,
  getWeekStartLocalDate,
} from '@/apps/triathlon-tracker/domain/dates'
import {
  validateActualTraining,
  validatePlannedTraining,
  validateSettings,
} from '@/apps/triathlon-tracker/domain/validation'
import type {
  ActualTraining,
  PlannedTraining,
  TrackerSettings,
} from '@/apps/triathlon-tracker/types'
import { editLockedResult, useEditUnlock } from '@/apps/shared/useEditUnlock'
import { createRandomId } from '@/apps/shared/utils'
import { firebasePaths } from '@/lib/firebase/paths'
import { commitSyncBatch } from '@/lib/firebase/syncBatch'
import { SyncError, syncFailure, type SyncResult } from '@/lib/firebase/syncError'
import { useAnonymousSession } from '@/lib/firebase/useAnonymousSession'
import { useFirestoreCollection } from '@/lib/firebase/useFirestoreCollection'
import { useFirestoreDoc } from '@/lib/firebase/useFirestoreDoc'
import { useActiveLobbyId } from '@/lobbies/LobbyContext'

export type PlannedTrainingInput = Omit<
  PlannedTraining,
  'id' | 'lastUpdatedBy' | 'position'
>

export type ActualTrainingInput = Omit<
  ActualTraining,
  | 'analyticsAvailableFromLocalDate'
  | 'distanceAnalyticsAvailableFromLocalDate'
  | 'id'
  | 'lastUpdatedBy'
  | 'position'
  | 'powerAnalyticsAvailableFromLocalDate'
>

export type TrackerSettingsInput = Pick<
  TrackerSettings,
  | 'weightKg'
  | 'restingHeartRateBpm'
  | 'maxHeartRateBpm'
  | 'planPaceSecondsPerKilometer'
>

type StoredActualTraining = Omit<ActualTraining, 'context'> & {
  context: ActualTraining['context'] | 'track'
}

export type PlannedWeekCopyPreview = {
  sourceWeekStartLocalDate: string
  targetWeekStartLocalDate: string
  sourceTrainings: PlannedTraining[]
  existingTargetTrainings: PlannedTraining[]
  copies: PlannedTrainingInput[]
}

export const initialTrackerSettings: TrackerSettings = {
  schemaVersion: 1,
  weightKg: null,
}

function rejectedWrite(message: string) {
  return Promise.resolve(
    syncFailure(
      undefined,
      new SyncError(
        message,
        'firestore',
        'set-item',
        'write-rejected',
        false,
      ),
    ),
  )
}

function compareTrainings(
  left: Pick<PlannedTraining, 'position' | 'startMinutes'>,
  right: Pick<PlannedTraining, 'position' | 'startMinutes'>,
) {
  return (
    (left.startMinutes ?? Number.MAX_SAFE_INTEGER) -
      (right.startMinutes ?? Number.MAX_SAFE_INTEGER) ||
    left.position - right.position
  )
}

function getPerformanceAnalyticsChanges(
  training: ActualTraining,
  partial: Partial<ActualTrainingInput>,
) {
  const structuralFields = [
    'isBenchmark',
    'isWalk',
    'inclinePercent',
    'localDate',
    'discipline',
    'context',
    'durationSeconds',
  ] as const

  const normalized = (field: (typeof structuralFields)[number], value: unknown) =>
    field === 'isWalk' ? Boolean(value) : (value ?? null)
  const structural = structuralFields.some(
    (field) =>
      field in partial &&
      normalized(field, partial[field]) !== normalized(field, training[field]),
  ) || (
    'intervals' in partial &&
    JSON.stringify(partial.intervals) !== JSON.stringify(training.intervals)
  )
  return {
    structural,
    distance:
      'distanceMeters' in partial &&
      partial.distanceMeters !== training.distanceMeters,
    power:
      'averagePowerWatts' in partial &&
      partial.averagePowerWatts !== training.averagePowerWatts,
  }
}

function toPlannedTrainingInput(
  training: PlannedTraining,
  localDate: string,
): PlannedTrainingInput {
  const { id, lastUpdatedBy, position, ...input } = training

  void id
  void lastUpdatedBy
  void position

  return { ...input, localDate }
}

export function createPlannedWeekCopyPreview(
  plannedTrainings: PlannedTraining[],
  sourceLocalDate: string,
  targetLocalDate: string,
): PlannedWeekCopyPreview {
  const sourceWeekStartLocalDate = getWeekStartLocalDate(sourceLocalDate)
  const targetWeekStartLocalDate = getWeekStartLocalDate(targetLocalDate)
  const sourceWeekEnd = addDaysToLocalDate(sourceWeekStartLocalDate, 6)
  const targetWeekEnd = addDaysToLocalDate(targetWeekStartLocalDate, 6)
  const sourceTrainings = plannedTrainings
    .filter(
      (training) =>
        training.localDate >= sourceWeekStartLocalDate &&
        training.localDate <= sourceWeekEnd,
    )
    .sort(compareTrainings)
  const existingTargetTrainings = plannedTrainings
    .filter(
      (training) =>
        training.localDate >= targetWeekStartLocalDate &&
        training.localDate <= targetWeekEnd,
    )
    .sort(compareTrainings)

  const copies =
    sourceWeekStartLocalDate === targetWeekStartLocalDate
      ? []
      : sourceTrainings.map((training) => {
          const sourceDayOffset = Math.round(
            (Date.parse(`${training.localDate}T00:00:00Z`) -
              Date.parse(`${sourceWeekStartLocalDate}T00:00:00Z`)) /
              86_400_000,
          )

          return toPlannedTrainingInput(
            training,
            addDaysToLocalDate(targetWeekStartLocalDate, sourceDayOffset),
          )
        })

  return {
    sourceWeekStartLocalDate,
    targetWeekStartLocalDate,
    sourceTrainings,
    existingTargetTrainings,
    copies,
  }
}

export function useTriathlonTracker(lobbyId?: string) {
  const activeLobbyId = useActiveLobbyId(lobbyId)
  const session = useAnonymousSession()
  const editUnlock = useEditUnlock(activeLobbyId)
  const protect = <Args extends unknown[]>(
    write: (...args: Args) => Promise<SyncResult<void>>,
  ) => editUnlock.protect(write, editLockedResult(undefined))
  const statePath = useMemo(
    () => firebasePaths.triathlonTrackerState(activeLobbyId),
    [activeLobbyId],
  )
  const plannedTrainingsPath = useMemo(
    () => firebasePaths.triathlonTrackerPlannedTrainings(activeLobbyId),
    [activeLobbyId],
  )
  const actualTrainingsPath = useMemo(
    () => firebasePaths.triathlonTrackerActualTrainings(activeLobbyId),
    [activeLobbyId],
  )
  const settingsStore = useFirestoreDoc<TrackerSettings>(
    statePath,
    initialTrackerSettings,
  )
  const plannedTrainingsStore = useFirestoreCollection<PlannedTraining>(
    plannedTrainingsPath,
    [],
    'position',
  )
  const actualTrainingsStore = useFirestoreCollection<StoredActualTraining>(
    actualTrainingsPath,
    [],
    'position',
  )
  const actualTrainings = useMemo<ActualTraining[]>(
    () => actualTrainingsStore.data.map((training) => ({
      ...training,
      context: training.context === 'track' ? 'road' : training.context,
    })),
    [actualTrainingsStore.data],
  )

  const updateSettings = (partial: Partial<TrackerSettingsInput>) => {
    const nextSettings = { ...settingsStore.data, ...partial }
    if (validateSettings(nextSettings).some((issue) => issue.severity === 'error')) {
      return rejectedWrite('The tracker settings are invalid.')
    }
    return settingsStore.merge({ ...partial, updatedBy: session.userId })
  }

  const addPlannedTraining = (input: PlannedTrainingInput) => {
    if (validatePlannedTraining({ ...input, id: 'validation', position: 0 }).some(
      (issue) => issue.severity === 'error',
    )) return rejectedWrite('The planned training is invalid.')
    const position =
      plannedTrainingsStore.data.reduce(
        (maximum, training) => Math.max(maximum, training.position),
        0,
      ) + 1

    return plannedTrainingsStore.setItem(createRandomId(), {
      ...input,
      position,
      lastUpdatedBy: session.userId,
    })
  }

  const updatePlannedTraining = (
    id: string,
    partial: Partial<PlannedTrainingInput>,
  ) => {
    const training = plannedTrainingsStore.data.find((item) => item.id === id)
    if (!training) {
      return rejectedWrite('The planned training no longer exists.')
    }
    if (validatePlannedTraining({ ...training, ...partial }).some(
      (issue) => issue.severity === 'error',
    )) return rejectedWrite('The planned training is invalid.')
    const { id: ignoredId, ...storedTraining } = training
    void ignoredId
    return plannedTrainingsStore.setItem(id, {
      ...storedTraining,
      ...partial,
      lastUpdatedBy: session.userId,
    })
  }

  const deletePlannedTraining = (id: string) =>
    plannedTrainingsStore.deleteItem(id)

  const addActualTraining = (input: ActualTrainingInput) => {
    const position =
      actualTrainingsStore.data.reduce(
        (maximum, training) => Math.max(maximum, training.position),
        0,
      ) + 1
    const analyticsAvailableFromLocalDate = getCurrentLocalDate()
    const training: ActualTraining = {
      ...input,
      analyticsAvailableFromLocalDate,
      id: 'validation',
      position,
    }
    if (validateActualTraining(training).some((issue) => issue.severity === 'error')) {
      return rejectedWrite('The actual training is invalid.')
    }

    return actualTrainingsStore.setItem(createRandomId(), {
      ...input,
      analyticsAvailableFromLocalDate,
      position,
      lastUpdatedBy: session.userId,
    })
  }

  const updateActualTraining = (
    id: string,
    partial: Partial<ActualTrainingInput>,
  ) => {
    const training = actualTrainings.find((item) => item.id === id)
    if (!training) {
      return rejectedWrite('The actual training no longer exists.')
    }
    const nextTraining: ActualTraining = {
      ...training,
      ...partial,
      lastUpdatedBy: session.userId,
    }
    const analyticsChanges = getPerformanceAnalyticsChanges(training, partial)
    const analyticsChanged =
      analyticsChanges.structural || analyticsChanges.distance || analyticsChanges.power
    if (analyticsChanged) {
      const analyticsAvailableFromLocalDate = getCurrentLocalDate()
      if (analyticsChanges.structural) {
        nextTraining.analyticsAvailableFromLocalDate = analyticsAvailableFromLocalDate
      }
      if (analyticsChanges.distance) {
        nextTraining.distanceAnalyticsAvailableFromLocalDate = analyticsAvailableFromLocalDate
      }
      if (analyticsChanges.power) {
        nextTraining.powerAnalyticsAvailableFromLocalDate = analyticsAvailableFromLocalDate
      }
    }
    if (
      validateActualTraining(nextTraining).some(
        (issue) => issue.severity === 'error',
      )
    ) {
      return rejectedWrite('The actual training is invalid.')
    }
    const { id: ignoredId, ...storedTraining } = nextTraining
    void ignoredId
    return actualTrainingsStore.setItem(id, {
      ...storedTraining,
    })
  }

  const deleteActualTraining = (id: string) =>
    actualTrainingsStore.deleteItem(id)

  const restoreActualTraining = ({ id, ...training }: ActualTraining) =>
    actualTrainingsStore.setItem(id, training)

  const restorePlannedTraining = ({ id, ...training }: PlannedTraining) =>
    plannedTrainingsStore.setItem(id, training)

  const previewPlannedWeekCopy = (
    sourceWeekStartLocalDate: string,
    targetWeekStartLocalDate: string,
  ) =>
    createPlannedWeekCopyPreview(
      plannedTrainingsStore.data,
      sourceWeekStartLocalDate,
      targetWeekStartLocalDate,
    )

  const copyPlannedWeek = (preview: PlannedWeekCopyPreview) => {
    if (preview.copies.some((copy) => validatePlannedTraining({
      ...copy, id: 'validation', position: 0,
    }).some((issue) => issue.severity === 'error'))) {
      return rejectedWrite('The planned week contains invalid training.')
    }
    const nextPosition =
      plannedTrainingsStore.data.reduce(
        (maximum, training) => Math.max(maximum, training.position),
        0,
      ) + 1

    return commitSyncBatch((batch) => {
      preview.copies.forEach((copy, index) => {
        plannedTrainingsStore.setItem(
          createRandomId(),
          {
            ...copy,
            position: nextPosition + index,
            lastUpdatedBy: session.userId,
          },
          batch,
        )
      })
    })
  }

  return {
    actualTrainings,
    addActualTraining: protect(addActualTraining),
    addPlannedTraining: protect(addPlannedTraining),
    copyPlannedWeek: protect(copyPlannedWeek),
    deleteActualTraining: protect(deleteActualTraining),
    deletePlannedTraining: protect(deletePlannedTraining),
    editUnlock,
    error:
      settingsStore.error ??
      plannedTrainingsStore.error ??
      actualTrainingsStore.error ??
      session.error,
    isLoading:
      settingsStore.isLoading ||
      plannedTrainingsStore.isLoading ||
      actualTrainingsStore.isLoading,
    isPending:
      settingsStore.isPending ||
      plannedTrainingsStore.isPending ||
      actualTrainingsStore.isPending,
    plannedTrainings: plannedTrainingsStore.data,
    previewPlannedWeekCopy,
    restoreActualTraining: protect(restoreActualTraining),
    restorePlannedTraining: protect(restorePlannedTraining),
    session,
    settings: settingsStore.data,
    updateActualTraining: protect(updateActualTraining),
    updatePlannedTraining: protect(updatePlannedTraining),
    updateSettings: protect(updateSettings),
  }
}
