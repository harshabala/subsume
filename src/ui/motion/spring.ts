/**
 * One spring moves everything in Subsume that a hand can touch.
 *
 * It always starts from where the thing is on screen and how fast it is already going, so it can
 * be caught, turned round and thrown at any moment without a jump. `response` is roughly how many
 * seconds it takes to get there. `damping` 1 settles without overshoot; below 1 it bounces.
 */
export interface SpringFeel {
  response?: number;
  damping?: number;
  /** Units per second, handed over by a gesture. */
  velocity?: number;
}

const STEP = 1 / 240;
const LONGEST_FRAME = 1 / 15;

export const prefersStillness = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const moving = new Set<Spring>();
let last = 0;

function frame(now: number) {
  const elapsed = Math.min((now - last) / 1000, LONGEST_FRAME);
  last = now;
  for (const spring of [...moving]) spring.advance(elapsed);
  if (moving.size > 0) requestAnimationFrame(frame);
}

function wake(spring: Spring) {
  if (moving.size === 0) {
    last = performance.now();
    requestAnimationFrame(frame);
  }
  moving.add(spring);
}

export class Spring {
  target: number;
  velocity = 0;
  private stiffness = 0;
  private friction = 0;
  private onRest?: () => void;
  private readonly watchers = new Set<(value: number) => void>();

  constructor(
    public value: number,
    /** How close counts as there, in the spring's own units. */
    private readonly precision = 0.001,
  ) {
    this.target = value;
  }

  watch(watcher: (value: number) => void): () => void {
    this.watchers.add(watcher);
    watcher(this.value);
    return () => this.watchers.delete(watcher);
  }

  to(target: number, { response = 0.38, damping = 1, velocity }: SpringFeel = {}, onRest?: () => void) {
    if (prefersStillness()) {
      this.jump(target);
      onRest?.();
      return;
    }
    const omega = (2 * Math.PI) / response;
    this.stiffness = omega * omega;
    this.friction = 2 * damping * omega;
    this.target = target;
    this.onRest = onRest;
    if (velocity !== undefined) this.velocity = velocity;
    wake(this);
  }

  /** Goes there now, as when a finger holds it. */
  jump(value: number) {
    moving.delete(this);
    this.onRest = undefined;
    this.velocity = 0;
    this.target = value;
    this.set(value);
  }

  advance(elapsed: number) {
    for (let left = elapsed; left > 0; left -= STEP) {
      const dt = Math.min(left, STEP);
      const pull = this.stiffness * (this.target - this.value) - this.friction * this.velocity;
      this.velocity += pull * dt;
      this.value += this.velocity * dt;
    }
    const isThere =
      Math.abs(this.target - this.value) < this.precision &&
      Math.abs(this.velocity) < this.precision * 10;
    if (isThere) {
      moving.delete(this);
      this.velocity = 0;
      this.value = this.target;
    }
    this.set(this.value);
    if (isThere) {
      const done = this.onRest;
      this.onRest = undefined;
      done?.();
    }
  }

  private set(value: number) {
    this.value = value;
    for (const watcher of this.watchers) watcher(value);
  }
}

/** Where a thrown thing would come to rest (Apple's scroll deceleration). */
export const project = (velocity: number, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);

/** Past the edge, the further you pull the less it gives. */
export const rubberBand = (over: number, size: number) =>
  (over * size * 0.55) / (size + 0.55 * Math.abs(over));

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export const mix = (from: number, to: number, t: number) => from + (to - from) * t;

/** Speed from the last few pointer positions, in units per second. */
export class Tracker {
  private samples: { at: number; value: number }[] = [];

  add(value: number, at = performance.now()) {
    this.samples.push({ at, value });
    this.samples = this.samples.filter((sample) => at - sample.at < 100);
  }

  velocity(now = performance.now()): number {
    const recent = this.samples.filter((sample) => now - sample.at < 100);
    const [first] = recent;
    const final = recent[recent.length - 1];
    if (!first || final.at === first.at) return 0;
    return ((final.value - first.value) / (final.at - first.at)) * 1000;
  }
}
