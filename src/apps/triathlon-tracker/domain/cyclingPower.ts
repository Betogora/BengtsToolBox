import type { ActualTraining } from '@/apps/triathlon-tracker/types'

const bikeMassKg = 9
const rollingResistance = 0.005
const dragAreaSquareMeters = 0.32
const airDensity = 1.225
const drivetrainEfficiency = 0.97
const gravity = 9.81

/** Flat-road power for a steady speed in m/s. */
export function cyclingPowerAtSpeed(speedMetersPerSecond: number, weightKg: number) {
  const rolling =
    rollingResistance * (weightKg + bikeMassKg) * gravity * speedMetersPerSecond
  const aerodynamic = 0.5 * airDensity * dragAreaSquareMeters * speedMetersPerSecond ** 3
  return (rolling + aerodynamic) / drivetrainEfficiency
}

/** Inverse of `cyclingPowerAtSpeed`; the power curve rises monotonically. */
export function cyclingSpeedAtPower(watts: number, weightKg: number) {
  if (!(watts > 0)) return 0
  let slow = 0
  let fast = 40
  for (let step = 0; step < 50; step += 1) {
    const middle = (slow + fast) / 2
    if (cyclingPowerAtSpeed(middle, weightKg) < watts) slow = middle
    else fast = middle
  }
  return (slow + fast) / 2
}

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
  return cyclingPowerAtSpeed(distanceMeters / durationSeconds, weightKg)
}
