import type { ActualTraining } from '@/apps/triathlon-tracker/types'

const bikeMassKg = 9
const rollingResistance = 0.005
const dragAreaSquareMeters = 0.32
const airDensity = 1.225
const drivetrainEfficiency = 0.97
const gravity = 9.81

export function estimateCyclingPowerWatts(
  training: Pick<ActualTraining, 'discipline' | 'durationSeconds' | 'distanceMeters'>,
  weightKg: number | null,
): number | null {
  const { durationSeconds, distanceMeters } = training
  if (
    training.discipline !== 'bike' ||
    !durationSeconds ||
    !distanceMeters ||
    durationSeconds <= 0 ||
    distanceMeters <= 0 ||
    weightKg === null ||
    weightKg <= 0
  ) {
    return null
  }
  const speed = distanceMeters / durationSeconds
  const rolling = rollingResistance * (weightKg + bikeMassKg) * gravity * speed
  const aerodynamic = 0.5 * airDensity * dragAreaSquareMeters * speed ** 3
  return (rolling + aerodynamic) / drivetrainEfficiency
}
