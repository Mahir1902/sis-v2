/**
 * The screenshot harness's seed functions live in `convex/`, which deploys
 * with the app, so each one calls this first. It passes only when BOTH hold:
 *
 *  - `CONVEX_CLOUD_URL`, which every Convex backend sets for itself, points at
 *    this machine; a cloud deployment's is an https `*.convex.cloud` URL; and
 *  - `SIS_SCREENSHOT_HARNESS` is `local`, a variable only the harness sets on
 *    the throwaway backend it starts.
 *
 * Fails closed: a missing variable is a refusal, never a pass.
 */
const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);

export const HARNESS_OPT_IN_VARIABLE = "SIS_SCREENSHOT_HARNESS";

type Env = Record<string, string | undefined>;

export function isLocalHarnessDeployment(env: Env): boolean {
  if (env[HARNESS_OPT_IN_VARIABLE] !== "local") return false;
  const url = env.CONVEX_CLOUD_URL;
  if (!url) return false;
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "http:" && LOCAL_HOSTNAMES.has(hostname);
  } catch {
    return false;
  }
}

export function assertLocalHarnessDeployment(env: Env = process.env): void {
  if (!isLocalHarnessDeployment(env)) {
    throw new Error(
      "Refusing to run: the screenshot harness seed only runs on a local Convex backend started by `npm run screenshots`.",
    );
  }
}
