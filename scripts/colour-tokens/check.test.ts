import { describe, expect, it } from "vitest";
import { checkColourTokens } from "./check.mjs";

/**
 * Intent (colour sweep plan, the "rule plus a lint check" choice): `npm run
 * lint` fails on fixed palette classes outside an allow-list of files not yet
 * moved to theme tokens and the receipt, which keeps its print colours.
 */
const RECEIPT = "components/receipts/ReceiptDocument.tsx";
const FEES = "app/(dashboard)/fees/page.tsx";
const STUDENTS = "app/(dashboard)/students/page.tsx";

const fixedSource = [
  '<h2 className="text-lg font-semibold">No student record linked</h2>',
  '<p className="text-sm text-gray-500 mt-1 hover:bg-red-50">Contact the office.</p>',
].join("\n");
const tokenSource =
  '<p className="bg-card text-muted-foreground border-school-green bg-tone-success text-primary-foreground hover:bg-primary/10">ok</p>';

function check(files: Record<string, string>, notYetMoved: string[] = []) {
  return checkColourTokens({ files, permanent: [RECEIPT], notYetMoved });
}

describe("checkColourTokens", () => {
  it("names the file, line and class of each fixed colour in a moved file", () => {
    expect(check({ [STUDENTS]: fixedSource })).toEqual([
      `${STUDENTS}:2 uses the fixed colour class text-gray-500; use a theme token`,
      `${STUDENTS}:2 uses the fixed colour class bg-red-50; use a theme token`,
    ]);
  });

  it("accepts theme tokens, tone tokens and the brand colours", () => {
    expect(check({ [STUDENTS]: tokenSource })).toEqual([]);
  });

  it("lets the receipt and a not-yet-moved file keep fixed colours", () => {
    expect(
      check({ [RECEIPT]: fixedSource, [FEES]: fixedSource }, [FEES]),
    ).toEqual([]);
  });

  it("asks for a listed file to be taken off the list once it is clean", () => {
    expect(check({ [FEES]: tokenSource }, [FEES])).toEqual([
      `${FEES} has no fixed colour classes left; remove it from scripts/colour-tokens/allowlist.mjs`,
    ]);
  });

  it("asks for a listed file that no longer exists to be taken off the list", () => {
    expect(check({}, [FEES])).toEqual([
      `${FEES} is on the not-yet-moved list but is not a scanned file; remove it from scripts/colour-tokens/allowlist.mjs`,
    ]);
  });

  it("does not scan shadcn's own components or test files", () => {
    expect(
      check({
        "components/ui/button.tsx": fixedSource,
        "app/(dashboard)/students/page.test.tsx": fixedSource,
      }),
    ).toEqual([]);
  });
});
