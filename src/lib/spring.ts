/** Damped-spring sampler; stiffness and damping are the literal physics values. */

export interface SpringSpec {
  stiffness: number
  damping: number
  mass?: number
  durationMs?: number
}

export interface SpringSample {
  offset: number
  value: number
}

export function springSamples(from: number, to: number, spec: SpringSpec): SpringSample[] {
  const mass = spec.mass ?? 1
  const dt = 1 / 120
  const duration = spec.durationMs ?? 900
  const steps = Math.max(2, Math.round(duration / 1000 / dt))
  let x = from
  let v = 0
  const out: SpringSample[] = []
  for (let i = 0; i <= steps; i += 1) {
    out.push({ offset: i / steps, value: x })
    const a = (-spec.stiffness * (x - to) - spec.damping * v) / mass
    v += a * dt
    x += v * dt
  }
  return out
}

export function animateSpring(
  el: Element,
  from: number,
  to: number,
  spec: SpringSpec,
  frame: (value: number) => Record<string, string | number>,
): Animation {
  const keyframes = springSamples(from, to, spec).map((s) => ({
    ...frame(s.value),
    offset: s.offset,
  }))
  return el.animate(keyframes, { duration: spec.durationMs ?? 900, easing: 'linear' })
}

/** Continuous spring for controls that follow a moving pointer. */
export class SpringValue {
  value: number
  private velocity = 0
  private target: number
  private readonly spec: SpringSpec

  constructor(initial: number, spec: SpringSpec) {
    this.value = initial
    this.target = initial
    this.spec = spec
  }

  setTarget(target: number): void {
    this.target = target
  }

  /** Returns true while the spring is still moving. */
  step(dt: number): boolean {
    const mass = this.spec.mass ?? 1
    const a =
      (-this.spec.stiffness * (this.value - this.target) -
        this.spec.damping * this.velocity) /
      mass
    this.velocity += a * dt
    this.value += this.velocity * dt
    if (Math.abs(this.target - this.value) < 0.05 && Math.abs(this.velocity) < 0.05) {
      this.value = this.target
      this.velocity = 0
      return false
    }
    return true
  }
}
