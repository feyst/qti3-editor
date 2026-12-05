/**
 * Clocks for `createTestSession({ now })` (info§2.8.5 time limits, see test-session.ts reading 6).
 * The model never reads a system clock; these are the clocks a preview hands to the session. Both
 * are plain objects with `now()` in seconds, so `{ now: clock.now }` is enough.
 *
 * - {@link createManualClock}: time only moves when told to ("jump 5 minutes ahead", a test).
 * - {@link createScaledClock}: follows a source the caller supplies (e.g. `performance.now() /
 *   1000` in the UI) at a chosen speed, and can also be jumped. The source is injected, so this
 *   file stays free of any system clock.
 */

export interface TestClock {
  /** Seconds. Never goes back. */
  readonly now: () => number;
  /** Moves the clock forward by `seconds` (a negative or non-finite value is ignored). */
  advance(seconds: number): void;
}

export interface ManualClock extends TestClock {
  /** Sets the time; a value before the current time is ignored (the clock never goes back). */
  set(seconds: number): void;
}

export interface ScaledClock extends TestClock {
  /** Speed from now on: 1 is real time, 60 runs a minute per second, 0 stops the clock. */
  setSpeed(speed: number): void;
  readonly speed: () => number;
}

const ok = (n: number): boolean => Number.isFinite(n) && n >= 0;

/** A clock that only moves through `advance` and `set`. */
export function createManualClock(start = 0): ManualClock {
  let t = ok(start) ? start : 0;
  return {
    now: () => t,
    advance(seconds) {
      if (ok(seconds)) t += seconds;
    },
    set(seconds) {
      if (Number.isFinite(seconds) && seconds >= t) t = seconds;
    },
  };
}

/**
 * A clock that follows `source` (seconds, monotonic) at `speed` (default 1) from `start`. Changing
 * the speed keeps the time as it is. `advance` jumps ahead on top of what the source gives.
 */
export function createScaledClock(
  source: () => number,
  options: { start?: number; speed?: number } = {},
): ScaledClock {
  let speed = options.speed !== undefined && ok(options.speed) ? options.speed : 1;
  let base = options.start !== undefined && ok(options.start) ? options.start : 0;
  let origin = source();
  const read = (): number => base + Math.max(0, source() - origin) * speed;
  return {
    now: read,
    advance(seconds) {
      if (ok(seconds)) base += seconds;
    },
    setSpeed(next) {
      if (!ok(next)) return;
      base = read();
      origin = source();
      speed = next;
    },
    speed: () => speed,
  };
}
