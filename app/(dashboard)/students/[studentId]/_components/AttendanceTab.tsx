"use client";

import { useQuery } from "convex/react";
import { AlertTriangle, CalendarCheck } from "lucide-react";
import { useState } from "react";
import { AcademicYearSelect } from "@/components/shared/AcademicYearSelect";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatDisplayDate } from "@/lib/attendanceDate";
import {
  appearanceNotes,
  formatLongDate,
  percentLabel,
  rawCountLabel,
} from "@/lib/attendanceView";
import { ATTENDANCE_STATUS_TONE, SOFT_TONE_FILL } from "@/lib/tones";
import { cn } from "@/lib/utils";

type Period = "year" | "1" | "2";

/**
 * The fifth student tab (spec §5.6): the figure, the raw count, and a dated
 * list of every day missed with the office's reason — because parents ask
 * which days.
 */
export function AttendanceTab({ studentId }: { studentId: Id<"students"> }) {
  const years = useQuery(api.academicYears.list);
  const current = useQuery(api.academicYears.getCurrent);
  const enrollment = useQuery(api.enrollments.getCurrentEnrollment, {
    studentId,
  });
  const [picked, setYearId] = useState<Id<"academicYears">>();
  const [period, setPeriod] = useState<Period>("year");

  // The user's pick, else the student's class year, else the server's
  // current year. None of those → the user chooses; nothing is guessed.
  const loading = enrollment === undefined || current === undefined;
  const yearId =
    picked ??
    (loading
      ? undefined
      : (enrollment?.academicYear ??
        (current.status === "current" ? current.year._id : undefined)));

  const summary = useQuery(
    api.attendance.getStudentAttendance,
    yearId
      ? {
          studentId,
          academicYear: yearId,
          semester: period === "year" ? undefined : period === "1" ? 1 : 2,
        }
      : "skip",
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <AcademicYearSelect
          id="att-year"
          years={years}
          value={yearId}
          onChange={setYearId}
          className="w-32"
        />
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger
            id="att-period"
            aria-label="Select period"
            className="w-36"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="year">Whole year</SelectItem>
            <SelectItem value="1">Semester 1</SelectItem>
            <SelectItem value="2">Semester 2</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {!yearId && !loading ? (
        <p className="rounded-md border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
          This student has no class and today is not inside exactly one academic
          year. Choose a year to see attendance.
        </p>
      ) : summary === undefined ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : summary.periodStart === null ? (
        <p
          className={cn(
            "flex items-start gap-2 rounded-md px-3 py-2 text-sm text-tone-caution-foreground",
            SOFT_TONE_FILL.caution,
          )}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          This year has no semester-1 end date, so no semester figure can be
          computed. Choose "Whole year" or ask an admin to set it on the School
          Calendar.
        </p>
      ) : (
        <>
          <div className="flex items-center gap-4 rounded-lg border bg-muted/50 p-4">
            <CalendarCheck className="h-8 w-8 text-school-green" />
            <div>
              <p className="text-3xl font-bold text-foreground">
                {percentLabel(summary)}
              </p>
              <p className="text-sm text-muted-foreground">
                {rawCountLabel(summary)} ·{" "}
                {formatDisplayDate(summary.periodStart)} –{" "}
                {formatDisplayDate(summary.periodEnd ?? "")}
              </p>
              {appearanceNotes(summary).map((n) => (
                <p
                  key={n}
                  className="mt-1 flex items-start gap-1 text-xs text-tone-caution-foreground"
                >
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  {n}
                </p>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Days missed ({summary.missedDays.length})
            </h3>
            {summary.missedDays.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                No absences or late arrivals in this period.
              </p>
            ) : (
              <ul className="mt-2 divide-y rounded-lg border">
                {summary.missedDays.map((d) => (
                  <li
                    key={d.date}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm"
                  >
                    <span className="w-44 text-foreground">
                      {formatLongDate(d.date)}
                    </span>
                    <Badge
                      variant={ATTENDANCE_STATUS_TONE[d.status]}
                      className="text-[11px] capitalize"
                    >
                      {d.status}
                    </Badge>
                    <span className="text-muted-foreground">
                      {d.note ?? "no reason recorded"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
