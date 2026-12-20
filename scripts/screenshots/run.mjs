/**
 * Screenshot harness: `npm run screenshots`.
 *
 * Renders the real signed-in pages against made-up data and saves a PNG of
 * every named view (scripts/screenshots/views.mjs) at 375x812 and 1280x800,
 * plus the receipt under print media. It exists so a visual pull request can
 * show the same views before and after.
 *
 * What it starts, all throwaway and all stopped when it exits:
 *  1. A local Convex backend. The CLI runs from a scratch project folder that
 *     holds a copy of `convex/` and `lib/` and its own `.env.local`, so it can
 *     neither read nor rewrite the working copy's `.env.local` (which may name
 *     a cloud deployment with real data). The harness refuses to go on unless
 *     the deployment it got is an anonymous local one on 127.0.0.1.
 *  2. A production build of the app served on a port that is never 3000.
 *  3. Chromium, driven by scripts/screenshots/shoot.mjs.
 *
 * Options:
 *   --theme light|dark   colour scheme to emulate (default light)
 *   --label <name>       run folder name (default <branch>-<short commit>)
 *   --out <folder>       parent folder for runs (default ~/sis-v2-screenshots)
 *   --port <number>      app port (default 3100; 3000 is refused)
 *   --only a,b           shoot only these view names
 *   --skip-build         reuse the last build (same commit and backend port)
 *   --serve              seed and serve, then wait instead of shooting, so the
 *                        seeded app can be opened by hand; Ctrl-C stops it
 */
import { execFileSync, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertLocalDeployment, parseEnvFile } from "./guard.mjs";

const repo = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const options = parseArgs(process.argv.slice(2));
const children = [];
let workDir;

function parseArgs(argv) {
  const parsed = {
    theme: "light",
    port: 3100,
    out: path.join(os.homedir(), "sis-v2-screenshots"),
  };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined) fail(`${flag} needs a value`);
      return next;
    };
    if (flag === "--theme") parsed.theme = value();
    else if (flag === "--label") parsed.label = value();
    else if (flag === "--out") parsed.out = path.resolve(value());
    else if (flag === "--port") parsed.port = Number(value());
    else if (flag === "--only") parsed.only = value();
    else if (flag === "--skip-build") parsed.skipBuild = true;
    else if (flag === "--serve") parsed.serve = true;
    else fail(`Unknown option ${flag}`);
  }
  if (!["light", "dark"].includes(parsed.theme)) {
    fail("--theme must be light or dark");
  }
  if (!Number.isInteger(parsed.port) || parsed.port === 3000) {
    fail("--port must be a number other than 3000 (the usual dev server)");
  }
  return parsed;
}

function fail(message) {
  console.error(`screenshots: ${message}`);
  process.exit(1);
}

const log = (message) => console.log(`screenshots: ${message}`);

/** The environment for child processes, with no deployment selection in it. */
function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("CONVEX_") || key === "NEXT_PUBLIC_CONVEX_URL") {
      delete env[key];
    }
  }
  return { ...env, ...extra };
}

function start(name, command, args, spawnOptions) {
  const logFile = path.join(workDir, `${name}.log`);
  const out = fs.openSync(logFile, "a");
  const child = spawn(command, args, {
    ...spawnOptions,
    detached: true, // own process group, so stop() reaches grandchildren
    stdio: ["ignore", out, out],
  });
  children.push({ name, child });
  return { child, logFile };
}

function stopAll() {
  for (const { child } of children.splice(0).reverse()) {
    if (child.exitCode !== null || child.pid === undefined) continue;
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      // already gone
    }
  }
}

async function waitFor(what, check, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const result = await check();
    if (result) return result;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });
}

function convex(scratch, args, extraEnv = {}) {
  return execFileSync(
    process.execPath,
    [path.join(repo, "node_modules/convex/bin/main.js"), ...args],
    {
      cwd: scratch,
      env: cleanEnv({ CONVEX_AGENT_MODE: "anonymous", ...extraEnv }),
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
    },
  );
}

async function main() {
  const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    cwd: repo,
    encoding: "utf8",
  }).trim();
  const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
    cwd: repo,
    encoding: "utf8",
  })
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, "-");
  const label = options.label ?? `${branch}-${commit}`;
  const outDir = path.join(options.out, label, options.theme);
  if (!path.relative(repo, outDir).startsWith("..")) {
    fail("--out must be outside the repository; screenshots are not committed");
  }
  if (!(await portIsFree(options.port))) {
    fail(`port ${options.port} is in use; pass --port`);
  }

  // SIS_SCREENSHOTS_WORK_DIR pins where the work folder is made and gets a
  // harness.pid, so a supervisor can stop the run (SIGTERM stops everything).
  workDir = process.env.SIS_SCREENSHOTS_WORK_DIR
    ? fs.mkdtempSync(path.join(process.env.SIS_SCREENSHOTS_WORK_DIR, "run-"))
    : fs.mkdtempSync(path.join(os.tmpdir(), "sis-screenshots-"));
  if (process.env.SIS_SCREENSHOTS_WORK_DIR) {
    fs.writeFileSync(
      path.join(process.env.SIS_SCREENSHOTS_WORK_DIR, "harness.pid"),
      String(process.pid),
    );
  }
  log(`work folder ${workDir}`);

  // ── 1. Local Convex backend, from a scratch copy of the functions ─────────
  const scratch = path.join(workDir, "project");
  fs.mkdirSync(scratch);
  // Only files git tracks or would track: ignored local files (fixtures with
  // real data, private seed scripts) must neither leave the working copy nor
  // be pushed to the backend.
  const sources = execFileSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "-z",
      "convex",
      "lib",
    ],
    { cwd: repo, encoding: "utf8" },
  )
    .split("\0")
    .filter((file) => file && fs.existsSync(path.join(repo, file)));
  for (const file of sources) {
    fs.mkdirSync(path.dirname(path.join(scratch, file)), { recursive: true });
    fs.copyFileSync(path.join(repo, file), path.join(scratch, file));
  }
  fs.copyFileSync(
    path.join(repo, "package.json"),
    path.join(scratch, "package.json"),
  );
  fs.symlinkSync(
    path.join(repo, "node_modules"),
    path.join(scratch, "node_modules"),
  );

  log("starting a local Convex backend");
  const backend = start(
    "convex",
    process.execPath,
    [
      path.join(repo, "node_modules/convex/bin/main.js"),
      "dev",
      "--typecheck",
      "disable",
      "--codegen",
      "disable",
      "--tail-logs",
      "disable",
    ],
    { cwd: scratch, env: cleanEnv({ CONVEX_AGENT_MODE: "anonymous" }) },
  );
  const scratchEnvFile = path.join(scratch, ".env.local");
  await waitFor(
    "the Convex backend to accept the functions",
    () => {
      if (backend.child.exitCode !== null) {
        throw new Error(`convex dev exited; see ${backend.logFile}`);
      }
      return (
        fs.existsSync(scratchEnvFile) &&
        /Convex functions ready/.test(fs.readFileSync(backend.logFile, "utf8"))
      );
    },
    300_000,
  );
  const convexUrl = assertLocalDeployment(parseEnvFile(scratchEnvFile));
  log(`local backend at ${convexUrl}`);

  // ── 2. Backend variables: auth keys, harness opt-in, throwaway password ───
  const password = crypto.randomBytes(18).toString("base64url");
  const backendEnvFile = path.join(workDir, "backend.env");
  execFileSync(
    process.execPath,
    [
      path.join(repo, "scripts/generate-auth-keys.mjs"),
      "--write-env",
      backendEnvFile,
    ],
    { cwd: repo, stdio: "ignore" },
  );
  fs.appendFileSync(
    backendEnvFile,
    [
      `SITE_URL=http://localhost:${options.port}`,
      "SIS_SCREENSHOT_HARNESS=local",
      `SIS_SCREENSHOT_PASSWORD=${password}`,
      "",
    ].join("\n"),
    { mode: 0o600 },
  );
  try {
    convex(scratch, ["env", "set", "--from-file", backendEnvFile, "--force"]);
  } finally {
    fs.rmSync(backendEnvFile, { force: true }); // holds the private key
  }

  // ── 3. Seed ───────────────────────────────────────────────────────────────
  log("seeding made-up school data");
  convex(scratch, ["run", "seed:seedReferenceData"]);
  convex(scratch, ["run", "harnessSeedNode:seedSampleSchool"]);
  log(
    `seeded: ${convex(scratch, ["run", "harnessSeed:harnessCounts"]).replace(/\s+/g, " ")}`,
  );

  // ── 4. The app, built against the local backend, on its own port ──────────
  const appEnv = cleanEnv({
    NEXT_PUBLIC_CONVEX_URL: convexUrl,
    NEXT_TELEMETRY_DISABLED: "1",
  });
  const nextBin = path.join(repo, "node_modules/next/dist/bin/next");
  const stamp = path.join(repo, ".next", "screenshots-build.json");
  const wanted = JSON.stringify({ commit, convexUrl });
  const reusable =
    options.skipBuild &&
    fs.existsSync(stamp) &&
    fs.readFileSync(stamp, "utf8") === wanted;
  if (!reusable) {
    log("building the app (about a minute)");
    execFileSync(process.execPath, [nextBin, "build"], {
      cwd: repo,
      env: appEnv,
      stdio: [
        "ignore",
        fs.openSync(path.join(workDir, "build.log"), "a"),
        "inherit",
      ],
    });
    fs.writeFileSync(stamp, wanted);
  }
  const app = start(
    "next",
    process.execPath,
    [nextBin, "start", "-p", String(options.port)],
    { cwd: repo, env: appEnv },
  );
  const baseURL = `http://localhost:${options.port}`;
  await waitFor(
    "the app to answer",
    async () => {
      if (app.child.exitCode !== null) {
        throw new Error(`next start exited; see ${app.logFile}`);
      }
      try {
        return (await fetch(`${baseURL}/login`)).ok;
      } catch {
        return false;
      }
    },
    60_000,
  );
  log(`app at ${baseURL}`);

  const ids = JSON.parse(convex(scratch, ["run", "harnessSeed:harnessIds"]));
  for (const [name, id] of Object.entries(ids)) {
    if (!id) throw new Error(`The seed has no ${name} for the views to open`);
  }

  if (options.serve) {
    const passwordFile = path.join(workDir, "password.txt");
    fs.writeFileSync(passwordFile, `${password}\n`, { mode: 0o600 });
    log(
      "accounts: admin@harness.test, teacher@harness.test, student@harness.test",
    );
    log(`their password is in ${passwordFile}`);
    log("serving until stopped (Ctrl-C)");
    await new Promise(() => {});
  }

  // ── 5. Shoot ──────────────────────────────────────────────────────────────
  fs.rmSync(outDir, { recursive: true, force: true });
  const shotEnv = {
    ...process.env,
    SIS_SHOT_BASE_URL: baseURL,
    SIS_SHOT_OUT: outDir,
    SIS_SHOT_THEME: options.theme,
    SIS_SHOT_PASSWORD: password,
    SIS_SHOT_IDS: JSON.stringify(ids),
    ...(options.only ? { SIS_SHOT_ONLY: options.only } : {}),
  };
  let failed = false;
  try {
    execFileSync(
      process.execPath,
      [path.join(repo, "scripts/screenshots/shoot.mjs")],
      { cwd: repo, env: shotEnv, stdio: "inherit" },
    );
  } catch {
    failed = true;
  }
  execFileSync(
    process.execPath,
    [path.join(repo, "scripts/screenshots/contact-sheet.mjs"), outDir],
    { cwd: repo, stdio: "inherit" },
  );
  log(`screenshots in ${outDir}`);
  return failed ? 1 : 0;
}

/**
 * Stops the servers and, unless the run failed, deletes the work folder (the
 * backend's database, the copied functions, logs, the serve-mode password).
 * A failed run keeps it, because its error message points at the logs there.
 */
async function finish(code, { keepWorkDir }) {
  const stopped = children.map(({ child }) => child);
  stopAll();
  await waitFor(
    "the servers to stop",
    () => stopped.every((child) => child.exitCode !== null || child.signalCode),
    10_000,
  ).catch(() => {});
  if (workDir && !keepWorkDir) {
    fs.rmSync(workDir, { recursive: true, force: true, maxRetries: 5 });
  }
  process.exit(code);
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => finish(130, { keepWorkDir: false }));
}

main()
  .then((code) => finish(code, { keepWorkDir: code !== 0 }))
  .catch((error) => {
    console.error(`screenshots: ${error.message}`);
    if (workDir) console.error(`screenshots: logs are in ${workDir}`);
    return finish(1, { keepWorkDir: true });
  });
