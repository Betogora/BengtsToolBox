import { describe, expect, it } from 'vitest'
import { cyclingSpeedAtPower, estimateCyclingPowerWatts } from './cyclingPower'

describe('geschätzte Radleistung', () => {
  const ride = { discipline: 'bike' as const, durationSeconds: 2_728, distanceMeters: 20_000 }

  it('schätzt aus Tempo und Gewicht mit Standard-Straßenphysik', () => {
    expect(estimateCyclingPowerWatts(ride, 85)).toBeCloseTo(114, 0)
  })

  it('schätzt ohne Gewicht, Distanz oder für andere Disziplinen nichts', () => {
    expect(estimateCyclingPowerWatts(ride, null)).toBeNull()
    expect(estimateCyclingPowerWatts({ ...ride, distanceMeters: null }, 85)).toBeNull()
    expect(estimateCyclingPowerWatts({ ...ride, discipline: 'run' }, 85)).toBeNull()
  })
})

describe('Tempo aus Radleistung', () => {
  it('kehrt die Leistungsschätzung um', () => {
    const watts = estimateCyclingPowerWatts(
      { discipline: 'bike', durationSeconds: 3_600, distanceMeters: 30_000 },
      85,
    )!
    expect(cyclingSpeedAtPower(watts, 85) * 3.6).toBeCloseTo(30, 3)
    expect(cyclingSpeedAtPower(0, 85)).toBe(0)
  })
})
