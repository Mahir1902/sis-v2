import { v } from "convex/values";
import { dhakaDate, isWeekend, shiftDate } from "../lib/attendanceDate";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "./_generated/server";
import { logAudit } from "./auditLogs";
import { recomputeGrade } from "./computedGrades";
import {
  type Actor,
  applyDiscount,
  assignFee,
  collect,
  type PaymentMode,
  voidAndReissue,
  voidReceipt,
} from "./lib/feeLedger";
import { assertLocalHarnessDeployment } from "./lib/localOnly";

/**
 * Made-up school data for the screenshot harness (`npm run screenshots`).
 *
 * Nothing here is real: names are invented, numbers are `DEMO-…`, emails end in
 * `.test`. The stages run in order from `harnessSeedNode:seedSampleSchool`;
 * they are separate mutations only to stay inside Convex's per-transaction
 * read/write limits. Every stage refuses to run anywhere but the local backend
 * the harness starts (`convex/lib/localOnly.ts`) because this file deploys
 * with the app.
 *
 * Money and grades go through the real ledger (`collect`, `voidReceipt`,
 * `recomputeGrade`), so receipts, sessions and computed grades are consistent
 * the way the app writes them.
 */

export const ADMIN_EMAIL = "admin@harness.test";
export const TEACHER_EMAIL = "teacher@harness.test";
export const STUDENT_EMAIL = "student@harness.test";
/** Still able to sign in, so the screens a deactivated account meets can be shot. */
export const DEACTIVATED_EMAIL = "former.teacher@harness.test";

const DAY_MS = 86_400_000;
const STUDENT_PREFIX = "DEMO-";

type Status = NonNullable<Doc<"students">["status"]>;

interface ClassPlan {
  code: string; // standardLevels.code
  section: string;
  age: number;
  /** Roster slots (0-9) that are not on the open roster, with how they left. */
  leavers: Record<number, Exclude<Status, "active" | "suspended">>;
  suspended: number[];
  /** Mean CA percentage per open student, in roster order (A+ down to F). */
  targets: number[];
  subjects: { name: string; offset: number; casMarked: 1 | 2 | 3 }[];
}

const CLASS_PLANS: ClassPlan[] = [
  {
    code: "03",
    section: "A",
    age: 8,
    leavers: { 9: "withdrawn" },
    suspended: [8],
    targets: [92, 85, 78, 71, 64, 58, 51, 43, 68],
    subjects: [
      { name: "Mathematics", offset: 0, casMarked: 3 },
      { name: "English", offset: 3, casMarked: 3 },
      // CA-3 exists but is not marked yet, so the grade reads as provisional.
      { name: "Science", offset: -3, casMarked: 2 },
    ],
  },
  {
    code: "05",
    section: "A",
    age: 10,
    leavers: { 9: "transferred" },
    suspended: [],
    targets: [95, 88, 82, 74, 67, 61, 55, 47, 79],
    subjects: [
      { name: "Mathematics", offset: 0, casMarked: 3 },
      { name: "English", offset: 3, casMarked: 3 },
      { name: "Science", offset: -3, casMarked: 3 },
    ],
  },
  {
    code: "08",
    section: "B",
    age: 13,
    leavers: { 8: "graduated", 9: "expelled" },
    suspended: [],
    targets: [91, 84, 77, 69, 62, 54, 46, 73],
    subjects: [
      { name: "Mathematics", offset: 0, casMarked: 3 },
      { name: "English", offset: 3, casMarked: 3 },
      { name: "Physics", offset: -3, casMarked: 3 },
    ],
  },
];

const FIRST_NAMES = [
  "Aarav",
  "Mira",
  "Zayan",
  "Anika",
  "Rafi",
  "Samira",
  "Tahmid",
  "Nabila",
  "Imran",
  "Lamia",
  "Farzan",
  "Ishrat",
  "Kabir",
  "Rima",
  "Sabbir",
  "Tania",
  "Yusuf",
  "Zara",
  "Arif",
  "Dina",
  "Nafis",
  "Orin",
  "Parvez",
  "Nusaiba",
  "Rubaiya",
  "Shafin",
  "Tasnim",
  "Umar",
  "Wafa",
  "Yasmin",
];
const SURNAMES = [
  "Rahman",
  "Chowdhury",
  "Hossain",
  "Karim",
  "Sultana",
  "Ahmed",
  "Islam",
  "Das",
  "Akter",
  "Mahmud",
];

const TUITION_BY_CODE: Record<string, number> = {
  "03": 3500,
  "05": 4200,
  "08": 5200,
};

/** Fully local helper: stable 0..n-1 pick so every run seeds the same school. */
const pick = <T>(list: readonly T[], i: number): T => list[i % list.length];

async function levelByCode(ctx: MutationCtx, code: string) {
  const level = (await ctx.db.query("standardLevels").collect()).find(
    (l) => l.code === code,
  );
  if (!level) {
    throw new Error(
      `Standard level ${code} is missing. Run seed:seedReferenceData first.`,
    );
  }
  return level;
}

async function currentYear(ctx: MutationCtx) {
  const today = dhakaDate();
  const years = await ctx.db.query("academicYears").collect();
  const covering = years.filter(
    (y) => dhakaDate(y.startDate) <= today && today <= dhakaDate(y.endDate),
  );
  // The seed's year ranges end in 2027; after that fall back to the last one
  // rather than fail, so an old checkout still gets a populated school.
  const year =
    covering.length === 1
      ? covering[0]
      : [...years].sort((a, b) => b.startDate - a.startDate)[0];
  if (!year) {
    throw new Error("No academic years. Run seed:seedReferenceData first.");
  }
  return year;
}

async function campusOne(ctx: MutationCtx) {
  const campus = (await ctx.db.query("campuses").collect()).find(
    (c) => c.name === "Campus 01",
  );
  if (!campus) throw new Error("Campus 01 is missing.");
  return campus;
}

async function userByEmail(ctx: MutationCtx, email: string) {
  const user = await ctx.db
    .query("users")
    .withIndex("by_email", (q) => q.eq("email", email))
    .first();
  if (!user) throw new Error(`${email} is missing. Run the people stage.`);
  return user;
}

/** Open enrollments of the demo students, in class then roster order. */
async function openRoster(ctx: MutationCtx, yearId: Id<"academicYears">) {
  const rows: {
    student: Doc<"students">;
    enrollment: Doc<"enrollments">;
    plan: ClassPlan;
    slot: number;
  }[] = [];
  for (const plan of CLASS_PLANS) {
    const level = await levelByCode(ctx, plan.code);
    const enrollments = await ctx.db
      .query("enrollments")
      .withIndex("by_standard_level", (q) => q.eq("standardLevelId", level._id))
      .collect();
    for (const enrollment of enrollments) {
      if (enrollment.academicYear !== yearId) continue;
      if (enrollment.exitDate !== undefined) continue;
      const student = await ctx.db.get(enrollment.studentId);
      if (!student?.studentNumber.startsWith(STUDENT_PREFIX)) continue;
      const slot = Number(student.studentNumber.slice(-2)) - 1;
      rows.push({ student, enrollment, plan, slot });
    }
  }
  return rows.sort(
    (a, b) =>
      CLASS_PLANS.indexOf(a.plan) - CLASS_PLANS.indexOf(b.plan) ||
      a.slot - b.slot,
  );
}

// ─── Stage 1: people ─────────────────────────────────────────────────────────

export const seedPeople = internalMutation({
  args: { hashedPassword: v.string() },
  handler: async (ctx, { hashedPassword }) => {
    assertLocalHarnessDeployment();

    const already = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", ADMIN_EMAIL))
      .first();
    if (already) return { status: "already_seeded" as const };

    const year = await currentYear(ctx);
    const campus = await campusOne(ctx);
    const now = Date.now();

    // A year with no semester split shows "—" in the reports; give it one.
    await ctx.db.patch(year._id, {
      semester1EndDate: Date.UTC(
        new Date(year.startDate).getUTCFullYear(),
        11,
        31,
      ),
    });

    const studentIds: Id<"students">[] = [];
    let n = 0;
    for (const [classIndex, plan] of CLASS_PLANS.entries()) {
      const level = await levelByCode(ctx, plan.code);
      for (let slot = 0; slot < 10; slot++) {
        const name = `${pick(FIRST_NAMES, n)} ${pick(SURNAMES, n * 3 + classIndex)}`;
        const rest = name.split(" ").slice(1);
        const fatherName = `${pick(FIRST_NAMES, 2 * n + 12)} ${rest.join(" ")}`;
        const leaver = plan.leavers[slot];
        const status: Status = leaver
          ? leaver
          : plan.suspended.includes(slot)
            ? "suspended"
            : "active";
        const phone = `0170000${String(1000 + n).slice(-4)}`;
        const studentId = await ctx.db.insert("students", {
          studentNumber: `${STUDENT_PREFIX}${plan.code}-${String(slot + 1).padStart(2, "0")}`,
          studentFullName: name,
          gender: n % 2 === 0 ? "Male" : "Female",
          dateOfBirth: Date.UTC(
            new Date(now).getUTCFullYear() - plan.age,
            (n * 5) % 12,
            1 + ((n * 7) % 27),
          ),
          placeOfBirth: "Dhaka",
          citizenship: "Bangladeshi",
          religion: "Islam",
          bloodGroup: pick(["O+", "A+", "B+", "AB+", "O-"], n),
          admissionDate: Date.UTC(2024, 5, 1),
          classStartDate: year.startDate,
          presentAddress: `House ${10 + n}, Road ${1 + (n % 9)}, Uttara, Dhaka`,
          permanentAddress: `House ${10 + n}, Road ${1 + (n % 9)}, Uttara, Dhaka`,
          healthIssue:
            n % 9 === 4
              ? { hasHealthIssues: true, issueDescription: "Mild asthma" }
              : { hasHealthIssues: false },
          fatherName,
          fatherOccupation: pick(["Engineer", "Shop owner", "Banker"], n),
          fatherPhoneNumber: phone,
          fatherEmail: `parent${n + 1}@harness.test`,
          motherName: `${pick(FIRST_NAMES, 2 * n + 7)} ${rest.join(" ")}`,
          motherOccupation: pick(["Teacher", "Doctor", "Homemaker"], n),
          motherPhoneNumber: `0180000${String(1000 + n).slice(-4)}`,
          primaryBillingContact: "father",
          familyAnnualIncome: String(400_000 + n * 20_000),
          status,
          admittedLevel: level._id,
          createdAt: new Date(now).toISOString(),
        });
        studentIds.push(studentId);

        const leftOn = now - (5 + slot) * DAY_MS;
        await ctx.db.insert("enrollments", {
          studentId,
          academicYear: year._id,
          standardLevelId: level._id,
          campus: campus._id,
          section: plan.section,
          rollNumber: String(slot + 1),
          enrollmentType: "new_admission",
          enrollmentDate: year.startDate,
          ...(leaver ? { exitDate: leftOn, exitReason: leaver } : {}),
        });
        n += 1;
      }
    }

    // Two sibling pairs across classes (same family name, same father).
    for (const [a, b] of [
      [0, 10],
      [3, 25],
    ]) {
      const [sa, sb] = [studentIds[a], studentIds[b]];
      const docA = await ctx.db.get(sa);
      const docB = await ctx.db.get(sb);
      if (!docA || !docB) continue;
      const surname = docA.studentFullName?.split(" ").slice(1).join(" ") ?? "";
      const given = docB.studentFullName?.split(" ")[0] ?? "";
      await ctx.db.patch(sb, {
        studentFullName: `${given} ${surname}`,
        fatherName: docA.fatherName,
        fatherPhoneNumber: docA.fatherPhoneNumber,
        motherName: docA.motherName,
        siblingIds: [sa],
      });
      await ctx.db.patch(sa, { siblingIds: [sb] });
    }

    // Accounts. The student account is linked to a Grade 5 student.
    const admin = await ctx.db.insert("users", {
      name: "Nusrat Jahan",
      email: ADMIN_EMAIL,
      role: "admin",
      isActive: true,
    });
    const teacher = await ctx.db.insert("users", {
      name: "Mahfuz Alam",
      email: TEACHER_EMAIL,
      role: "teacher",
      isActive: true,
    });
    const studentUser = await ctx.db.insert("users", {
      name: "Student Account",
      email: STUDENT_EMAIL,
      role: "student",
      isActive: true,
      studentId: studentIds[11],
    });
    const formerTeacher = await ctx.db.insert("users", {
      name: "Former Teacher",
      email: DEACTIVATED_EMAIL,
      role: "teacher",
      isActive: false,
    });
    for (const [userId, email] of [
      [admin, ADMIN_EMAIL],
      [teacher, TEACHER_EMAIL],
      [studentUser, STUDENT_EMAIL],
      [formerTeacher, DEACTIVATED_EMAIL],
    ] as const) {
      await ctx.db.insert("authAccounts", {
        userId,
        provider: "password",
        providerAccountId: email,
        secret: hashedPassword,
      });
    }
    return { status: "seeded" as const, students: studentIds.length };
  },
});

// ─── Stage 2: fees, receipts ─────────────────────────────────────────────────

export const seedFees = internalMutation({
  args: {},
  handler: async (ctx) => {
    assertLocalHarnessDeployment();
    const year = await currentYear(ctx);
    const adminDoc = await userByEmail(ctx, ADMIN_EMAIL);
    const admin: Actor = adminDoc;

    const structures = new Map<
      string,
      Record<
        "admission" | "tuition" | "library" | "computer",
        Id<"feeStructure">
      >
    >();
    for (const plan of CLASS_PLANS) {
      const level = await levelByCode(ctx, plan.code);
      const tuition = TUITION_BY_CODE[plan.code];
      const base = {
        standardLevel: level._id,
        isActive: true,
      };
      structures.set(plan.code, {
        admission: await ctx.db.insert("feeStructure", {
          ...base,
          name: "Admission fee",
          baseAmount: tuition * 2,
          frequency: "one-time",
          feeType: "admission",
        }),
        tuition: await ctx.db.insert("feeStructure", {
          ...base,
          name: "Monthly tuition",
          baseAmount: tuition,
          frequency: "monthly",
          feeType: "tuition",
        }),
        library: await ctx.db.insert("feeStructure", {
          ...base,
          name: "Library fee",
          baseAmount: 800,
          frequency: "yearly",
          feeType: "library",
        }),
        computer: await ctx.db.insert("feeStructure", {
          ...base,
          // Switched off, so the fee-structure list shows an inactive row.
          isActive: plan.code !== "03",
          name: "Computer lab",
          baseAmount: 1200,
          frequency: "yearly",
          feeType: "computer",
        }),
      });
    }

    const siblingRule = (await ctx.db.query("discountRules").collect()).find(
      (r) => r.name === "Sibling Discount",
    );

    const roster = await openRoster(ctx, year._id);
    const now = Date.now();
    const modes: PaymentMode[] = [
      "Cash",
      "Bank Transfer",
      "Online",
      "Cheque",
      "UPI",
    ];
    const receiptIds: Id<"receipts">[] = [];
    let p = 0;
    for (const { student, plan } of roster) {
      const s = structures.get(plan.code);
      if (!s) continue;
      const startYear = new Date(year.startDate).getUTCFullYear();
      const admissionFee = await assignFee(ctx, admin, {
        studentId: student._id,
        feeStructureId: s.admission,
        academicYear: year._id,
        dueDate: year.startDate,
      });
      const libraryFee = await assignFee(ctx, admin, {
        studentId: student._id,
        feeStructureId: s.library,
        academicYear: year._id,
        dueDate: year.startDate + 30 * DAY_MS,
      });
      const tuitionFees: Id<"studentFees">[] = [];
      for (const month of [10, 11, 12]) {
        tuitionFees.push(
          await assignFee(ctx, admin, {
            studentId: student._id,
            feeStructureId: s.tuition,
            academicYear: year._id,
            billingPeriod: `${startYear}-${month}`,
            dueDate: Date.UTC(startYear, month - 1, 10),
          }),
        );
      }
      if (siblingRule && (student.siblingIds?.length ?? 0) > 0) {
        for (const feeId of tuitionFees) {
          await applyDiscount(ctx, admin, {
            feeId,
            discountRuleId: siblingRule._id,
          });
        }
      }

      const mode = pick(modes, p);
      const paidOn = (daysAgo: number) => now - daysAgo * DAY_MS;
      if (p % 3 === 0) {
        // Paid in full, across two receipts.
        receiptIds.push(
          (
            await collect(ctx, admin, {
              studentId: student._id,
              feeIds: [admissionFee, libraryFee],
              paymentMode: mode,
              paymentDate: paidOn(40 - (p % 20)),
            })
          ).receiptId,
        );
        receiptIds.push(
          (
            await collect(ctx, admin, {
              studentId: student._id,
              feeIds: tuitionFees,
              paymentMode: pick(modes, p + 2),
              paymentDate: paidOn(3 + (p % 9)),
              remarks: p % 6 === 0 ? "Paid by father at the office" : undefined,
            })
          ).receiptId,
        );
      } else if (p % 3 === 1) {
        // Partly paid: admission and two months settled, December and library open.
        receiptIds.push(
          (
            await collect(ctx, admin, {
              studentId: student._id,
              feeIds: [admissionFee, tuitionFees[0], tuitionFees[1]],
              paymentMode: mode,
              paymentDate: paidOn(20 - (p % 10)),
            })
          ).receiptId,
        );
      }
      // p % 3 === 2: nothing paid.
      p += 1;
    }

    // One plain void and one void-and-reissue, so both receipt states exist.
    await voidReceipt(ctx, admin, {
      receiptId: receiptIds[1],
      reason: "Cheque bounced",
    });
    await voidAndReissue(ctx, admin, {
      receiptId: receiptIds[2],
      reason: "Paid by bank transfer, not cash",
      paymentMode: "Bank Transfer",
    });
    await voidReceipt(ctx, admin, {
      receiptId: receiptIds[5],
      reason: "Entered against the wrong student",
    });
    return { receipts: receiptIds.length };
  },
});

// ─── Stage 3: attendance, calendar ───────────────────────────────────────────

export const seedAttendance = internalMutation({
  args: {},
  handler: async (ctx) => {
    assertLocalHarnessDeployment();
    const year = await currentYear(ctx);
    const campus = await campusOne(ctx);
    const teacher = await userByEmail(ctx, TEACHER_EMAIL);
    const admin = await userByEmail(ctx, ADMIN_EMAIL);
    const roster = await openRoster(ctx, year._id);
    const today = dhakaDate();

    const schoolDays: string[] = [];
    for (let back = 7; back >= 0; back--) {
      const day = shiftDate(today, -back);
      if (!isWeekend(day)) schoolDays.push(day);
    }

    let marked = 0;
    for (const [dayIndex, date] of schoolDays.entries()) {
      for (const [row, { student, enrollment, plan }] of roster.entries()) {
        // The newest class's register for today is left open, so the day view
        // shows a class still to mark.
        if (date === today && plan.code === "08") continue;
        const h = (row * 5 + dayIndex * 3 + (row % 4)) % 13;
        const status = h === 0 ? "absent" : h <= 2 ? "late" : "present";
        await ctx.db.insert("attendance", {
          studentId: student._id,
          date,
          status,
          standardLevelId: enrollment.standardLevelId,
          campus: campus._id,
          academicYear: year._id,
          note:
            status === "absent" && dayIndex % 2 === 0
              ? "Fever, parent called the office"
              : undefined,
          markedBy: teacher._id,
          markedAt: new Date(`${date}T05:30:00Z`).getTime(),
        });
        marked += 1;
      }
    }

    for (const [offset, reason] of [
      [-21, "Eid holiday"],
      [10, "Winter break"],
    ] as const) {
      let date = shiftDate(today, offset);
      while (isWeekend(date)) date = shiftDate(date, 1);
      await ctx.db.insert("closures", {
        date,
        campuses: [campus._id],
        reason,
        createdBy: admin._id,
        createdAt: Date.now(),
      });
    }
    return { marked, days: schoolDays.length };
  },
});

// ─── Stage 4: assessments and marks, one class at a time ─────────────────────

const QUESTION_MARKS = [10, 10, 15, 15];
const QUESTION_SWAY = [4, -4, 2, -2];
const CA_SWAY = [2, -1, 1];

export const seedGrades = internalMutation({
  args: { levelCode: v.string() },
  handler: async (ctx, { levelCode }) => {
    assertLocalHarnessDeployment();
    const plan = CLASS_PLANS.find((c) => c.code === levelCode);
    if (!plan) throw new Error(`No class plan for level ${levelCode}`);
    const year = await currentYear(ctx);
    const level = await levelByCode(ctx, levelCode);
    const subjects = await ctx.db.query("subjects").collect();
    const roster = (await openRoster(ctx, year._id)).filter(
      (r) => r.plan === plan,
    );

    let answers = 0;
    for (const spec of plan.subjects) {
      const subject = subjects.find((s) => s.name === spec.name);
      if (!subject) throw new Error(`Subject ${spec.name} is missing.`);
      for (const ca of [1, 2, 3] as const) {
        const assessmentId = await ctx.db.insert("assessments", {
          name: `${spec.name} CA-${ca}`,
          assessmentNumber: ca,
          semester: 1,
          subjectId: subject._id,
          standardLevelId: level._id,
          academicYearId: year._id,
          totalMarks: QUESTION_MARKS.reduce((a, b) => a + b, 0),
          passingMarks: 20,
          assessmentDate: Date.now() - (60 - ca * 15) * DAY_MS,
          isActive: true,
          createdAt: Date.now(),
        });
        const questionIds: Id<"assessmentQuestions">[] = [];
        for (const [q, allocated] of QUESTION_MARKS.entries()) {
          questionIds.push(
            await ctx.db.insert("assessmentQuestions", {
              assessmentId,
              questionNumber: q + 1,
              questionText: `Question ${q + 1}`,
              marksAllocated: allocated,
              displayOrder: q + 1,
              isActive: true,
              createdAt: Date.now(),
            }),
          );
        }
        if (ca > spec.casMarked) continue;
        for (const [i, { student, enrollment }] of roster.entries()) {
          const pct = plan.targets[i] + spec.offset + CA_SWAY[ca - 1];
          for (const [q, allocated] of QUESTION_MARKS.entries()) {
            const qPct = Math.min(100, Math.max(0, pct + QUESTION_SWAY[q]));
            await ctx.db.insert("studentAssessmentAnswers", {
              studentId: student._id,
              enrollmentId: enrollment._id,
              assessmentId,
              questionId: questionIds[q],
              marksObtained: Math.round((allocated * qPct) / 100),
              enteredAt: Date.now(),
            });
            answers += 1;
          }
        }
      }
    }

    for (const { student, enrollment } of roster) {
      for (const spec of plan.subjects) {
        const subject = subjects.find((s) => s.name === spec.name);
        if (!subject) continue;
        await recomputeGrade(ctx, {
          studentId: student._id,
          enrollmentId: enrollment._id,
          subjectId: subject._id,
          semester: 1,
        });
      }
    }
    return { answers };
  },
});

// ─── Stage 5: invites and audit log ──────────────────────────────────────────

export const seedAdminData = internalMutation({
  args: {},
  handler: async (ctx) => {
    assertLocalHarnessDeployment();
    const admin = await userByEmail(ctx, ADMIN_EMAIL);
    const teacher = await userByEmail(ctx, TEACHER_EMAIL);
    const now = Date.now();

    const invites: Omit<Doc<"invites">, "_id" | "_creationTime">[] = [
      {
        token: "harness-pending-teacher",
        email: "new.teacher@harness.test",
        role: "teacher",
        name: "Rokeya Sultana",
        status: "pending",
        expiresAt: now + 5 * DAY_MS,
        invitedBy: admin._id,
      },
      {
        token: "harness-expired-teacher",
        email: "late.teacher@harness.test",
        role: "teacher",
        name: "Jamal Uddin",
        status: "pending",
        expiresAt: now - 2 * DAY_MS,
        invitedBy: admin._id,
      },
      {
        token: "harness-accepted-teacher",
        email: TEACHER_EMAIL,
        role: "teacher",
        name: teacher.name,
        status: "accepted",
        expiresAt: now + 2 * DAY_MS,
        invitedBy: admin._id,
        acceptedAt: now - 20 * DAY_MS,
      },
      {
        token: "harness-revoked-admin",
        email: "revoked.admin@harness.test",
        role: "admin",
        name: "Revoked Invitee",
        status: "revoked",
        expiresAt: now + 3 * DAY_MS,
        invitedBy: admin._id,
      },
    ];
    for (const invite of invites) await ctx.db.insert("invites", invite);

    const rows: {
      by: Doc<"users">;
      action: Doc<"auditLogs">["action"];
      entityType: string;
      description: string;
      daysAgo: number;
    }[] = [
      {
        by: admin,
        action: "create",
        entityType: "students",
        description: "Admitted DEMO-03-04",
        daysAgo: 12,
      },
      {
        by: admin,
        action: "update",
        entityType: "students",
        description: "Updated guardian phone for DEMO-05-02",
        daysAgo: 10,
      },
      {
        by: admin,
        action: "status_change",
        entityType: "students",
        description: "Suspended DEMO-03-09: three days, discipline",
        daysAgo: 9,
      },
      {
        by: admin,
        action: "role_change",
        entityType: "users",
        description: "Gave Mahfuz Alam the teacher role",
        daysAgo: 8,
      },
      {
        by: teacher,
        action: "update",
        entityType: "attendance",
        description: "Corrected Grade 5 register for last Monday",
        daysAgo: 6,
      },
      {
        by: admin,
        action: "upload",
        entityType: "reportCards",
        description: "Uploaded semester 1 report card for DEMO-08-02",
        daysAgo: 5,
      },
      {
        by: admin,
        action: "promote",
        entityType: "students",
        description: "Promoted 8 students from Grade 4 to Grade 5",
        daysAgo: 4,
      },
      {
        by: admin,
        action: "delete",
        entityType: "assessments",
        description: "Deleted an empty draft assessment",
        daysAgo: 3,
      },
      {
        by: teacher,
        action: "update",
        entityType: "studentAssessmentAnswers",
        description: "Saved Science CA-2 marks for Grade 3",
        daysAgo: 2,
      },
    ];
    for (const row of rows) {
      await ctx.db.insert("auditLogs", {
        userId: row.by._id,
        userEmail: row.by.email,
        userName: row.by.name,
        action: row.action,
        entityType: row.entityType,
        entityId: "harness",
        description: row.description,
        timestamp: now - row.daysAgo * DAY_MS - 3_600_000,
      });
    }
    await logAudit(ctx, {
      user: admin,
      action: "update",
      entityType: "feeStructure",
      entityId: "harness",
      description: "Switched off the Grade 3 computer lab fee",
    });
    return { invites: invites.length, audit: rows.length + 1 };
  },
});

/**
 * The records the screenshot views open, by a fixed choice from the seed:
 * the Grade 5 student the student account is linked to (partly paid), the
 * unpaid student after them, and one receipt in each state.
 */
export const harnessIds = internalQuery({
  args: {},
  handler: async (ctx) => {
    assertLocalHarnessDeployment();
    const byNumber = async (studentNumber: string) => {
      const student = await ctx.db
        .query("students")
        .withIndex("by_student_number", (q) =>
          q.eq("studentNumber", studentNumber),
        )
        .first();
      if (!student) throw new Error(`${studentNumber} is not seeded`);
      return student._id;
    };
    const level = (await ctx.db.query("standardLevels").collect()).find(
      (l) => l.code === "05",
    );
    const receipts = await ctx.db.query("receipts").collect();
    const assessment = (await ctx.db.query("assessments").collect()).find(
      (a) => a.standardLevelId === level?._id && a.name === "Mathematics CA-1",
    );
    const year = level
      ? (
          await ctx.db
            .query("enrollments")
            .withIndex("by_standard_level", (q) =>
              q.eq("standardLevelId", level._id),
            )
            .first()
        )?.academicYear
      : undefined;
    return {
      yearName: year ? (await ctx.db.get(year))?.name : undefined,
      student: await byNumber(`${STUDENT_PREFIX}05-02`),
      unpaidStudent: await byNumber(`${STUDENT_PREFIX}05-03`),
      level: level?._id,
      receipt: receipts.find(
        (r) => r.status === "issued" && r.lineItems.length > 1,
      )?._id,
      voidedReceipt: receipts.find((r) => r.status === "voided")?._id,
      assessment: assessment?._id,
    };
  },
});

/** Read by the harness after seeding, to print what it created. */
export const harnessCounts = internalQuery({
  args: {},
  handler: async (ctx) => {
    assertLocalHarnessDeployment();
    const count = async (
      table:
        | "students"
        | "receipts"
        | "attendance"
        | "computedGrades"
        | "auditLogs"
        | "invites",
    ) => (await ctx.db.query(table).collect()).length;
    return {
      students: await count("students"),
      receipts: await count("receipts"),
      attendance: await count("attendance"),
      computedGrades: await count("computedGrades"),
      auditLogs: await count("auditLogs"),
      invites: await count("invites"),
    };
  },
});
