import { describe, expect, it } from 'vitest'

import type { ActualTraining } from '@/apps/triathlon-tracker/types'
import { cyclingPowerAtSpeed, cyclingSpeedAtPower } from './cyclingPower'
import { getBikeEfficiencyTrend } from './efficiency'

function ride(
  id: string,
  localDate: string,
  durationSeconds: number,
  kilometersPerHour: number,
  averageHeartRateBpm: number | null,
): ActualTraining {
  return {
    id,
    position: 1,
    localDate,
    startMinutes: null,
    discipline: 'bike',
    context: 'indoor',
    durationSeconds,
    distanceMeters: (durationSeconds * kilometersPerHour) / 3.6,
    averageHeartRateBpm,
    averagePowerWatts: null,
    rpe: null,
    intervals: [],
  }
}

const options = {
  context: 'indoor' as const,
  fromLocalDate: '2026-09-01',
  asOfLocalDate: '2026-10-10',
  weightKg: 85,
}
const kmh = (metersPerSecond: number) => metersPerSecond * 3.6

describe('Radtempo bei gleichem Puls', () => {
  it('rechnet über geschätzte Leistung auf den Referenzpuls um und mittelt 28 Tage', () => {
    const trend = getBikeEfficiencyTrend(
      [
        ride('a', '2026-09-01', 3_600, 28, 140),
        ride('b', '2026-09-10', 3_600, 30, 140),
        ride('c', '2026-10-05', 3_600, 30, 150),
      ],
      options,
    )

    expect(trend?.referenceHeartRateBpm).toBe(140)
    expect(trend?.points.map((point) => point.activityId)).toEqual(['a', 'b', 'c'])
    expect(kmh(trend!.points[0].normalizedSpeedMetersPerSecond)).toBeCloseTo(28)
    expect(kmh(trend!.points[1].trendSpeedMetersPerSecond)).toBeCloseTo(29)
    const expected = cyclingSpeedAtPower(
      (cyclingPowerAtSpeed(30 / 3.6, 85) * 140) / 150,
      85,
    )
    expect(trend!.points[2].normalizedSpeedMetersPerSecond).toBeCloseTo(expected)
    // Linear speed scaling would give 28 km/h; power falls with the cube of speed.
    expect(kmh(expected)).toBeGreaterThan(28.5)
  })

  it('ignoriert kurze Fahrten, Fahrten ohne Puls und andere Kontexte', () => {
    const trend = getBikeEfficiencyTrend(
      [
        ride('short', '2026-09-03', 300, 30, 150),
        ride('no-hr', '2026-09-04', 3_600, 30, null),
        { ...ride('outdoor', '2026-09-05', 3_600, 30, 140), context: 'outdoor' },
      ],
      options,
    )

    expect(trend).toBeNull()
  })

  it('hält den Referenzpuls stabil, wenn der Zeitraum schrumpft', () => {
    const trainings = [
      ride('early', '2026-06-01', 3_600, 26, 120),
      ride('late', '2026-10-01', 3_600, 30, 160),
    ]
    const full = getBikeEfficiencyTrend(trainings, { ...options, fromLocalDate: '2026-01-01' })
    const recent = getBikeEfficiencyTrend(trainings, options)

    expect(recent?.referenceHeartRateBpm).toBe(full?.referenceHeartRateBpm)
    expect(recent?.points.map((point) => point.activityId)).toEqual(['late'])
  })

  it('liest Intervallfahrten an ihrer Leistungs-Puls-Geraden ab', () => {
    const phases: [number, number, number][] = [
      [600, 25, 130], [600, 33, 160], [600, 25, 135], [600, 33, 162],
    ]
    const intervals = phases.map(([seconds, speed, endHeartRateBpm], index) => ({
      id: `p${index}`,
      position: index + 1,
      kind: index % 2 ? ('work' as const) : ('rest' as const),
      durationSeconds: seconds,
      distanceMeters: (seconds * speed) / 3.6,
      averageHeartRateBpm: null,
      averagePowerWatts: null,
      endHeartRateBpm,
    }))
    const trend = getBikeEfficiencyTrend(
      [
        ride('easy', '2026-09-15', 3_600, 29, 145),
        { ...ride('blocks', '2026-09-20', 2_400, 29, null), intervals },
      ],
      options,
    )
    const blocks = trend!.points.find((point) => point.activityId === 'blocks')!

    expect(blocks.source).toBe('intervals')
    expect(kmh(blocks.speedMetersPerSecond)).toBeCloseTo(33)
    expect(kmh(blocks.normalizedSpeedMetersPerSecond)).toBeGreaterThan(25)
    expect(kmh(blocks.normalizedSpeedMetersPerSecond)).toBeLessThan(33)
  })

  it('gewichtet den Trend nach Dauer und dämpft Ausreißer', () => {
    const trend = getBikeEfficiencyTrend(
      [
        ride('long-1', '2026-09-20', 3_600, 30, 140),
        ride('long-2', '2026-09-21', 3_600, 30, 140),
        ride('outlier', '2026-09-22', 600, 40, 140),
      ],
      options,
    )
    const latest = trend!.points.at(-1)!

    expect(kmh(latest.normalizedSpeedMetersPerSecond)).toBeCloseTo(40)
    expect(kmh(latest.trendSpeedMetersPerSecond)).toBeGreaterThan(30)
    expect(kmh(latest.trendSpeedMetersPerSecond)).toBeLessThan(30.6)
  })

  it('zählt mit Ruhepuls nur die Pulsreserve', () => {
    const trainings = [
      ride('easy', '2026-09-20', 3_600, 26, 120),
      ride('hard', '2026-09-21', 3_600, 34, 170),
    ]
    const spread = (restingHeartRateBpm: number | null) => {
      const [easy, hard] = getBikeEfficiencyTrend(trainings, {
        ...options,
        restingHeartRateBpm,
      })!.points
      return Math.abs(hard.normalizedSpeedMetersPerSecond / easy.normalizedSpeedMetersPerSecond - 1)
    }

    expect(spread(60)).toBeLessThan(spread(null))
  })
})
