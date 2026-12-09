import { describe, expect, it } from 'vitest'

import type {
  ActualTraining,
  Discipline,
  TrainingContext,
} from '@/apps/triathlon-tracker/types'
import {
  analyzeSwim,
  getDistanceActivityPerformancePoints,
  isComparableContinuousTraining,
} from './performance'

function performance(
  id: string,
  discipline: Discipline,
  context: TrainingContext,
  durationSeconds: number,
  distanceMeters: number,
  averagePowerWatts: number | null = null,
): ActualTraining {
  return {
    id,
    position: Number(id.replace(/\D/g, '')) || 1,
    localDate: `2026-08-${(10 + (Number(id.replace(/\D/g, '')) || 1)).toString().padStart(2, '0')}`,
    startMinutes: null,
    discipline,
    context,
    durationSeconds,
    distanceMeters,
    averageHeartRateBpm: null,
    averagePowerWatts,
    rpe: null,
    intervals: [],
  }
}

describe('Vergleichbarkeit und Aktivitätspunkte', () => {
  it('trennt Distanz- und Leistungsverfügbarkeit nachgetragener Änderungen', () => {
    const edited = {
      ...performance('run-3', 'run', 'road', 1_200, 5_000),
      powerAnalyticsAvailableFromLocalDate: '2026-08-23',
    }
    expect(isComparableContinuousTraining(edited, 'run', 'road', '2026-08-22', 'distance')).toBe(true)
    expect(isComparableContinuousTraining(edited, 'run', 'road', '2026-08-22', 'power')).toBe(false)
  })

  it('ordnet ältere Radfahrten ohne Kontext dem Ergometer zu', () => {
    const ride = {
      ...performance('bike-1', 'bike', 'indoor', 1_200, 10_000),
      context: null,
    }
    expect(
      isComparableContinuousTraining(ride, 'bike', 'indoor', '2026-08-22', 'distance'),
    ).toBe(true)
    expect(
      isComparableContinuousTraining(ride, 'bike', 'outdoor', '2026-08-22', 'distance'),
    ).toBe(false)
  })

  it('keeps eligible activity points visible without enough model anchors', () => {
    const first = performance('run-1', 'run', 'road', 600, 2_500)
    const second = performance('run-2', 'run', 'road', 1_200, 5_000)
    const unavailable = performance('run-3', 'run', 'road', 1_800, 7_500)
    unavailable.analyticsAvailableFromLocalDate = '2026-08-23'

    const points = getDistanceActivityPerformancePoints(
      [first, second, unavailable],
      {
        discipline: 'run',
        context: 'road',
        fromLocalDate: '2026-08-01',
        asOfLocalDate: '2026-08-22',
      },
    )
    expect(points.map((point) => point.activityId)).toEqual(['run-1', 'run-2'])
    expect(points[0].speedKilometersPerHour).toBeCloseTo(15, 8)
    expect(points[1].speedKilometersPerHour).toBeCloseTo(15, 8)
  })
})

describe('swimming performance', () => {
  it('nimmt Belastungsphasen ab 200 m als CSS-Anker, kurze Technikserien nicht', () => {
    const phase = (id: string, distanceMeters: number, durationSeconds: number) => ({
      id,
      position: 1,
      kind: 'work' as const,
      durationSeconds,
      distanceMeters,
      averageHeartRateBpm: null,
      averagePowerWatts: null,
    })
    const set = {
      ...performance('swim-1', 'swim', 'pool-50', 900, 1_400),
      intervals: [
        phase('a', 200, 120),
        phase('b', 400, 260),
        phase('c', 800, 560),
        phase('drill', 50, 55),
      ],
    }
    const result = analyzeSwim([set], { context: 'pool-50', asOfLocalDate: '2026-08-22' })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.model).toBe('critical-swim-speed')
    expect(result.criticalSpeedMetersPerSecond).toBeCloseTo(200 / 140)
  })

  it('uses CSS only for a matching pool context and keeps a third anchor', () => {
    const result = analyzeSwim(
      [
        performance('swim-1', 'swim', 'pool-25', 120, 200),
        performance('swim-2', 'swim', 'pool-25', 260, 400),
        performance('swim-3', 'swim', 'pool-25', 520, 750),
        performance('swim-4', 'swim', 'pool-50', 450, 750),
      ],
      { context: 'pool-25', asOfLocalDate: '2026-08-22' },
    )

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.model).toBe('critical-swim-speed')
    expect(result.estimates[0].predictedDurationSeconds).toBeCloseTo(505, 6)
    expect(result.anchorIds).toHaveLength(3)
  })
})

describe('wissenschaftliche Modellgrenzen', () => {
  it('allows the maximal 200/400 m CSS benchmark pair and labels longer targets as extrapolations', () => {
    const result = analyzeSwim(
      [
        { ...performance('swim-1', 'swim', 'pool-50', 120, 200), isBenchmark: true },
        { ...performance('swim-2', 'swim', 'pool-50', 260, 400), isBenchmark: true },
      ],
      { context: 'pool-50', asOfLocalDate: '2026-08-22', targetDistancesMeters: [200, 400, 750, 1_500, 10_000] },
    )
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.model).toBe('critical-swim-speed')
    expect(result.basis).toBe('benchmark')
    expect(result.estimates.map((estimate) => estimate.extrapolated)).toEqual([false, false, true, true])
    expect(result.estimates[2].predictedDurationSeconds).toBeCloseTo(505)
  })
})
