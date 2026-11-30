import { orbit, relativePosition, trajectoryGeometry } from './cw'

export function mountCw(root: HTMLElement) {
  const events = new AbortController()
  const options = { signal: events.signal }
  const element = <T extends Element = HTMLElement>(key: string) => root.querySelector<T>(`[data-${key}]`)!
  const slider = element<HTMLInputElement>('error')
  const number = element<HTMLInputElement>('number')
  const phase = element<HTMLInputElement>('phase')
  const windowSize = element<HTMLSelectElement>('window')
  const showReference = element<HTMLInputElement>('show-reference')
  const toggle = element<HTMLButtonElement>('play-toggle')
  const trace = element<SVGPathElement>('trace')
  const reference = element<SVGPathElement>('reference')
  const marker = element<SVGCircleElement>('marker')
  const start = element<SVGCircleElement>('start')
  const scale = element<SVGLineElement>('scale')
  const phaseValue = element('phase-value')
  const radial = element('radial')
  const along = element('along')
  const drift = element('drift')
  let geometry = trajectoryGeometry(1, 0, true)
  let elapsed = 0
  let frame: number | undefined
  let previous: number | undefined

  function moveDot(dot: SVGCircleElement, time: number) {
    const position = relativePosition(time * orbit, slider.valueAsNumber)
    const { x, y } = geometry.project(position)
    dot.setAttribute('cx', String(x))
    dot.setAttribute('cy', String(y))
    return position
  }

  function updateMarker() {
    const position = moveDot(marker, elapsed)
    phase.value = elapsed.toFixed(3)
    phaseValue.textContent = elapsed.toFixed(2)
    radial.textContent = position.radial.toFixed(3)
    along.textContent = (Math.abs(position.along) < 0.0005
      ? 0
      : position.along).toFixed(3)
  }

  function updateTrajectory() {
    const error = slider.valueAsNumber
    phase.max = windowSize.value
    elapsed = Math.min(elapsed, Number(phase.max))
    geometry = trajectoryGeometry(Number(windowSize.value), error, showReference.checked)
    trace.setAttribute('d', geometry.path)
    reference.setAttribute('d', geometry.baseline)
    scale.setAttribute('x2', String(25 + geometry.scale))
    drift.textContent = (-3 * orbit * error).toFixed(3)
    moveDot(start, 0)
    updateMarker()
  }

  function stop() {
    if (frame !== undefined)
      cancelAnimationFrame(frame)
    frame = undefined
    previous = undefined
    toggle.textContent = root.dataset.play!
  }

  function advance(now: number) {
    elapsed = Math.min(Number(phase.max), elapsed + Math.min(now - (previous ?? now), 50) / 5500)
    previous = now
    updateMarker()
    if (elapsed >= Number(phase.max))
      stop()
    else
      frame = requestAnimationFrame(advance)
  }

  toggle.addEventListener('click', () => {
    if (frame !== undefined) {
      stop()
      return
    }
    if (elapsed >= Number(phase.max))
      elapsed = 0
    toggle.textContent = root.dataset.pause!
    frame = requestAnimationFrame(advance)
  }, options)
  slider.addEventListener('input', () => {
    number.value = slider.value
    updateTrajectory()
  }, options)
  number.addEventListener('input', () => {
    if (!number.validity.valid || number.value === '')
      return
    slider.value = number.value
    updateTrajectory()
  }, options)
  number.addEventListener('change', () => {
    if (Number.isFinite(number.valueAsNumber))
      slider.value = String(number.valueAsNumber)
    number.value = slider.value
    updateTrajectory()
  }, options)
  phase.addEventListener('input', () => {
    stop()
    elapsed = phase.valueAsNumber
    updateMarker()
  }, options)
  windowSize.addEventListener('change', updateTrajectory, options)
  showReference.addEventListener('change', updateTrajectory, options)
  element('reset').addEventListener('click', () => {
    stop()
    elapsed = 0
    slider.value = number.value = '0'
    windowSize.value = '1'
    showReference.checked = true
    updateTrajectory()
  }, options)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden)
      stop()
  }, options)

  updateTrajectory()
  element('enhancement').hidden = false
  return () => {
    stop()
    events.abort()
  }
}
