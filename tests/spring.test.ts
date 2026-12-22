import { afterEach, describe, expect, it, vi } from 'vitest';
import { project, rubberBand, Spring, Tracker } from '@/ui/motion/spring';

const FRAME = 1 / 60;
function run(spring: Spring, seconds: number): number[] {
  const path: number[] = [];
  for (let t = 0; t < seconds; t += FRAME) {
    spring.advance(FRAME);
    path.push(spring.value);
  }
  return path;
}

describe('the spring', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('arrives without passing the mark when it does not bounce', () => {
    const spring = new Spring(0);
    spring.to(1, { response: 0.4 });
    const path = run(spring, 1.5);
    expect(Math.max(...path)).toBeLessThanOrEqual(1.0001);
    expect(spring.value).toBe(1);
  });

  it('passes the mark and comes back when it does', () => {
    const spring = new Spring(0);
    spring.to(1, { response: 0.4, damping: 0.6 });
    expect(Math.max(...run(spring, 2))).toBeGreaterThan(1.03);
    expect(spring.value).toBe(1);
  });

  it('turns round mid-flight without a jump, keeping its speed', () => {
    const spring = new Spring(0);
    spring.to(1, { response: 0.4 });
    run(spring, 0.08);
    const { value, velocity } = spring;
    spring.to(0, { response: 0.4 });
    expect(spring.value).toBe(value);
    expect(spring.velocity).toBe(velocity);
    spring.advance(1 / 240);
    expect(spring.value).toBeGreaterThan(value);
  });

  it('says when it has settled, once', () => {
    const spring = new Spring(0);
    const onRest = vi.fn();
    spring.to(1, {}, onRest);
    run(spring, 3);
    expect(onRest).toHaveBeenCalledTimes(1);
  });

  it('goes straight there for people who asked for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const spring = new Spring(0);
    const onRest = vi.fn();
    spring.to(5, {}, onRest);
    expect(spring.value).toBe(5);
    expect(onRest).toHaveBeenCalled();
  });
});

describe('the hand', () => {
  it('throws further the faster it goes', () => {
    expect(project(1000)).toBeCloseTo(499, 0);
    expect(project(-1000)).toBeCloseTo(-499, 0);
  });

  it('gets less and less past the edge', () => {
    expect(rubberBand(100, 500)).toBeLessThan(100);
    expect(rubberBand(200, 500) - rubberBand(100, 500)).toBeLessThan(rubberBand(100, 500));
  });

  it('is measured over the last tenth of a second only', () => {
    const tracker = new Tracker();
    tracker.add(0, 0);
    tracker.add(500, 1000);
    tracker.add(520, 1050);
    expect(tracker.velocity(1050)).toBeCloseTo(400);
    expect(tracker.velocity(1300)).toBe(0);
  });
});
