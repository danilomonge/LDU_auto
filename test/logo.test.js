// Crests are inlined as data URIs. The label must be the one the server sent:
// an SVG crest labelled image/png does not draw in the browser at all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchLogoDataUri, logoMimeType } from '../src/espn.js';

const serve = (body, headers = {}, status = 200) => async () => new Response(body, { status, headers });
const quick = { retries: 0, sleep: async () => {} };

test('logoMimeType keeps the image type and drops its parameters', () => {
  assert.equal(logoMimeType('image/png'), 'image/png');
  assert.equal(logoMimeType('image/svg+xml; charset=utf-8'), 'image/svg+xml');
  assert.equal(logoMimeType(' Image/WebP '), 'image/webp');
  assert.equal(logoMimeType('image/vnd.microsoft.icon'), 'image/vnd.microsoft.icon');
});

test('logoMimeType falls back to PNG when the header is missing or not an image', () => {
  for (const ct of [null, undefined, '', 'text/html', 'application/octet-stream', 'image/', 'image/png"><script>']) {
    assert.equal(logoMimeType(ct), 'image/png', String(ct));
  }
});

test('an SVG crest is inlined as SVG, not as PNG', async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
  const uri = await fetchLogoDataUri('https://x.test/c.svg', {
    ...quick,
    fetchImpl: serve(svg, { 'content-type': 'image/svg+xml; charset=utf-8' }),
  });
  assert.equal(uri, `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);
});

test('a PNG crest, or one with no usable Content-Type, is inlined as PNG', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  for (const headers of [{ 'content-type': 'image/png' }, {}, { 'content-type': 'binary/octet-stream' }]) {
    const uri = await fetchLogoDataUri('https://x.test/c.png', { ...quick, fetchImpl: serve(png, headers) });
    assert.equal(uri, `data:image/png;base64,${png.toString('base64')}`, JSON.stringify(headers));
  }
});

test('a missing crest or a failed download gives null (the poster draws the fallback)', async () => {
  assert.equal(await fetchLogoDataUri(null), null);
  assert.equal(await fetchLogoDataUri('https://x.test/404', { ...quick, fetchImpl: serve('no', {}, 404) }), null);
  const down = async () => { throw new TypeError('fetch failed'); };
  assert.equal(await fetchLogoDataUri('https://x.test/down', { ...quick, fetchImpl: down }), null);
});
