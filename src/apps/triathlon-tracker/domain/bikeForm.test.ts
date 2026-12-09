import { describe, expect, it } from 'vitest'
import type { ActualTraining } from '@/apps/triathlon-tracker/types'
import { bikeFormAt, getBikeFormSamples, predictBikeRaceSeconds } from './bikeForm'
import { cyclingPowerAtSpeed } from './cyclingPower'

function ride(id: string, localDate: string, kmh: number, averageHeartRateBpm: number): ActualTraining {
  return {
    id, position: 1, localDate, startMinutes: null, discipline: 'bike', context: 'indoor',
    durationSeconds: 3_600, distanceMeters: kmh * 1_000, averageHeartRateBpm,
    averagePowerWatts: null, rpe: null, intervals: [],
  }
}

const options = {
  context: 'indoor',
  asOfLocalDate: '2026-12-08',
  maxHeartRateBpm: 200,
  restingHeartRateBpm: 60,
  weightKg: 80,
} as const

describe('Radform', () => {
  it('skaliert die Leistung über die Pulsreserve bis 88 % HRmax', () => {
    const [sample] = getBikeFormSamples([ride('a', '2026-12-01', 30, 140)], options)
    // Reference heart rate is the median ride rounded to 5 bpm, here 140.
    const watts = cyclingPowerAtSpeed(30 / 3.6, 80)
    expect(sample.ftpWatts).toBeCloseTo((watts * (176 - 60)) / (140 - 60), 6)
  })

  it('mittelt 30 Tage und braucht Maximal-, Ruhepuls und Gewicht', () => {
    const rides = [ride('old', '2026-10-01', 25, 140), ride('a', '2026-11-20', 30, 140), ride('b', '2026-12-05', 32, 140)]
    const samples = getBikeFormSamples(rides, options)
    const [, a, b] = samples
    expect(bikeFormAt(samples, '2026-12-08')).toBeCloseTo((a.ftpWatts + b.ftpWatts) / 2, 6)
    expect(bikeFormAt(samples, '2026-09-30')).toBeNull()
    expect(getBikeFormSamples(rides, { ...options, restingHeartRateBpm: null })).toEqual([])
    expect(getBikeFormSamples(rides, { ...options, weightKg: null })).toEqual([])
  })

  it('lässt Intervallfahrten ohne positive Leistung am Referenzpuls aus', () => {
    const phases: [number, number][] = [[22, 140], [36, 170], [22, 140], [36, 170]]
    const intervals = phases.map(([kmh, endHeartRateBpm], index) => ({
      id: `p${index}`,
      position: index + 1,
      kind: index % 2 ? ('work' as const) : ('rest' as const),
      durationSeconds: 600,
      distanceMeters: (600 * kmh) / 3.6,
      averageHeartRateBpm: null,
      averagePowerWatts: null,
      endHeartRateBpm,
    }))
    const rides = [
      ride('a', '2026-12-01', 26, 120),
      ride('b', '2026-12-02', 27, 120),
      { ...ride('blocks', '2026-12-03', 29, 155), averageHeartRateBpm: null, intervals },
    ]
    const settings = { ...options, maxHeartRateBpm: 190, restingHeartRateBpm: 55, weightKg: 75 }
    const samples = getBikeFormSamples(rides, settings)

    expect(samples.map((sample) => sample.activityId)).toEqual(['a', 'b'])
    expect(bikeFormAt(samples, '2026-12-08')).toBeGreaterThan(150)
  })

  it('rechnet Renndistanzen mit sinkender Intensität und kennt nur diese Distanzen', () => {
    const ninety = predictBikeRaceSeconds(240, 90_000, 85)!
    const ironman = predictBikeRaceSeconds(240, 180_000, 85)!
    expect(ironman / 180).toBeGreaterThan(ninety / 90)
    expect(predictBikeRaceSeconds(240, 60_000, 85)).toBeNull()
  })
})
