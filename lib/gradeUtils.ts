import type { Tone } from "./tones";

export type LetterGrade = "A+" | "A" | "B" | "C" | "D" | "F";

export const LETTER_GRADE_TONE: Record<LetterGrade, Tone> = {
  "A+": "success",
  A: "success",
  B: "info",
  C: "caution",
  D: "warning",
  F: "danger",
};

/**
 * The Badge tone for a stored letter grade. Grades arrive as plain strings;
 * anything that is not a known grade reads as a failing one.
 */
export function getLetterGradeTone(grade: string): Tone {
  return grade in LETTER_GRADE_TONE
    ? LETTER_GRADE_TONE[grade as LetterGrade]
    : "danger";
}

/**
 * Format a percentage number to 1 decimal place with % sign.
 */
export function formatPercentage(num: number | null | undefined): string {
  if (num == null) return "N/A";
  return `${num.toFixed(1)}%`;
}

/**
 * Calculate letter grade from percentage (server-side formula replica for previews).
 */
export function calculateLetterGrade(percentage: number): string {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B";
  if (percentage >= 60) return "C";
  if (percentage >= 50) return "D";
  return "F";
}
