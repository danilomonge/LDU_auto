// Shared HTTP helper for the read-only data sources (ESPN, TheSportsDB and
// team crests). Each attempt gets a hard timeout, and transient failures
// (network errors, timeouts, HTTP 429 and 5xx) are retried a couple of times
// with a short backoff. A single blip used to drop a whole league from the
// run: without its ?fixture=true list the "next match" pointer could jump to
// a later game in another competition and announce it out of order.
//
// Not used for Instagram/Facebook publishing on purpose: retrying a POST that
// may already have gone through could publish the same post twice.

export const HTTP_DEFAULTS = {
  timeoutMs: 15000,
  retries: 2,
  backoffMs: 1000,
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const isRetryableStatus = (status) => status === 429 || status >= 500;

/**
 * fetch() with a per-attempt timeout and bounded retries. Resolves with the
 * last Response (callers still check res.ok: a 404 is returned at once, and a
 * 5xx that persists is returned after the last attempt). Rejects only when
 * every attempt failed at the network level or timed out.
 */
export async function fetchWithRetry(url, options = {}) {
  const {
    headers,
    timeoutMs = HTTP_DEFAULTS.timeoutMs,
    retries = HTTP_DEFAULTS.retries,
    backoffMs = HTTP_DEFAULTS.backoffMs,
    fetchImpl = fetch,
    sleep = wait,
  } = options;
  for (let attempt = 0; ; attempt += 1) {
    const last = attempt >= retries;
    try {
      const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
      if (last || !isRetryableStatus(res.status)) return res;
      await res.body?.cancel().catch(() => {}); // free the connection
    } catch (err) {
      if (last) throw err;
    }
    await sleep(backoffMs * 2 ** attempt);
  }
}
