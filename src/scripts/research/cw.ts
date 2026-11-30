// Hill frame. Distances are scaled by x₀, time by 1/n and velocities by nx₀.
export const orbit = 2 * Math.PI

export function relativePosition(time: number, error: number) {
  return {
    radial: Math.cos(time) + 2 * error * (1 - Math.cos(time)),
    along: -2 * Math.sin(time) + error * (4 * Math.sin(time) - 3 * time),
  }
}

export function sampleTrajectory(revolutions: number, error: number) {
  return Array.from({ length: 128 * revolutions + 1 }, (_, step) =>
    relativePosition(step * orbit / 128, error))
}

export function trajectoryGeometry(revolutions: number, error: number, reference: boolean) {
  const trace = sampleTrajectory(revolutions, error)
  const baseline = reference
    ? sampleTrajectory(1, 0)
    : []
  const points = [
    ...trace,
    ...baseline,
  ]
  const alongExtent = Math.max(2.4, ...points.map(point => Math.abs(point.along))) * 1.12
  const radialExtent = Math.max(1.4, ...points.map(point => Math.abs(point.radial))) * 1.12
  const scale = Math.min(256 / alongExtent, 100 / radialExtent)
  const project = (point: ReturnType<typeof relativePosition>) => ({
    x: 290 + scale * point.along,
    y: 120 - scale * point.radial,
  })
  const path = (samples: typeof trace) => samples.map((point, index) => {
    const { x, y } = project(point)
    return `${index === 0
      ? 'M'
      : 'L'}${x.toFixed(2)},${y.toFixed(2)}`
  }).join(' ')
  return {
    path: path(trace),
    baseline: path(baseline),
    project,
    scale,
  }
}
