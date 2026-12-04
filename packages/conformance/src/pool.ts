/**
 * Maps `items` through `fn` with at most `limit` calls running at once; the order of the results is
 * the order of `items`. For work that is mostly waiting for a child process (xmllint), where a
 * plain `for` loop leaves the other cores idle.
 */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    for (let i = next++; i < items.length; i = next++) out[i] = await fn(items[i] as T, i);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
