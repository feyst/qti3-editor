/**
 * How much slower this machine is right now than an idle one, as a factor of at least 1 (the work of about 50 ms
 * on an idle machine, timed three times): time budgets of performance tests are multiplied by it.
 */
export function loadFactor(): number {
  let best = Infinity;
  for (let round = 0; round < 3; round++) {
    const t = performance.now();
    let x = 0;
    for (let i = 0; i < 4e7; i++) x = (x + i * 7) % 1000003;
    if (x < 0) throw new Error('unreachable');
    best = Math.min(best, performance.now() - t);
  }
  return Math.max(1, best / 50);
}
