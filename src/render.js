// Renders poster HTML to a 1080x1350 PNG with Playwright Chromium.

import { chromium } from 'playwright';

// Most the renderer waits for fonts and crests before the screenshot. Both are
// inlined data URIs, so they settle in milliseconds; this only bounds a stuck one.
export const READY_TIMEOUT_MS = 3000;
// Most the poster's preparation (fonts, crest checks, type fitting) may take
// before the screenshot goes ahead anyway. It normally takes milliseconds.
export const PREPARE_TIMEOUT_MS = 5000;

let browserPromise = null;

async function getBrowser() {
  if (!browserPromise) browserPromise = chromium.launch();
  return browserPromise;
}

export async function renderHtmlToPng(html, outPath) {
  const browser = await getBrowser();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  try {
    await page.setContent(html, { waitUntil: 'networkidle' });
    // Load every bundled face, swap any crest the browser cannot draw for its
    // initials, then let the poster fit its type to the boxes, within a cap.
    const prepared = await page.evaluate((cap) => window.preparePoster?.(cap) ?? true, PREPARE_TIMEOUT_MS);
    if (!prepared) {
      console.warn(`render: poster preparation not finished (cap ${PREPARE_TIMEOUT_MS} ms), capturing anyway: ${outPath}`);
    }
    // Shoot as soon as the faces are in, the crests left on the poster are
    // decoded and that frame is painted (no fixed pause), within a cap.
    const ready = await page.evaluate((cap) => window.posterReady?.(cap) ?? true, READY_TIMEOUT_MS);
    if (!ready) {
      console.warn(`render: fonts or crests not settled (cap ${READY_TIMEOUT_MS} ms), capturing anyway: ${outPath}`);
    }
    await page.screenshot({ path: outPath, type: 'png' });
  } finally {
    await page.close();
  }
}

export async function closeBrowser() {
  if (browserPromise) {
    const b = await browserPromise;
    await b.close();
    browserPromise = null;
  }
}
