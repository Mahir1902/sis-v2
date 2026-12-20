"use node";

import { makeFunctionReference } from "convex/server";
import { Scrypt } from "lucia";
import { internalAction } from "./_generated/server";
import { assertLocalHarnessDeployment } from "./lib/localOnly";

// makeFunctionReference avoids a circular type import through _generated/api,
// the same way seedAdmin.ts does.
const stage = <Args extends Record<string, unknown>, Result>(name: string) =>
  makeFunctionReference<"mutation", Args, Result>(`harnessSeed:${name}`);

const seedPeople = stage<{ hashedPassword: string }, { status: string }>(
  "seedPeople",
);
const seedFees = stage<Record<string, never>, unknown>("seedFees");
const seedAttendance = stage<Record<string, never>, unknown>("seedAttendance");
const seedGrades = stage<{ levelCode: string }, unknown>("seedGrades");
const seedAdminData = stage<Record<string, never>, unknown>("seedAdminData");

/**
 * Seeds the made-up school the screenshot harness photographs. Hashing the
 * password needs Node, so this action drives the mutation stages in order.
 * Refuses on any deployment but the local backend the harness starts.
 * Run by `scripts/screenshots/run.mjs` after `seed:seedReferenceData`.
 */
export const seedSampleSchool = internalAction({
  args: {},
  handler: async (ctx) => {
    assertLocalHarnessDeployment();
    const password = process.env.SIS_SCREENSHOT_PASSWORD;
    if (!password) throw new Error("SIS_SCREENSHOT_PASSWORD is not set");

    const people = await ctx.runMutation(seedPeople, {
      hashedPassword: await new Scrypt().hash(password),
    });
    if (people.status === "already_seeded") return people;
    await ctx.runMutation(seedFees, {});
    await ctx.runMutation(seedAttendance, {});
    for (const levelCode of ["03", "05", "08"]) {
      await ctx.runMutation(seedGrades, { levelCode });
    }
    await ctx.runMutation(seedAdminData, {});
    return { status: "seeded" };
  },
});
