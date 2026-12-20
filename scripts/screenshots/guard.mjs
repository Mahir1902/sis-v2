/**
 * The gate between the screenshot harness and somebody's real data: the
 * deployment the Convex CLI configured must be an anonymous local one served
 * from this machine. A cloud deployment is named `dev:…`, `prod:…` or
 * `preview:…` and lives on an https `*.convex.cloud` URL; a local deployment
 * linked to a cloud project is named `local:…` and is refused too, because the
 * harness never needs a Convex account.
 */
import fs from "node:fs";

/** Reads KEY=value lines the way the Convex CLI writes its `.env.local`. */
export function parseEnvFile(file) {
  const values = {};
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*?)(\s+#.*)?$/);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return values;
}

/** Returns the backend URL, or throws when `env` is not a local deployment. */
export function assertLocalDeployment(env) {
  const deployment = env.CONVEX_DEPLOYMENT ?? "";
  const url = env.NEXT_PUBLIC_CONVEX_URL ?? env.CONVEX_URL ?? "";
  let parsed = null;
  try {
    parsed = new URL(url);
  } catch {
    // refused below
  }
  if (
    !deployment.startsWith("anonymous:") ||
    parsed?.protocol !== "http:" ||
    parsed.hostname !== "127.0.0.1"
  ) {
    throw new Error(
      `Refusing to continue: expected an anonymous local Convex deployment on 127.0.0.1, got "${deployment}" at "${url}".`,
    );
  }
  return url;
}
