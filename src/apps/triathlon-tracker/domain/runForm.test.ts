import { describe, expect, it } from 'vitest'

import type { ActualTraining, IntervalSegment } from '@/apps/triathlon-tracker/types'
import {
  analyzeRunForm,
  getMarathonShapePercent,
  getRunFormCalibration,
  getRunFormSamples,
  marathonShapeAdjustment,
  predictRaceSeconds,
  runFormShape,
  vo2maxFromHeartRate,
  vo2maxFromRaceResult,
} from './runForm'

function run(
  id: string,
  localDate: string,
  minutes: number,
  kilometersPerHour: number,
  averageHeartRateBpm: number | null,
  extra: Partial<ActualTraining> = {},
): ActualTraining {
  return {
    id,
    position: 1,
    localDate,
    startMinutes: null,
    discipline: 'run',
    context: 'treadmill',
    durationSeconds: minutes * 60,
    distanceMeters: (minutes * kilometersPerHour * 1_000) / 60,
    averageHeartRateBpm,
    averagePowerWatts: null,
    rpe: null,
    intervals: [],
    ...extra,
  }
}

function phases(...values: [number, number, number, IntervalSegment['kind']][]) {
  return values.map(([minutes, kilometersPerHour, endHeartRateBpm, kind], index) => ({
    id: `phase-${index}`,
    position: index + 1,
    kind,
    durationSeconds: minutes * 60,
    distanceMeters: (minutes * kilometersPerHour * 1_000) / 60,
    averageHeartRateBpm: null,
    averagePowerWatts: null,
    endHeartRateBpm,
  }))
}

const context = { asOfLocalDate: '2026-12-08', maxHeartRateBpm: 200 }

describe('Runalyze-Formeln', () => {
  it('schätzt VO2max aus Wettkampfzeit und rechnet sie zurück', () => {
    const vo2max = vo2maxFromRaceResult(5_000, 20 * 60)
    expect(vo2max).toBeCloseTo(49.8, 1)
    expect(predictRaceSeconds(vo2max, 5_000)).toBeCloseTo(1_200, 0)
    expect(predictRaceSeconds(10, 5_000)).toBeNull()
    // Slower than the 10 min/km search bound: no clamped time.
    expect(predictRaceSeconds(16, 42_195)).toBeNull()
  })

  it('schätzt VO2max aus Durchschnittspuls und Tempo', () => {
    expect(vo2maxFromHeartRate(10_000, 3_600, 160, 200)).toBeCloseTo(41.6, 1)
    expect(vo2maxFromHeartRate(10_000, 3_600, 0, 200)).toBe(0)
  })

  it('verlangt für lange Strecken Marathon-Form', () => {
    expect(marathonShapeAdjustment(5_000, 20)).toBe(1)
    expect(marathonShapeAdjustment(42_195, 100)).toBeCloseTo(1, 2)
    expect(marathonShapeAdjustment(42_195, 0)).toBeCloseTo(0.6, 2)
  })
})

describe('Laufform', () => {
  it('mittelt jede Einheit der letzten 30 Tage nach Dauer', () => {
    const trainings = [
      run('old', '2026-10-01', 60, 7, 120),
      run('short', '2026-12-01', 30, 9, 160),
      run('long', '2026-12-05', 90, 8, 150),
      run('walk', '2026-12-06', 60, 6, 120, { isWalk: true }),
    ]
    const samples = getRunFormSamples(trainings, context)
    const result = analyzeRunForm(trainings, context)

    expect(samples.map((sample) => sample.activityId)).toEqual(['old', 'short', 'long'])
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    const [, short, long] = samples
    expect(result.uncorrectedVo2max).toBeCloseTo(
      (short.vo2max * 30 + long.vo2max * 90) / 120,
    )
    expect(result.correctionFactor).toBe(1)
    expect(result.sampleCount).toBe(2)
    expect(result.estimates.map((estimate) => estimate.targetDistanceMeters)).toEqual([
      5_000, 10_000, 21_097.5, 42_195,
    ])
  })

  it('leitet den Puls von Intervalleinheiten aus den Phasen ab und rechnet Steigung ein', () => {
    const intervals = phases([15, 8, 140, 'rest'], [30, 10, 190, 'work'], [5, 8, 130, 'rest'])
    const [session] = getRunFormSamples(
      [run('blocks', '2026-12-03', 50, 9.2, null, { intervals })],
      context,
    )
    const [flat, hill] = getRunFormSamples(
      [run('flat', '2026-12-01', 40, 8, 150), run('hill', '2026-12-02', 40, 8, 150, { inclinePercent: 3 })],
      context,
    )

    expect(session.source).toBe('phases')
    expect(session.heartRateBpm).toBeGreaterThan(160)
    expect(session.heartRateBpm).toBeLessThan(180)
    expect(hill.vo2max).toBeGreaterThan(flat.vo2max * 1.05)
  })

  it('kalibriert mit dem stärksten langen Belastungsabschnitt oder Test', () => {
    const blocks = run('blocks', '2026-12-03', 50, 9, null, {
      intervals: phases([15, 8, 140, 'rest'], [30, 10.1, 192, 'work'], [5, 8, 130, 'rest']),
    })
    const shortRepeats = run('repeats', '2026-12-04', 23, 9, null, {
      intervals: phases([15, 8, 150, 'rest'], [4, 13, 196, 'work'], [4, 6, 140, 'rest']),
    })
    const threshold = run('threshold', '2026-12-06', 55, 9, null, {
      intervals: phases(
        [15, 8, 140, 'rest'],
        [10, 10.8, 178, 'work'],
        [2, 5, 134, 'rest'],
        [10, 10.4, 181, 'work'],
        [2, 5, 138, 'rest'],
        [10, 11, 196, 'work'],
        [6, 5, 125, 'rest'],
      ),
    })
    const calibration = getRunFormCalibration([blocks, shortRepeats, threshold], context)

    // The first threshold phase stays below 90 % HRmax; the hard last one is pre-fatigued.
    expect(getRunFormCalibration([threshold], context)).toBeNull()
    expect(calibration?.activityId).toBe('blocks')
    expect(calibration?.phaseIndex).toBe(1)
    expect(calibration?.factor).toBeGreaterThan(0.9)
    expect(calibration?.factor).toBeLessThan(1)

    const test = run('test', '2026-12-05', 25, 12, 185, { isBenchmark: true })
    expect(getRunFormCalibration([test], context)).toMatchObject({
      activityId: 'test',
      phaseIndex: null,
      factor: vo2maxFromRaceResult(5_000, 1_500) / vo2maxFromHeartRate(5_000, 1_500, 185, 200),
    })
  })

  it('rechnet lange Läufe und Wochenkilometer in die Marathon-Form', () => {
    const weeks = Array.from({ length: 10 }, (_, index) =>
      run(`easy-${index}`, `2026-11-${String(index * 3 + 1).padStart(2, '0')}`, 60, 8, 145),
    )
    const base = getMarathonShapePercent(weeks, { asOfLocalDate: '2026-12-08', formVo2max: 35 })
    const withLongRun = getMarathonShapePercent(
      [...weeks, run('long', '2026-12-06', 225, 8, 145)],
      { asOfLocalDate: '2026-12-08', formVo2max: 35 },
    )

    expect(base).toBeGreaterThan(0)
    expect(withLongRun).toBeGreaterThan(base + 10)
  })

  it('braucht HFmax und zählt nachgetragene Einheiten erst ab ihrer Verfügbarkeit', () => {
    const late = run('late', '2026-12-01', 40, 8, 150, {
      analyticsAvailableFromLocalDate: '2026-12-10',
    })

    expect(analyzeRunForm([late], { ...context, maxHeartRateBpm: null }).status).toBe(
      'missing-max-heart-rate',
    )
    expect(analyzeRunForm([late], context).status).toBe('insufficient-data')
    expect(analyzeRunForm([late], { ...context, asOfLocalDate: '2026-12-10' }).status).toBe(
      'ready',
    )
    const samples = getRunFormSamples([late], { ...context, asOfLocalDate: '2026-12-10' })
    expect(runFormShape(samples, '2026-12-05')).toBeNull()
    expect(runFormShape(samples, '2026-12-10')).not.toBeNull()
  })
})
