import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithRetry, isRetryableStatus } from '../src/http.js';

// A fake fetch that plays back one scripted outcome per call: a status code
// (answered with a Response) or an Error (thrown as a network failure).
function scripted(...outcomes) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const next = outcomes[Math.min(calls.length - 1, outcomes.length - 1)];
    if (next instanceof Error) throw next;
    return new Response(JSON.stringify({ call: calls.length }), { status: next });
  };
  return { fetchImpl, calls };
}

const noSleep = async () => {};

test('only rate limits and server errors are worth a retry', () => {
  for (const s of [429, 500, 502, 503, 504]) assert.equal(isRetryableStatus(s), true, String(s));
  for (const s of [200, 304, 400, 403, 404]) assert.equal(isRetryableStatus(s), false, String(s));
});

test('a transient 503 is retried and the later success is returned', async () => {
  const { fetchImpl, calls } = scripted(503, 200);
  const res = await fetchWithRetry('https://x.test/a', { fetchImpl, sleep: noSleep });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { call: 2 });
  assert.equal(calls.length, 2);
});

test('a 404 (league not on ESPN) comes back at once, no retry', async () => {
  const { fetchImpl, calls } = scripted(404);
  const res = await fetchWithRetry('https://x.test/a', { fetchImpl, sleep: noSleep });
  assert.equal(res.status, 404);
  assert.equal(calls.length, 1);
});

test('a persistent 500 is returned after the last attempt for the caller to handle', async () => {
  const { fetchImpl, calls } = scripted(500);
  const res = await fetchWithRetry('https://x.test/a', { fetchImpl, sleep: noSleep, retries: 2 });
  assert.equal(res.status, 500);
  assert.equal(calls.length, 3);
});

test('network errors are retried, then the last one is thrown', async () => {
  const { fetchImpl, calls } = scripted(new TypeError('fetch failed'));
  await assert.rejects(
    fetchWithRetry('https://x.test/a', { fetchImpl, sleep: noSleep, retries: 1 }),
    /fetch failed/
  );
  assert.equal(calls.length, 2);
});

test('headers are passed through and every attempt carries a timeout signal', async () => {
  const { fetchImpl, calls } = scripted(502, 200);
  await fetchWithRetry('https://x.test/a', {
    fetchImpl,
    sleep: noSleep,
    headers: { 'User-Agent': 'ldu-post-bot/1.0' },
  });
  for (const { init } of calls) {
    assert.equal(init.headers['User-Agent'], 'ldu-post-bot/1.0');
    assert.ok(init.signal instanceof AbortSignal);
  }
});

test('backoff doubles between attempts', async () => {
  const waits = [];
  const { fetchImpl } = scripted(503);
  await fetchWithRetry('https://x.test/a', {
    fetchImpl,
    retries: 2,
    backoffMs: 100,
    sleep: async (ms) => waits.push(ms),
  });
  assert.deepEqual(waits, [100, 200]);
});

test('a hung request is cut off by the timeout instead of stalling the run', async () => {
  // Never answers on its own; only the abort signal ends it.
  const hang = (url, { signal }) =>
    new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  // AbortSignal.timeout's timer is unref'd (a real socket keeps the process
  // alive); hold the event loop open the same way while the fake hangs.
  const keepAlive = setTimeout(() => {}, 5000);
  const started = Date.now();
  await assert.rejects(
    fetchWithRetry('https://x.test/a', { fetchImpl: hang, sleep: noSleep, timeoutMs: 30, retries: 1 }),
    (err) => err.name === 'TimeoutError'
  );
  clearTimeout(keepAlive);
  assert.ok(Date.now() - started < 2000);
});
