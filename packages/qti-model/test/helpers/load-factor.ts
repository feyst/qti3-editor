/**
 * How much slower this machine is right now than an idle one, as a factor of at least 1: a fixed
 * piece of work is timed and compared with the time an idle machine needs (about 50 ms). Time
 * budgets in performance tests are multiplied by it, so a loaded CI machine does not fail them
 * while a real slowdown of the code (which this does not measure) still does.
 */
export function loadFactor(): number {
  const idleMs = 50;
  let best = Infinity;
  for (let round = 0; round < 3; round++) {
    const t = performance.now();
    let x = 0;
    for (let i = 0; i < 4e7; i++) x = (x + i * 7) % 1000003;
    if (x < 0) throw new Error('unreachable');
    best = Math.min(best, performance.now() - t);
  }
  return Math.max(1, best / idleMs);
}
