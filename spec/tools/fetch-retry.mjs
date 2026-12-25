// `fetch` for the source downloads. GitHub and 1EdTech now and then answer with a passing error
// (503 "Backend.max_conn reached" from raw.githubusercontent.com), so those are tried again.
const PAUSES_MS = [2000, 5000, 15_000, 30_000];
const PASSING = new Set([408, 429, 500, 502, 503, 504]);

export async function fetchWithRetry(url, options, pauses = PAUSES_MS) {
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= pauses.length;
    let why;
    try {
      const res = await fetch(url, options);
      if (last || !PASSING.has(res.status)) return res;
      why = `${res.status} ${res.statusText}`;
    } catch (error) {
      if (last) throw error;
      why = error.cause?.message ?? error.message;
    }
    console.warn(`retrying ${url} after ${why}`);
    await new Promise((resolve) => setTimeout(resolve, pauses[attempt]));
  }
}
