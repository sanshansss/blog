type Vector = readonly [number, number, number]
type Axis = 0 | 1 | 2
const radians = Math.PI / 180

export function rotate(point: Vector, axis: Axis, degrees: number): Vector {
  const c = Math.cos(degrees * radians)
  const s = Math.sin(degrees * radians)
  const [x, y, z] = point
  if (axis === 0)
    return [x, c * y - s * z, s * y + c * z]
  if (axis === 1)
    return [c * x + s * z, y, -s * x + c * z]
  return [c * x - s * y, s * x + c * y, z]
}

const forward: Axis[] = [2, 0, 1]
const reverse: Axis[] = [1, 0, 2]
const basis: Vector[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
const vertices: Vector[] = [
  [-1, -0.65, -0.38],
  [1, -0.65, -0.38],
  [1, 0.65, -0.38],
  [-1, 0.65, -0.38],
  [-1, -0.65, 0.38],
  [1, -0.65, 0.38],
  [1, 0.65, 0.38],
  [-1, 0.65, 0.38],
]
const edges = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
]

export function rotationComparison(angles: Vector, yaw: number, pitch: number) {
  // Apply active rotations in the listed order around fixed world axes.
  const apply = (point: Vector, order: Axis[]) => order.reduce((value, axis) => rotate(value, axis, angles[axis]), point)
  const project = (point: Vector) => {
    const [x, , z] = rotate(rotate(point, 2, yaw), 0, pitch)
    return [142 + 46 * x, 94 - 46 * z]
  }
  const render = (order: Axis[]) => {
    const points = vertices.map(vertex => project(apply(vertex, order)))
    return {
      wire: edges.map(([a, b]) => `M${points[a].join(',')}L${points[b].join(',')}`).join(' '),
      axes: basis.map(([x, y, z]) => project(apply([1.65 * x, 1.65 * y, 1.65 * z], order))),
    }
  }
  const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  // The trace of R_forwardᵀ R_reverse is the sum of corresponding column dot products.
  const trace = basis.reduce((sum, axis) => sum + dot(apply(axis, forward), apply(axis, reverse)), 0)
  const difference = Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2))) / radians
  return {
    views: [
      render(forward),
      render(reverse),
    ],
    difference,
  }
}
