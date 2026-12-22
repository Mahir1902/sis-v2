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
