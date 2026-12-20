/**
 * Generates RS256 key pair for @convex-dev/auth.
 * Run once, then copy the printed commands into your terminal.
 *
 * Usage: node scripts/generate-auth-keys.mjs
 *
 * With `--write-env <path>` it prints nothing and instead writes the two
 * variables to that file in .env format, for
 * `npx convex env set --from-file <path>` (used by the screenshot harness).
 */

import fs from "node:fs";
import { exportJWK, exportPKCS8, generateKeyPair } from "jose";

const { privateKey, publicKey } = await generateKeyPair("RS256");

const privatePem = await exportPKCS8(privateKey);
const publicJwk = await exportJWK(publicKey);

const jwks = JSON.stringify({
  keys: [{ ...publicJwk, use: "sig", alg: "RS256" }],
});
const privateKeyOneLine = privatePem.replace(/\n/g, "\\n");

const envFileFlag = process.argv.indexOf("--write-env");
if (envFileFlag !== -1) {
  const envFile = process.argv[envFileFlag + 1];
  if (!envFile) {
    console.error("--write-env needs a path");
    process.exit(1);
  }
  // Double quotes make dotenv turn the \n escapes back into line breaks.
  fs.writeFileSync(
    envFile,
    `JWT_PRIVATE_KEY="${privateKeyOneLine}"\nJWKS='${jwks}'\n`,
    { mode: 0o600 },
  );
  process.exit(0);
}

console.log("\n✅ Auth keys generated. Run the following commands:\n");
console.log(`npx convex env set JWT_PRIVATE_KEY '${privateKeyOneLine}'`);
console.log(`\nnpx convex env set JWKS '${jwks}'`);
console.log("\nThen restart your Convex dev server.\n");
