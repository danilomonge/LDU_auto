// Renders real posters with Playwright's Chromium, offline, and checks that a
// crest the browser cannot draw turns into the initials disc instead of a hole.
//
//   node scripts/render-check.js
//
// Run by the Tests workflow after `npx playwright install chromium`. It lives
// outside test/ so `npm test` (which the publishing workflow also runs) never
// needs a browser.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { renderPostHtml } from '../src/templates/post.js';
import { renderHtmlToPng, closeBrowser } from '../src/render.js';

// A crest that decodes (a plain SVG disc) and one that arrives but cannot be
// drawn (a PNG data URI with garbage bytes, like a corrupt download).
const GOOD = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500"><circle cx="250" cy="250" r="240" fill="#c8102e"/></svg>'
).toString('base64')}`;
const BROKEN = 'data:image/png;base64,AAAA';

const warnings = [];
const warn = console.warn;
console.warn = (...args) => { warnings.push(args.join(' ')); warn(...args); };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ldu-render-check-'));

function html(postType, homeLogo, awayLogo) {
  const result = postType === 'result';
  return renderPostHtml({
    postType,
    match: {
      competitionType: 'ligapro',
      home: { shortName: 'LDU', abbrev: 'LDU', score: result ? '2' : null, winner: result },
      away: { shortName: 'Leones del Norte', abbrev: 'LEO', score: result ? '1' : null, winner: false },
      lduIsHome: true, venue: 'Estadio Rodrigo Paz Delgado', city: 'Quito', country: 'Ecuador',
    },
    homeLogo, awayLogo,
    dayLine: 'SÁB 18 JULIO', timeLine: result ? null : '19:30',
  });
}

async function shoot(name, postType, homeLogo, awayLogo) {
  const out = path.join(dir, `${name}.png`);
  const start = Date.now();
  await renderHtmlToPng(html(postType, homeLogo, awayLogo), out);
  const png = fs.readFileSync(out);
  // PNG signature, then IHDR: width and height as big-endian 32-bit integers.
  assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG', `${name}: not a PNG`);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350], `${name}: wrong size`);
  console.log(`${name}: ${png.length} bytes in ${Date.now() - start} ms`);
  return png;
}

// Pixels that differ by more than a hair of anti-aliasing between two PNGs.
async function pixelsApart(browser, a, b) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(async (srcs) => {
      const pixels = async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const ctx = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, img.width, img.height).data;
      };
      const [pa, pb] = await Promise.all(srcs.map(pixels));
      let n = 0;
      for (let i = 0; i < pa.length; i += 4) {
        if (Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2])) > 16) n++;
      }
      return n;
    }, [a, b].map((png) => `data:image/png;base64,${png.toString('base64')}`));
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  for (const type of ['fixture', 'result']) {
    const broken = await shoot(`${type}-broken-crest`, type, GOOD, BROKEN);
    const missing = await shoot(`${type}-no-crest`, type, GOOD, null);
    const none = await shoot(`${type}-no-crests`, type, null, null);
    // The broken crest must look like a club with no crest on file (the disc
    // shows, not a hole), and the good crest must really be drawn.
    const asDisc = await pixelsApart(browser, broken, missing);
    const drawn = await pixelsApart(browser, missing, none);
    console.log(`${type}: broken vs no crest ${asDisc} px apart, good crest vs none ${drawn} px apart`);
    assert.ok(asDisc <= 100, `${type}: a broken crest is not drawn as the initials disc`);
    assert.ok(drawn >= 5000, `${type}: the decodable crest did not show up`);
  }
  assert.deepEqual(warnings, [], 'the renderer hit its wait cap');
  console.log(`Render check passed. Images in ${dir}`);
} finally {
  await browser.close();
  await closeBrowser();
}
