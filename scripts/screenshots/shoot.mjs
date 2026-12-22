/**
 * Signs in per role against a running app and saves every named view,
 * the signed-out ones from a context with no session.
 * Started by `run.mjs`; configured through environment variables:
 *
 *   SIS_SHOT_BASE_URL   the harness's Next server
 *   SIS_SHOT_OUT        folder for the PNGs (outside the repository)
 *   SIS_SHOT_THEME      light (default) or dark
 *   SIS_SHOT_PASSWORD   the password the seed gave the three accounts
 *   SIS_SHOT_IDS        JSON of the seeded record ids the views open
 *   SIS_SHOT_ONLY       optional comma list of view names to shoot
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { printViews, VIEWPORTS, views } from "./views.mjs";

const ACCOUNTS = {
  admin: "admin@harness.test",
  teacher: "teacher@harness.test",
  student: "student@harness.test",
  deactivated: "former.teacher@harness.test",
};

const baseURL = requiredEnv("SIS_SHOT_BASE_URL");
const outDir = requiredEnv("SIS_SHOT_OUT");
const password = requiredEnv("SIS_SHOT_PASSWORD");
const ids = JSON.parse(requiredEnv("SIS_SHOT_IDS"));
const theme = process.env.SIS_SHOT_THEME === "dark" ? "dark" : "light";
const only = process.env.SIS_SHOT_ONLY
  ? new Set(process.env.SIS_SHOT_ONLY.split(",").map((s) => s.trim()))
  : null;

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function openContext(browser) {
  const context = await browser.newContext({
    baseURL,
    colorScheme: theme,
    viewport: VIEWPORTS[1],
    reducedMotion: "reduce",
  });
  // next-themes (a later pull request) stores the choice under "theme".
  await context.addInitScript((t) => {
    try {
      window.localStorage.setItem("theme", t);
    } catch {}
  }, theme);
  return { context, page: await context.newPage() };
}

async function signIn(browser, role) {
  const { context, page } = await openContext(browser);
  await page.goto("/login");
  await page.getByLabel("Email").fill(ACCOUNTS[role]);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
    timeout: 30_000,
  });
  return { context, page };
}

async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  // Convex queries stream in after load; wait for loading skeletons to go.
  await page
    .locator('[data-slot="skeleton"], .animate-pulse')
    .first()
    .waitFor({ state: "detached", timeout: 15_000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

/**
 * The dashboard scrolls inside its own container, so a full-page shot would
 * stop at the viewport. Make the viewport as tall as the tallest scrolled
 * content (capped), which lays the whole page out without scrolling.
 */
async function growToContent(page, viewport) {
  const overflow = await page.evaluate(() => {
    let most = 0;
    for (const el of document.querySelectorAll("*")) {
      const style = getComputedStyle(el);
      if (!/(auto|scroll)/.test(style.overflowY)) continue;
      el.scrollTop = 0;
      most = Math.max(most, el.scrollHeight - el.clientHeight);
    }
    return most;
  });
  if (overflow > 0) {
    await page.setViewportSize({
      width: viewport.width,
      height: Math.min(viewport.height + overflow, 6000),
    });
    await page.waitForTimeout(300);
  }
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const sessions = {};
  const results = [];
  try {
    for (const role of Object.keys(ACCOUNTS)) {
      sessions[role] = await signIn(browser, role);
    }
    sessions.signedOut = await openContext(browser);
    const wanted = (name) => !only || only.has(name);

    for (const view of views.filter((v) => wanted(v.name))) {
      const { page } = sessions[view.role];
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const ctx = {
          page,
          ids,
          goto: async (route) => {
            await page.goto(route);
            await settle(page);
            // At phone width the expanded sidebar covers the page, so fold
            // it to its rail to photograph the page itself. A shell with a
            // drawer instead has no such button and is left alone.
            const fold = page.getByRole("button", { name: "Collapse sidebar" });
            if (viewport.width < 768 && (await fold.isVisible())) {
              await fold.click();
            }
          },
        };
        const file = `${view.name}@${viewport.width}.png`;
        try {
          await view.open(ctx);
          await settle(page);
          await growToContent(page, viewport);
          await page.screenshot({
            path: path.join(outDir, file),
            fullPage: true,
          });
          results.push({
            name: view.name,
            width: viewport.width,
            file,
            ok: true,
          });
        } catch (error) {
          results.push({
            name: view.name,
            width: viewport.width,
            file,
            ok: false,
            error: String(error).split("\n")[0],
          });
        }
        await page.keyboard.press("Escape").catch(() => {});
      }
    }

    for (const view of printViews.filter((v) => wanted(v.name))) {
      const { page } = sessions[view.role];
      await page.setViewportSize(VIEWPORTS[1]);
      const file = `${view.name}@1280.png`;
      try {
        await page.goto(view.path({ ids }));
        await settle(page);
        await page.emulateMedia({ media: "print", colorScheme: theme });
        await page.screenshot({
          path: path.join(outDir, file),
          fullPage: true,
        });
        results.push({ name: view.name, width: 1280, file, ok: true });
      } catch (error) {
        results.push({
          name: view.name,
          width: 1280,
          file,
          ok: false,
          error: String(error).split("\n")[0],
        });
      } finally {
        await page.emulateMedia({ media: null, colorScheme: theme });
      }
    }
  } finally {
    await browser.close();
  }

  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    `${JSON.stringify({ theme, results }, null, 2)}\n`,
  );
  const failed = results.filter((r) => !r.ok);
  console.log(
    `shot ${results.length - failed.length}/${results.length} views to ${outDir}`,
  );
  for (const f of failed) console.log(`  FAILED ${f.file}: ${f.error}`);
  if (failed.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
