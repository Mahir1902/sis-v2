/**
 * Tones: the named meaning colours behind status, grade and attendance pills.
 * Each is a pair of theme tokens in app/globals.css (`--tone-<name>` and
 * `--tone-<name>-foreground`) and a Badge variant of the same name.
 *
 * The maps below are exhaustive records, so a new status or mark does not
 * compile until it is given a tone.
 */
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
