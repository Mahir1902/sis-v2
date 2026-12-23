/**
 * Tones: the named meaning colours behind status, grade and attendance pills.
 * Each is a pair of theme tokens in app/globals.css (`--tone-<name>` and
 * `--tone-<name>-foreground`) and a Badge variant of the same name.
 *
 * The maps below are exhaustive records, so a new status or mark does not
 * compile until it is given a tone.
 */
import type { Doc } from "@/convex/_generated/dataModel";
import type { FeeStatus } from "@/lib/feeCollectionUtils";
import type { feeTypes } from "@/lib/validations/feesSchema";

export const TONES = [
  "success",
  "info",
  "highlight",
  "caution",
  "warning",
  "danger",
  "neutral",
] as const;

export type Tone = (typeof TONES)[number];

export type StudentStatus =
  | "active"
  | "graduated"
  | "transferred"
  | "withdrawn"
  | "suspended"
  | "expelled";

export const STUDENT_STATUS_TONE: Record<StudentStatus, Tone> = {
  active: "success",
  graduated: "highlight",
  transferred: "caution",
  withdrawn: "neutral",
  suspended: "warning",
  expelled: "danger",
};

export const FEE_STATUS_TONE: Record<FeeStatus, Tone> = {
  paid: "success",
  unpaid: "danger",
};

export type ReceiptStatus = Doc<"receipts">["status"];

export const RECEIPT_STATUS_TONE: Record<ReceiptStatus, Tone> = {
  issued: "success",
  voided: "neutral",
};

/** A fee collection session in the transaction log. */
export type SessionStatus = Doc<"feeCollectionSessions">["status"];

export const SESSION_STATUS_TONE: Record<SessionStatus, Tone> = {
  completed: "success",
  voided: "danger",
};

export type PaymentMode = Doc<"feeCollectionSessions">["paymentMode"];

export const PAYMENT_MODE_TONE: Record<PaymentMode, Tone> = {
  Cash: "success",
  "Bank Transfer": "info",
  Cheque: "caution",
  UPI: "highlight",
  Online: "neutral",
};

export type FeeType = (typeof feeTypes)[number];

export const FEE_TYPE_TONE: Record<FeeType, Tone> = {
  admission: "success",
  tuition: "info",
  registration: "caution",
  library: "highlight",
  sports: "warning",
  computer: "neutral",
};

export type AttendanceStatus = "present" | "late" | "absent";

export const ATTENDANCE_STATUS_TONE: Record<AttendanceStatus, Tone> = {
  present: "success",
  late: "caution",
  absent: "danger",
};

/**
 * A tone's soft fill for banners and flagged boxes, which sit behind more
 * text than a pill: a third of the tone's strength on light, and the tone's
 * own fill on dark, where the tone tokens are already muted. The text on it
 * is the tone's `text-tone-<name>-foreground`.
 */
export const SOFT_TONE_FILL: Record<Tone, string> = {
  success: "bg-tone-success/30 dark:bg-tone-success",
  info: "bg-tone-info/30 dark:bg-tone-info",
  highlight: "bg-tone-highlight/30 dark:bg-tone-highlight",
  caution: "bg-tone-caution/30 dark:bg-tone-caution",
  warning: "bg-tone-warning/30 dark:bg-tone-warning",
  danger: "bg-tone-danger/30 dark:bg-tone-danger",
  neutral: "bg-tone-neutral/30 dark:bg-tone-neutral",
};
