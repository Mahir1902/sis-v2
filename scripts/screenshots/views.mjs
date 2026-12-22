/**
 * The named list of views the screenshot harness photographs.
 *
 * Each view is `{ name, role, open }`. `open(ctx)` navigates and leaves the
 * page ready to shoot; `ctx` carries `page`, `ids` (resolved from the seeded
 * data) and small helpers. Names are the file names, so keep them stable:
 * before/after pairs across pull requests match on them.
 *
 * A view that needs a dialog or tab opened does it inside `open`, and the
 * harness waits for the network to settle and animations to finish before the
 * shot.
 */

import {
  firstImportFile,
  secondImportFile,
  wrongTypeFile,
} from "./import-files.mjs";

const VIEWPORTS = [
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
];

/** Click a button by its visible name and wait for the dialog/sheet it opens. */
async function openDialog(page, buttonName, { exact = false } = {}) {
  await page.getByRole("button", { name: buttonName, exact }).first().click();
  await page.locator('[role="dialog"], [role="alertdialog"]').first().waitFor();
}

async function openTab(page, tabName) {
  await page.getByRole("tab", { name: tabName }).click();
}

/** Pick an option in a Select, by the trigger's label and the option's name. */
async function choose(page, selectLabel, optionName) {
  await page.getByRole("combobox", { name: selectLabel }).first().click();
  await page.getByRole("option", { name: optionName }).first().click();
}

/** The seeded class every class-scoped view opens: Grade 5 at Campus 01. */
async function chooseClass(page) {
  await choose(page, "Select class", /Grade 5/);
  await choose(page, "Select campus", "Campus 01");
}

/** Fill a text field of the open form by its label. */
async function fill(page, label, value) {
  await page.getByLabel(label, { exact: true }).fill(value);
}

/** A Select inside a form, found by its field label instead of an aria-label. */
async function chooseField(page, label, optionName) {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole("option", { name: optionName }).first().click();
}

/** Step 1 of the admission form, filled so Next is accepted. */
async function fillAdmissionStepOne(page, ids) {
  await fill(page, "Student Number *", "HS-05-99");
  await fill(page, "Full Name *", "Nusrat Rahman");
  await chooseField(page, "Gender *", "Female");
  await fill(page, "Date of Birth *", "2015-03-14");
  await fill(page, "Place of Birth *", "Dhaka, Bangladesh");
  await fill(page, "Citizenship *", "Bangladeshi");
  await fill(page, "Religion *", "Islam");
  await chooseField(page, "Blood Group *", "O+");
  await fill(page, "Birth Certificate No. *", "20150314000199");
  await chooseField(page, "Standard Level *", "Grade 5");
  await chooseField(page, "Academic Year *", ids.yearName);
  await chooseField(page, "Campus *", "Campus 01");
  await fill(page, "Present Address *", "House 12, Road 5, Dhanmondi, Dhaka");
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

/** Step 2 of the admission form: every field is required text. */
async function fillAdmissionStepTwo(page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Father", { exact: false }).first().waitFor();
  for (const input of await dialog.locator("input:not([type=file])").all()) {
    await input.fill("01700001234");
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

/** Open the status menu of the first listed student with this status. */
async function openStatusMenu(page, status) {
  await page
    .getByRole("button", { name: `Change status, currently ${status}` })
    .first()
    .click();
  await page.getByRole("menu").waitFor();
}

/** Give the import page a file through its dropzone input. */
async function uploadImportFile(page, file) {
  await page.getByLabel("Choose the student data file").setInputFiles(file);
}

/** Upload the first made-up file and wait for its preview. */
async function openImportPreview({ goto, ids, page }) {
  await goto("/admin/import-students");
  await uploadImportFile(page, await firstImportFile(ids.yearName));
  await page.getByRole("button", { name: /^Import \d+ rows?$/ }).waitFor();
}

/** The promotions page with the seeded Grade 5 class listed. */
async function openPromotionCandidates({ goto, ids, page }) {
  await goto("/admin/promotions");
  await choose(page, "Select source academic year", ids.yearName);
  await choose(page, "Select grade level", "Grade 5");
  await choose(page, "Select campus", "Campus 01");
  await page.getByRole("button", { name: "Confirm promotion" }).waitFor();
}

const admin = (name, open) => ({ name, role: "admin", open });
const teacher = (name, open) => ({ name, role: "teacher", open });
const student = (name, open) => ({ name, role: "student", open });
/** An account an administrator has switched off. */
const deactivated = (name, open) => ({ name, role: "deactivated", open });
/** No session: the public pages a person sees before signing in. */
const signedOut = (name, open) => ({ name, role: "signedOut", open });

const DAY_MS = 86_400_000;
/** The school's calendar day (Dhaka, UTC+6) shifted by whole days. */
function schoolDay(daysFromToday) {
  return new Date(Date.now() + 6 * 3_600_000 + daysFromToday * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** The seed leaves Grade 8's register for today unmarked. */
async function chooseUnmarkedClass(page) {
  await choose(page, "Select class", /Grade 8/);
  await choose(page, "Select campus", "Campus 01");
}

export const views = [
  // ── Admin: overview and students ──────────────────────────────────────────
  admin("dashboard", ({ goto }) => goto("/dashboard")),
  // The one view shot with the sidebar as it loads; see `goto` in shoot.mjs.
  admin("shell-sidebar-as-loaded", async ({ page }) => {
    await page.goto("/dashboard");
  }),
  admin("students-list", ({ goto }) => goto("/students")),
  admin("students-list-no-results", async ({ goto, page }) => {
    await goto("/students");
    await page.getByPlaceholder("Search students…").fill("zzzz");
    await page.getByText("No results found").waitFor();
  }),
  admin("students-add-dialog", async ({ goto, page }) => {
    await goto("/students");
    await openDialog(page, /add student/i);
  }),
  admin("students-add-step-family", async ({ goto, ids, page }) => {
    await goto("/students");
    await openDialog(page, /add student/i);
    await fillAdmissionStepOne(page, ids);
    await page.getByRole("button", { name: "Back", exact: true }).waitFor();
  }),
  admin("students-add-step-fees", async ({ goto, ids, page }) => {
    await goto("/students");
    await openDialog(page, /add student/i);
    await fillAdmissionStepOne(page, ids);
    await fillAdmissionStepTwo(page);
    await page.getByRole("button", { name: "Complete Admission" }).waitFor();
  }),
  // Both dialogs are opened from the student page: its status pill carries
  // the same menu as the list's.
  admin("student-status-confirm-dialog", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await openStatusMenu(page, "active");
    await page.getByRole("menuitem", { name: "suspended" }).click();
    await page.getByRole("alertdialog").waitFor();
  }),
  admin("student-readmit-dialog", async ({ goto, page }) => {
    await goto("/students");
    await page
      .getByRole("row")
      .filter({ hasText: "Withdrawn" })
      .first()
      .getByRole("cell")
      .first()
      .click();
    await page.waitForURL(/\/students\/.+/);
    await openStatusMenu(page, "withdrawn");
    await page.getByRole("menuitem", { name: /re-admit/i }).click();
    await page.getByRole("dialog").waitFor();
  }),
  admin("student-tab-fees", ({ goto, ids }) =>
    goto(`/students/${ids.student}`),
  ),
  admin("student-tab-grades", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await openTab(page, /^grades/i);
  }),
  admin("student-tab-attendance", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await openTab(page, /attendance/i);
  }),
  admin("student-tab-academic-history", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await openTab(page, /academic history/i);
  }),
  admin("student-tab-report-cards", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await openTab(page, /report cards/i);
  }),
  admin("student-assign-fee-dialog", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await openTab(page, /fees/i);
    await openDialog(page, /assign new fee/i);
  }),
  admin("student-collect-fees-dialog", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.unpaidStudent}`);
    await openTab(page, /fees/i);
    await page.getByRole("checkbox").nth(1).check();
    await openDialog(page, /collect selected fees/i);
  }),
  admin("student-edit-dialog", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await openDialog(page, "Edit student");
  }),
  admin("student-status-menu", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await page
      .getByRole("button", { name: /change status/i })
      .first()
      .click();
    await page.getByRole("menu").waitFor();
  }),

  // ── Admin: fees and receipts ──────────────────────────────────────────────
  admin("student-fees", ({ goto }) => goto("/student-fees")),
  admin("fee-structures", ({ goto }) => goto("/fees")),
  admin("fee-structures-level", ({ goto, ids }) => goto(`/fees/${ids.level}`)),
  admin("fee-structures-create-dialog", async ({ goto, ids, page }) => {
    await goto(`/fees/${ids.level}`);
    await openDialog(page, "Add a new fee type");
  }),
  admin("receipts-list", ({ goto }) => goto("/receipts")),
  admin("receipt-detail", ({ goto, ids }) => goto(`/receipts/${ids.receipt}`)),
  admin("receipt-voided", ({ goto, ids }) =>
    goto(`/receipts/${ids.voidedReceipt}`),
  ),
  admin("receipt-void-dialog", async ({ goto, ids, page }) => {
    await goto(`/receipts/${ids.receipt}`);
    await openDialog(page, "Void this receipt");
  }),
  admin("receipt-reissue-dialog", async ({ goto, ids, page }) => {
    await goto(`/receipts/${ids.receipt}`);
    await openDialog(page, "Void and re-issue this receipt");
  }),
  admin("receipt-edit-dialog", async ({ goto, ids, page }) => {
    await goto(`/receipts/${ids.receipt}`);
    await openDialog(page, "Edit", { exact: true });
  }),
  admin("transactions", ({ goto }) => goto("/admin/transactions")),

  // ── Admin: grades and assessments ─────────────────────────────────────────
  admin("assessments", async ({ goto, page }) => {
    await goto("/admin/assessments");
    await page.getByRole("button", { name: "Select Grade 5" }).click();
  }),
  admin("assessment-create-dialog", async ({ goto, page }) => {
    await goto("/admin/assessments");
    await page.getByRole("button", { name: "Select Grade 5" }).click();
    await openDialog(page, "Create Assessment");
  }),
  admin("assessment-mark-entry", async ({ goto, ids, page }) => {
    await goto(`/admin/assessments/${ids.assessment}`);
    await choose(page, "Select campus", "Campus 01");
  }),
  admin("assessment-questions-dialog", async ({ goto, ids, page }) => {
    await goto(`/admin/assessments/${ids.assessment}`);
    await openDialog(page, "Manage questions for this assessment");
  }),
  admin("class-analytics", async ({ goto, ids, page }) => {
    await goto("/admin/class-analytics");
    await choose(page, "Select campus", "Campus 01");
    await choose(page, "Select standard level", "Grade 5");
    await choose(page, "Select academic year", ids.yearName);
  }),
  admin("subjects", ({ goto }) => goto("/admin/subjects")),
  admin("subjects-create-dialog", async ({ goto, page }) => {
    await goto("/admin/subjects");
    await openDialog(page, "Add Subject");
  }),

  // ── Admin: administration ─────────────────────────────────────────────────
  admin("import-students", ({ goto }) => goto("/admin/import-students")),
  admin("import-students-wrong-file", async ({ goto, page }) => {
    await goto("/admin/import-students");
    await uploadImportFile(page, wrongTypeFile);
    await page.getByRole("button", { name: "Try another file" }).waitFor();
  }),
  admin("import-students-preview", openImportPreview),
  admin("import-students-preview-rejected-row", async (ctx) => {
    await openImportPreview(ctx);
    await ctx.page.getByText("Imran Kabir").first().click();
    await ctx.page.getByText("This row will not be written").waitFor();
  }),
  admin("promotions-empty", ({ goto }) => goto("/admin/promotions")),
  admin("promotions", openPromotionCandidates),
  admin("promotions-confirm-dialog", async (ctx) => {
    await openPromotionCandidates(ctx);
    const { page } = ctx;
    await page
      .getByRole("combobox", { name: "Select target academic year" })
      .click();
    await page.getByRole("option").first().click();
    await page.getByRole("button", { name: "Confirm promotion" }).click();
    await page.getByRole("alertdialog").waitFor();
  }),
  admin("promotions-create-year-dialog", async ({ goto, ids, page }) => {
    await goto("/admin/promotions");
    await choose(page, "Select source academic year", ids.yearName);
    await page
      .getByRole("combobox", { name: "Select target academic year" })
      .click();
    // The entry acts on mouse-down so the open list cannot swallow the click.
    await page
      .getByRole("button", { name: "Create new academic year" })
      .dispatchEvent("mousedown");
    await page.getByRole("dialog").waitFor();
  }),
  admin("audit-log", ({ goto }) => goto("/admin/audit-log")),
  admin("calendar", ({ goto }) => goto("/admin/calendar")),
  admin("settings-users", ({ goto }) => goto("/admin/settings")),
  admin("settings-pending-invites", async ({ goto, page }) => {
    await goto("/admin/settings");
    await openTab(page, /pending invites/i);
  }),
  admin("settings-invite-dialog", async ({ goto, page }) => {
    await goto("/admin/settings");
    await openDialog(page, "Invite user");
  }),
  admin("settings-invite-account-exists", async ({ goto, page }) => {
    await goto("/admin/settings");
    await openDialog(page, "Invite user");
    await page.getByLabel("Invitee full name").fill("Mahfuz Alam");
    await page.getByLabel("Invitee email").fill("teacher@harness.test");
    await page.getByRole("button", { name: "Create invite" }).click();
    await page.getByText(/An account already exists/).waitFor();
  }),
  admin("settings-manage-access-sheet", async ({ goto, page }) => {
    await goto("/admin/settings");
    await openDialog(page, "Manage access for Mahfuz Alam");
  }),
  admin("settings-manage-access-student", async ({ goto, page }) => {
    await goto("/admin/settings");
    await openDialog(page, "Manage access for Student Account");
  }),
  admin("settings-deactivate-dialog", async ({ goto, page }) => {
    await goto("/admin/settings");
    await openDialog(page, "Deactivate Mahfuz Alam");
  }),

  // ── Admin: attendance ─────────────────────────────────────────────────────
  admin("attendance-register", async ({ goto, page }) => {
    await goto("/attendance");
    await chooseClass(page);
  }),
  admin("attendance-register-unmarked", async ({ goto, page }) => {
    await goto("/attendance");
    await chooseUnmarkedClass(page);
  }),
  admin("attendance-register-exceptions", async ({ goto, page }) => {
    await goto("/attendance");
    await chooseUnmarkedClass(page);
    await page
      .getByRole("radio", { name: /^Mark .+ late$/ })
      .nth(0)
      .click();
    await page
      .getByRole("radio", { name: /^Mark .+ absent$/ })
      .nth(1)
      .click();
    await page.getByRole("list", { name: "Marked exceptions" }).waitFor();
  }),
  admin("attendance-today", ({ goto }) => goto("/attendance/today")),
  admin("attendance-report", async ({ goto, page }) => {
    await goto("/attendance/report");
    await chooseClass(page);
  }),

  // ── Teacher ───────────────────────────────────────────────────────────────
  teacher("teacher-students-list", ({ goto }) => goto("/students")),
  teacher("teacher-student", ({ goto, ids }) =>
    goto(`/students/${ids.student}`),
  ),
  teacher("teacher-attendance-register", async ({ goto, page }) => {
    await goto("/attendance");
    await chooseClass(page);
  }),
  // A teacher may correct the last 14 days only; an older day opens locked.
  teacher("teacher-attendance-register-locked", async ({ goto, page }) => {
    await goto("/attendance");
    await chooseClass(page);
    await page.getByLabel("Attendance date").fill(schoolDay(-30));
    await page.getByText(/outside the\s+correction window/).waitFor();
  }),
  teacher("teacher-attendance-today", ({ goto }) => goto("/attendance/today")),
  teacher("teacher-access-denied", async ({ goto, page }) => {
    await goto("/admin/settings");
    await page.getByRole("heading", { name: "Access Denied" }).waitFor();
  }),
  // A remembered class that no longer exists makes the register's query
  // throw, which its section's ErrorBoundary catches.
  teacher("teacher-attendance-section-error", async ({ goto, page }) => {
    await goto("/dashboard");
    await page.evaluate(() =>
      localStorage.setItem(
        "attendance.lastClass",
        JSON.stringify({ campus: "gone", standardLevelId: "gone" }),
      ),
    );
    try {
      await goto("/attendance");
      await page
        .getByText("An unexpected error occurred in this section.")
        .waitFor();
    } finally {
      // The teacher's session is shared with the views after this one.
      await page.evaluate(() =>
        localStorage.removeItem("attendance.lastClass"),
      );
    }
  }),

  // ── Student account ───────────────────────────────────────────────────────
  student("student-own-fees", ({ goto, ids }) =>
    goto(`/students/${ids.student}`),
  ),
  student("student-own-grades", async ({ goto, ids, page }) => {
    await goto(`/students/${ids.student}`);
    await openTab(page, /^grades/i);
  }),
  // ── Deactivated account ───────────────────────────────────────────────────
  deactivated("deactivated-account", ({ goto }) => goto("/dashboard")),

  // ── Signed out ────────────────────────────────────────────────────────────
  signedOut("login", ({ goto }) => goto("/login")),
  signedOut("invite-valid", async ({ goto, page }) => {
    await goto("/invite/harness-pending-teacher");
    await page.getByRole("button", { name: "Create account" }).waitFor();
  }),
  ...[
    ["invite-expired", "harness-expired-teacher", "This invite has expired"],
    ["invite-used", "harness-accepted-teacher", "already been used"],
    ["invite-revoked", "harness-revoked-admin", "no longer active"],
    ["invite-invalid", "harness-no-such-invite", "isn't valid"],
  ].map(([name, token, heading]) =>
    signedOut(name, async ({ goto, page }) => {
      await goto(`/invite/${token}`);
      await page.getByRole("heading", { name: new RegExp(heading) }).waitFor();
    }),
  ),

  // ── Views that write ──────────────────────────────────────────────────────
  // Kept last so the students and invite they add appear in no earlier view.
  // Each runs once per width against the same backend: the phone pass creates
  // the records and the desktop pass meets them again.
  admin("import-students-committed", async (ctx) => {
    await openImportPreview(ctx);
    const { page } = ctx;
    await page.getByRole("button", { name: /^Import \d+ rows?$/ }).click();
    await page.getByRole("button", { name: "Import another file" }).waitFor();
  }),
  admin("import-students-preview-updates", async ({ goto, ids, page }) => {
    await goto("/admin/import-students");
    await uploadImportFile(page, await secondImportFile(ids.yearName));
    await page.getByRole("button", { name: /^Import \d+ rows?$/ }).waitFor();
  }),
  admin("settings-invite-created", async ({ goto, page }) => {
    await goto("/admin/settings");
    await openDialog(page, "Invite user");
    const width = page.viewportSize()?.width;
    await page.getByLabel("Invitee full name").fill("Farzana Haque");
    await page
      .getByLabel("Invitee email")
      .fill(`farzana.haque.${width}@harness.test`);
    await page.getByRole("button", { name: "Create invite" }).click();
    await page.getByText("Invite ready").waitFor();
  }),
];

/** Shot under `emulateMedia({ media: "print" })`, at the desktop size only. */
export const printViews = [
  {
    name: "receipt-print",
    role: "admin",
    path: ({ ids }) => `/receipts/${ids.receipt}`,
  },
];

export { VIEWPORTS };
