import { describe, expect, it } from 'vitest'

import { averagePhaseHeartRate, steadyStateHeartRate } from './heartRateKinetics'

describe('Pulskinetik', () => {
  it('schätzt den Gleichgewichtspuls aus Endpuls und Phasendauer', () => {
    expect(steadyStateHeartRate(150, 100, 60)).toBeCloseTo(179.1, 1)
    expect(steadyStateHeartRate(185, 145, 240)).toBeCloseTo(185.7, 1)
    expect(steadyStateHeartRate(145, null, 600)).toBe(145)
    expect(steadyStateHeartRate(160, null, 60)).toBeNull()
  })

  it('mittelt den Puls über den Anstieg einer Phase', () => {
    expect(averagePhaseHeartRate(192, 142, 1_800)).toBeCloseTo(190.3, 1)
    expect(averagePhaseHeartRate(185, 145, 240)).toBeCloseTo(175.7, 1)
    expect(averagePhaseHeartRate(145, null, 600)).toBe(145)
  })
})
