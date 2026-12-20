/**
 * Colour-token check, chained into `npm run lint`.
 *
 * Every colour comes from a theme token (CLAUDE.md, BRAND / DESIGN TOKENS), so
 * a fixed Tailwind palette class such as `text-gray-500`, `bg-white` or
 * `text-red-700` fails here. Two kinds of file are let through:
 *  - `permanent` in allowlist.mjs: files that keep fixed colours on purpose;
 *  - `notYetMoved`: files still waiting for their move to tokens. An entry
 *    whose file has no fixed class left (or no longer exists) fails too, so
 *    the list can only shrink.
 *
 * shadcn's own files in components/ui and test files are not scanned.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notYetMoved, permanent } from "./allowlist.mjs";

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const UTILITY =
  "text|bg|border(?:-[xytrblse])?|divide|ring(?:-offset)?|outline|from|via|to|fill|stroke|shadow|accent|caret|decoration|placeholder";
const FIXED_CLASS = new RegExp(
  `(?<![\\w-])(?:${UTILITY})-(?:white|black|(?:${PALETTE})-(?:50|[1-9]00|950))(?![\\w-])`,
  "g",
);

const SCANNED_ROOTS = ["app", "components", "hooks", "lib"];
const isScanned = (file) =>
  /\.(ts|tsx)$/.test(file) &&
  !/\.test\.(ts|tsx)$/.test(file) &&
  !file.startsWith("components/ui/");

/** Every fixed palette class in a source text, as `{ line, name }`. */
export function findFixedColourClasses(source) {
  const found = [];
  for (const [index, text] of source.split("\n").entries()) {
    for (const match of text.matchAll(FIXED_CLASS)) {
      found.push({ line: index + 1, name: match[0] });
    }
  }
  return found;
}

/**
 * Judge a set of files against the allow-list.
 * `files` maps a repository path to its source; the lists hold paths.
 * Returns the problems as printable lines, empty when the check passes.
 */
export function checkColourTokens({ files, permanent, notYetMoved }) {
  const problems = [];
  const allowed = new Set([...permanent, ...notYetMoved]);
  for (const [file, source] of Object.entries(files)) {
    if (!isScanned(file) || allowed.has(file)) continue;
    for (const { line, name } of findFixedColourClasses(source)) {
      problems.push(
        `${file}:${line} uses the fixed colour class ${name}; use a theme token`,
      );
    }
  }
  for (const file of notYetMoved) {
    const source = files[file];
    if (source === undefined) {
      problems.push(
        `${file} is on the not-yet-moved list but is not a scanned file; remove it from scripts/colour-tokens/allowlist.mjs`,
      );
    } else if (findFixedColourClasses(source).length === 0) {
      problems.push(
        `${file} has no fixed colour classes left; remove it from scripts/colour-tokens/allowlist.mjs`,
      );
    }
  }
  return problems;
}

function main() {
  const repo = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../..",
  );
  // Tracked and new files alike, but nothing git ignores.
  const listed = execFileSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "-z",
      ...SCANNED_ROOTS,
    ],
    { cwd: repo, encoding: "utf8" },
  )
    .split("\0")
    .filter((file) => file && isScanned(file));
  const files = {};
  for (const file of listed) {
    const full = path.join(repo, file);
    if (fs.existsSync(full)) files[file] = fs.readFileSync(full, "utf8");
  }
  const problems = checkColourTokens({ files, permanent, notYetMoved });
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    console.error(
      `\ncolour tokens: ${problems.length} problem${problems.length === 1 ? "" : "s"}. See BRAND / DESIGN TOKENS in CLAUDE.md.`,
    );
    process.exit(1);
  }
  console.log(
    `colour tokens: ${Object.keys(files).length} files checked, ${notYetMoved.length} not yet moved.`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
