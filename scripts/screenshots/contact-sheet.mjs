/**
 * Builds contact sheets from a finished run's PNGs: one image per viewport
 * width, every view as a labelled thumbnail, so a pull request can show a whole
 * before or after run on one picture.
 *
 * Usage: node scripts/screenshots/contact-sheet.mjs <run-folder>
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const folder = process.argv[2];
if (!folder) {
  console.error(
    "Usage: node scripts/screenshots/contact-sheet.mjs <run-folder>",
  );
  process.exit(1);
}

const manifest = JSON.parse(
  fs.readFileSync(path.join(folder, "manifest.json"), "utf8"),
);

const browser = await chromium.launch();
try {
  for (const width of [375, 1280]) {
    const shots = manifest.results.filter((r) => r.ok && r.width === width);
    if (shots.length === 0) continue;
    const thumb = width === 375 ? 150 : 300;
    const cells = shots
      .map(
        (s) =>
          `<figure><img src="${pathToFileURL(path.join(folder, s.file))}" width="${thumb}"><figcaption>${s.name}</figcaption></figure>`,
      )
      .join("");
    const page = await browser.newPage({
      viewport: { width: width === 375 ? 1600 : 1900, height: 900 },
    });
    // A file page, not setContent: Chromium only loads file:// images from one.
    const sheet = path.join(folder, `contact-sheet@${width}.html`);
    fs.writeFileSync(
      sheet,
      `<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:16px;background:#f4f4f5;font:12px/1.3 system-ui,sans-serif;color:#18181b}
      main{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}
      figure{margin:0;background:#fff;border:1px solid #d4d4d8;padding:6px}
      img{display:block;max-height:${width === 375 ? 330 : 190}px;object-fit:cover;object-position:top}
      figcaption{margin-top:4px;font:11px ui-monospace,monospace;max-width:${thumb}px;overflow-wrap:anywhere}
    </style><main>${cells}</main>`,
    );
    await page.goto(pathToFileURL(sheet).href);
    fs.rmSync(sheet);
    await page.waitForLoadState("load");
    await page.screenshot({
      path: path.join(folder, `contact-sheet@${width}.png`),
      fullPage: true,
    });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`contact sheets written to ${folder}`);
