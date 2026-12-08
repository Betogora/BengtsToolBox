import { describe, expect, it } from 'vitest'

import type {
  ActualTraining,
  Discipline,
  TrainingContext,
} from '@/apps/triathlon-tracker/types'
import {
  analyzeBike,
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

describe('cycling performance', () => {
  it('keeps independent distance-time estimates alongside CP without a power-to-speed conversion', () => {
    const trainings = [180, 600, 1_200].map((duration, index) =>
      performance(`bike-${index + 1}`, 'bike', 'outdoor', duration, duration * 10, 250 + 20_000 / duration),
    )
    trainings.push(
      performance('bike-4', 'bike', 'outdoor', 900, 10_000),
      performance('bike-5', 'bike', 'outdoor', 1_880, 20_000),
      performance('bike-6', 'bike', 'outdoor', 3_920, 40_000),
    )
    trainings.slice(0, 3).forEach((training) => {
      training.distanceMeters = null
      training.isBenchmark = true
    })
    const result = analyzeBike(trainings, {
      context: 'outdoor', asOfLocalDate: '2026-08-22', weightKg: null,
      targetDistancesMeters: [20_000, 40_000],
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready' || result.model !== 'critical-power') return
    expect(result.criticalPowerWatts).toBeCloseTo(250)
    expect(result.basis).toBe('benchmark')
    expect(result.distanceAnalysis?.estimates.map((estimate) => estimate.targetDistanceMeters)).toEqual([20_000, 40_000])
    expect(result.distanceAnalysis?.estimates.every((estimate) => estimate.extrapolated === false)).toBe(true)
    expect(result.distanceAnalysis?.basis).toBe('training')
    expect(result.distanceAnalysis?.anchorIds).toEqual(['bike-4', 'bike-5', 'bike-6'])
  })

  it('fits CP and W-prime and derives W/kg only with a weight', () => {
    const cp = 250
    const workCapacity = 20_000
    const trainings = [180, 600, 1_200].map((duration, index) =>
      performance(
        `bike-${index + 1}`,
        'bike',
        'indoor',
        duration,
        duration * 10,
        cp + workCapacity / duration,
      ),
    )
    const result = analyzeBike(trainings, {
      context: 'indoor',
      asOfLocalDate: '2026-08-22',
      weightKg: 80,
    })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready' || result.model !== 'critical-power') return
    expect(result.criticalPowerWatts).toBeCloseTo(250, 8)
    expect(result.workCapacityJoules).toBeCloseTo(20_000, 8)
    expect(result.criticalPowerWattsPerKg).toBeCloseTo(3.125, 8)
  })

  it('falls back to an individual distance-time model without power data', () => {
    const result = analyzeBike(
      [
        performance('bike-1', 'bike', 'outdoor', 900, 10_000),
        performance('bike-2', 'bike', 'outdoor', 1_880, 20_000),
        performance('bike-3', 'bike', 'outdoor', 3_920, 40_000),
      ],
      {
        context: 'outdoor',
        asOfLocalDate: '2026-08-22',
        weightKg: null,
      },
    )

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.model).toBe('power-law')
    if (result.model === 'power-law') {
      expect(
        result.estimates.map((estimate) => estimate.targetDistanceMeters),
      ).toEqual([20_000, 40_000])
    }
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

  it('keeps valid power anchors when a benchmark lies outside the CP duration range', () => {
    const trainings = [300, 600, 1200].map((duration, index) =>
      performance(`bike-${index + 1}`, 'bike', 'outdoor', duration, duration * 10, 250 + 18000 / duration))
    trainings.push({ ...performance('bike-4', 'bike', 'outdoor', 1800, 18000, 270), isBenchmark: true })
    const result = analyzeBike(trainings, { context: 'outdoor', asOfLocalDate: '2026-08-22', weightKg: null })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.anchorIds).toEqual(['bike-1', 'bike-2', 'bike-3'])
  })

  it('leitet Critical Power nicht aus Sprints oder langen lockeren Ausfahrten ab', () => {
    const result = analyzeBike(
      [30, 60, 3600].map((duration, index) => ({
        ...performance(
          `bike-${index + 1}`,
          'bike',
          'indoor',
          duration,
          0,
          250 + 20000 / duration,
        ),
        distanceMeters: null,
        isBenchmark: true,
      })),
      { context: 'indoor', asOfLocalDate: '2026-08-22', weightKg: null },
    )
    expect(result.status).toBe('insufficient-data')
  })
})
