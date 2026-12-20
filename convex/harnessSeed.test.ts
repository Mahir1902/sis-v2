/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { internal } from "./_generated/api";
import schema from "./schema";

/**
 * Intent (screenshot harness brief):
 *  - "The seed function must refuse to run on any non-local deployment,
 *    because convex/ deploys with the app."
 *  - The seed covers every student status, paid / partly paid / unpaid
 *    students, issued and voided receipts, present / late / absent
 *    attendance, grades from A+ to F, invites, audit rows and three accounts.
 */

const modules = import.meta.glob("./**/*.*s");

const LOCAL = {
  CONVEX_CLOUD_URL: "http://127.0.0.1:3210",
  SIS_SCREENSHOT_HARNESS: "local",
};

function useEnv(env: Record<string, string>) {
  vi.stubEnv("CONVEX_CLOUD_URL", env.CONVEX_CLOUD_URL ?? "");
  vi.stubEnv("SIS_SCREENSHOT_HARNESS", env.SIS_SCREENSHOT_HARNESS ?? "");
}

afterEach(() => vi.unstubAllEnvs());

async function seedEverything(t: ReturnType<typeof convexTest>) {
  await t.mutation(internal.seed.seedReferenceData, {});
  await t.mutation(internal.harnessSeed.seedPeople, {
    hashedPassword: "not-a-real-hash",
  });
  await t.mutation(internal.harnessSeed.seedFees, {});
  await t.mutation(internal.harnessSeed.seedAttendance, {});
  for (const levelCode of ["03", "05", "08"]) {
    await t.mutation(internal.harnessSeed.seedGrades, { levelCode });
  }
  await t.mutation(internal.harnessSeed.seedAdminData, {});
}

describe("harness seed refuses anything but the local harness backend", () => {
  it.each([
    [
      "a cloud deployment, even with the opt-in set",
      {
        CONVEX_CLOUD_URL: "https://tidy-otter-123.convex.cloud",
        SIS_SCREENSHOT_HARNESS: "local",
      },
    ],
    [
      "a local backend without the opt-in",
      { CONVEX_CLOUD_URL: "http://127.0.0.1:3210" },
    ],
    ["a deployment with neither variable", {}],
  ])("refuses on %s and writes nothing", async (_label, env) => {
    useEnv(env);
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.seedReferenceData, {});

    const refusal = /Refusing to run/;
    await expect(
      t.mutation(internal.harnessSeed.seedPeople, { hashedPassword: "x" }),
    ).rejects.toThrow(refusal);
    await expect(t.mutation(internal.harnessSeed.seedFees, {})).rejects.toThrow(
      refusal,
    );
    await expect(
      t.mutation(internal.harnessSeed.seedAttendance, {}),
    ).rejects.toThrow(refusal);
    await expect(
      t.mutation(internal.harnessSeed.seedGrades, { levelCode: "05" }),
    ).rejects.toThrow(refusal);
    await expect(
      t.mutation(internal.harnessSeed.seedAdminData, {}),
    ).rejects.toThrow(refusal);

    const rows = await t.run(async (ctx) => ({
      students: (await ctx.db.query("students").collect()).length,
      users: (await ctx.db.query("users").collect()).length,
      feeStructure: (await ctx.db.query("feeStructure").collect()).length,
    }));
    expect(rows).toEqual({ students: 0, users: 0, feeStructure: 0 });
  });
});

describe("harness seed on the local harness backend", () => {
  it("seeds a school that covers every state the views show", async () => {
    useEnv(LOCAL);
    const t = convexTest(schema, modules);
    await seedEverything(t);

    const school = await t.run(async (ctx) => {
      const students = await ctx.db.query("students").collect();
      const enrollments = await ctx.db.query("enrollments").collect();
      const fees = await ctx.db.query("studentFees").collect();
      const feeStates = new Map<string, Set<string>>();
      for (const fee of fees) {
        const seen = feeStates.get(fee.studentId) ?? new Set<string>();
        seen.add(fee.status);
        feeStates.set(fee.studentId, seen);
      }
      const payment = { paid: 0, partly: 0, unpaid: 0 };
      for (const seen of feeStates.values()) {
        if (seen.size === 2) payment.partly += 1;
        else if (seen.has("paid")) payment.paid += 1;
        else payment.unpaid += 1;
      }
      const sorted = (values: Iterable<string | undefined>) =>
        [...new Set(values)].sort();
      return {
        students: students.length,
        statuses: sorted(students.map((s) => s.status)),
        classes: new Set(enrollments.map((e) => e.standardLevelId)).size,
        payment,
        receiptStatuses: sorted(
          (await ctx.db.query("receipts").collect()).map((r) => r.status),
        ),
        attendanceStatuses: sorted(
          (await ctx.db.query("attendance").collect()).map((a) => a.status),
        ),
        letters: sorted(
          (await ctx.db.query("computedGrades").collect()).map(
            (g) => g.letterGrade,
          ),
        ),
        inviteStatuses: sorted(
          (await ctx.db.query("invites").collect()).map((i) => i.status),
        ),
        auditActions: new Set(
          (await ctx.db.query("auditLogs").collect()).map((a) => a.action),
        ).size,
        accountRoles: sorted(
          await Promise.all(
            (await ctx.db.query("authAccounts").collect()).map(
              async (a) => (await ctx.db.get(a.userId))?.role,
            ),
          ),
        ),
      };
    });

    expect(school.students).toBe(30);
    expect(school.classes).toBe(3);
    expect(school.statuses).toEqual([
      "active",
      "expelled",
      "graduated",
      "suspended",
      "transferred",
      "withdrawn",
    ]);
    expect(school.payment.paid).toBeGreaterThan(0);
    expect(school.payment.partly).toBeGreaterThan(0);
    expect(school.payment.unpaid).toBeGreaterThan(0);
    expect(school.receiptStatuses).toEqual(["issued", "voided"]);
    expect(school.attendanceStatuses).toEqual(["absent", "late", "present"]);
    expect(school.letters).toEqual(["A", "A+", "B", "C", "D", "F"]);
    expect(school.inviteStatuses).toEqual(["accepted", "pending", "revoked"]);
    expect(school.auditActions).toBeGreaterThanOrEqual(8);
    expect(school.accountRoles).toEqual(["admin", "student", "teacher"]);
  });

  it("does not seed twice", async () => {
    useEnv(LOCAL);
    const t = convexTest(schema, modules);
    await t.mutation(internal.seed.seedReferenceData, {});
    await t.mutation(internal.harnessSeed.seedPeople, { hashedPassword: "x" });
    const second = await t.mutation(internal.harnessSeed.seedPeople, {
      hashedPassword: "x",
    });
    expect(second).toEqual({ status: "already_seeded" });
    const students = await t.run(
      async (ctx) => (await ctx.db.query("students").collect()).length,
    );
    expect(students).toBe(30);
  });
});
