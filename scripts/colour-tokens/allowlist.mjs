/**
 * Files the colour-token check (check.mjs) lets keep fixed palette classes.
 */

/** Keeps its fixed colours for good: the receipt prints the same in any theme. */
export const permanent = ["components/receipts/ReceiptDocument.tsx"];

/**
 * Waiting for their move to theme tokens. Delete a file's line in the pull
 * request that moves it; the check fails on a listed file with nothing left
 * to move, and nothing may be added here.
 */
export const notYetMoved = [
  "app/(auth)/invite/[token]/page.tsx",
  "app/(auth)/layout.tsx",
  "app/(dashboard)/admin/assessments/[assessmentId]/_components/EditAssessmentDialog.tsx",
  "app/(dashboard)/admin/assessments/[assessmentId]/_components/MarkEntryGrid.tsx",
  "app/(dashboard)/admin/assessments/[assessmentId]/_components/QuestionManager.tsx",
  "app/(dashboard)/admin/assessments/[assessmentId]/page.tsx",
  "app/(dashboard)/admin/assessments/page.tsx",
  "app/(dashboard)/admin/audit-log/page.tsx",
  "app/(dashboard)/admin/calendar/page.tsx",
  "app/(dashboard)/admin/class-analytics/_components/GradeSpreadChart.tsx",
  "app/(dashboard)/admin/class-analytics/_components/NeedsHelpList.tsx",
  "app/(dashboard)/admin/class-analytics/page.tsx",
  "app/(dashboard)/admin/import-students/page.tsx",
  "app/(dashboard)/admin/promotions/page.tsx",
  "app/(dashboard)/admin/settings/_components/InviteUserDialog.tsx",
  "app/(dashboard)/admin/settings/_components/ManageAccessSheet.tsx",
  "app/(dashboard)/admin/settings/_components/PendingInvitesTable.tsx",
  "app/(dashboard)/admin/settings/_components/StudentPicker.tsx",
  "app/(dashboard)/admin/settings/page.tsx",
  "app/(dashboard)/admin/subjects/page.tsx",
  "app/(dashboard)/admin/transactions/_components/TransactionFilters.tsx",
  "app/(dashboard)/admin/transactions/columns.tsx",
  "app/(dashboard)/admin/transactions/page.tsx",
  "app/(dashboard)/attendance/layout.tsx",
  "app/(dashboard)/attendance/page.tsx",
  "app/(dashboard)/attendance/report/page.tsx",
  "app/(dashboard)/attendance/today/page.tsx",
  "app/(dashboard)/dashboard/page.tsx",
  "app/(dashboard)/error.tsx",
  "app/(dashboard)/fees/[levelId]/page.tsx",
  "app/(dashboard)/fees/page.tsx",
  "app/(dashboard)/receipts/[receiptId]/page.tsx",
  "app/(dashboard)/receipts/_components/ReceiptsFilters.tsx",
  "app/(dashboard)/receipts/columns.tsx",
  "app/(dashboard)/receipts/page.tsx",
  "app/(dashboard)/student-fees/page.tsx",
  "app/(dashboard)/students/[studentId]/_components/AcademicHistoryTab.tsx",
  "app/(dashboard)/students/[studentId]/_components/AssessmentDetailDialog.tsx",
  "app/(dashboard)/students/[studentId]/_components/AssignFeeDialog.tsx",
  "app/(dashboard)/students/[studentId]/_components/AttendanceTab.tsx",
  "app/(dashboard)/students/[studentId]/_components/ClassComparisonCard.tsx",
  "app/(dashboard)/students/[studentId]/_components/CollectFeesDialog.tsx",
  "app/(dashboard)/students/[studentId]/_components/FeeDetailDialog.tsx",
  "app/(dashboard)/students/[studentId]/_components/FeesTab.tsx",
  "app/(dashboard)/students/[studentId]/_components/GradesTab.tsx",
  "app/(dashboard)/students/[studentId]/_components/PerCaClassChart.tsx",
  "app/(dashboard)/students/[studentId]/_components/ReportCardsTab.tsx",
  "app/shell-fixture/page.tsx",
  "components/DataTable.tsx",
  "components/ErrorBoundary.tsx",
  "components/layout/DashboardShell.tsx",
  "components/layout/DashboardWrapper.tsx",
  "components/layout/Sidebar.tsx",
  "components/shared/RoleGate.tsx",
  "lib/transactionLogUtils.ts",
];
