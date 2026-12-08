import { describe, expect, it } from 'vitest'

import type { ActualTraining } from '@/apps/triathlon-tracker/types'
import { getTrainingLoadHistory, trainingImpulse } from './trainingLoad'

function session(
  id: string,
  localDate: string,
  minutes: number,
  averageHeartRateBpm: number | null,
  discipline: ActualTraining['discipline'] = 'run',
): ActualTraining {
  return {
    id,
    position: 1,
    localDate,
    startMinutes: null,
    discipline,
    context: null,
    durationSeconds: minutes * 60,
    distanceMeters: null,
    averageHeartRateBpm,
    averagePowerWatts: null,
    rpe: null,
    intervals: [],
  }
}

const heartRates = { maxHeartRateBpm: 200, restingHeartRateBpm: 60 }

describe('Trainingsbelastung', () => {
  it('rechnet Banister-TRIMP aus Dauer und Pulsreserve', () => {
    expect(trainingImpulse(session('a', '2026-12-01', 60, 144), heartRates)).toBeCloseTo(
      60 * 0.6 * 0.64 * Math.exp(1.92 * 0.6),
    )
    expect(trainingImpulse(session('b', '2026-12-01', 45, null, 'strength'), heartRates)).toBeNull()
  })

  it('führt Fitness und Ermüdung täglich mit 42 und 7 Tagen nach', () => {
    const days = getTrainingLoadHistory(
      [
        session('a', '2026-12-01', 60, 144),
        session('b', '2026-12-01', 30, 144, 'bike'),
        session('c', '2026-12-04', 60, 144),
        session('future', '2026-12-20', 60, 144),
      ],
      { ...heartRates, toLocalDate: '2026-12-08' },
    )
    const first = days[0]

    expect(days.map((day) => day.localDate)).toHaveLength(8)
    expect(first.load).toBeCloseTo(
      trainingImpulse(session('x', '2026-12-01', 90, 144), heartRates)!,
    )
    expect(first.fitness).toBeCloseTo(first.load / 42)
    expect(first.fatigue).toBeCloseTo(first.load / 7)
    expect(days.at(-1)!.fatigue).toBeLessThan(days[3].fatigue)
  })
})
