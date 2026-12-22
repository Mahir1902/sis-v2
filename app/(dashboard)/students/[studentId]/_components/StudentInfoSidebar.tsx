"use client";

import { useQuery } from "convex/react";
import { format } from "date-fns";
import { Plus, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useCapabilities } from "@/hooks/use-capabilities";
import { useSiblingLinks } from "@/hooks/use-sibling-links";
import { cn } from "@/lib/utils";

interface StudentInfoSidebarProps {
  studentId: Id<"students">;
}

/**
 * Formats a date that may never have been recorded. Since the `students`
 * widening for the Excel import (#93), `dateOfBirth`, `admissionDate` and
 * `classStartDate` are all optional — `new Date(undefined)` would render
 * "Invalid Date", so return an em-dash instead of inventing a date.
 */
function formatDate(value: number | string | undefined | null): string {
  if (value === undefined || value === null || value === "") return "—";
  return format(new Date(value), "dd MMM yyyy");
}

/**
 * Two-letter avatar initials for a name that may be absent. Returns an
 * em-dash rather than crashing on `undefined.split(" ")`.
 */
function getInitials(name: string | undefined | null): string {
  if (!name) return "—";
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** Muted "we have no value for this" label, used where a name would go. */
function NotRecorded() {
  return (
    <span className="italic font-normal text-muted-foreground">
      Not recorded
    </span>
  );
}

/**
 * Phone row that degrades to a plain em-dash when no number is on record —
 * a `tel:undefined` link is worse than no link at all.
 */
function PhoneRow({ phone }: { phone: string | undefined }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-muted-foreground shrink-0">Phone</span>
      {phone ? (
        <a
          href={`tel:${phone}`}
          className="font-medium text-school-green hover:underline text-right truncate"
        >
          {phone}
        </a>
      ) : (
        <span className="font-medium text-right">—</span>
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-right truncate">{value || "—"}</span>
    </div>
  );
}

/** A Card around one accordion section: the surface without the padding. */
const accordionCard = "gap-0 overflow-hidden py-0";

export function StudentInfoSidebar({ studentId }: StudentInfoSidebarProps) {
  const { can, canOnStudent } = useCapabilities();
  // Ask only for what this role may have (Access Policy); the identity
  // numbers and family income arrive on `student` only for a role that may
  // see them, so those rows are simply absent for everyone else.
  const seesFees = canOnStudent("viewStudentFees", studentId);
  const seesSensitive = canOnStudent("viewStudentSensitive", studentId);

  const mayView = canOnStudent("viewStudent", studentId);
  const student = useQuery(
    api.students.getStudentById,
    mayView ? { studentId } : "skip",
  );
  const currentEnrollment = useQuery(
    api.enrollments.getCurrentEnrollment,
    mayView ? { studentId } : "skip",
  );
  const siblings = useQuery(
    api.students.getSiblingsByStudent,
    can("listStudents") ? { studentId } : "skip",
  );
  const fees = useQuery(
    api.studentFees.getByStudent,
    seesFees ? { studentId } : "skip",
  );
  const allGrades = useQuery(
    api.computedGrades.getComputedGradesByStudent,
    canOnStudent("viewStudentGrades", studentId) ? { studentId } : "skip",
  );

  // Link / unlink controls are for whoever may edit students (#89); the
  // roster to pick from is only fetched while the search is open.
  const canLinkSiblings = can("manageStudents");
  const [linkOpen, setLinkOpen] = useState(false);
  const siblingLinks = useSiblingLinks(studentId, siblings, linkOpen);

  if (student === undefined) {
    return (
      <div className="flex flex-col gap-3 p-3.5">
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
        </div>
        <Skeleton className="h-28 rounded-lg" />
        <Skeleton className="h-28 rounded-lg" />
        <Skeleton className="h-28 rounded-lg" />
        <Skeleton className="h-28 rounded-lg" />
      </div>
    );
  }

  if (!student) return null;

  // Compute metrics
  const totalBalance = fees?.reduce((s, f) => s + f.balance, 0) ?? 0;
  const unpaidCount = fees?.filter((f) => f.status !== "paid").length ?? 0;

  // Compute average grade from most recent grades
  let avgGrade: number | null = null;
  if (allGrades && allGrades.length > 0) {
    const percentages = allGrades
      .map((g) => g.weightedAverage)
      .filter((p): p is number => p !== null && p !== undefined);
    if (percentages.length > 0) {
      avgGrade = percentages.reduce((a, b) => a + b, 0) / percentages.length;
    }
  }

  // Count documents
  const docCount = [
    student.birthCertificateNumber,
    student.passportNumber,
    student.passportValidTill,
  ].filter(Boolean).length;

  const siblingCount = siblings?.length ?? 0;

  return (
    <div className="flex flex-col gap-3 p-3.5 text-xs overflow-y-auto">
      {/* ── Metrics ── */}
      <div className={cn("grid gap-2", seesFees && "grid-cols-2")}>
        <Card className="gap-0 p-3">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
            Avg Grade
          </div>
          <div className="text-xl font-bold mt-0.5">
            {avgGrade !== null ? `${avgGrade.toFixed(1)}%` : "—"}
          </div>
        </Card>
        {seesFees && (
          <Card className="gap-0 p-3">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
              Fees Due
            </div>
            <div
              className={cn(
                "text-xl font-bold mt-0.5",
                totalBalance > 0 ? "text-destructive" : "text-foreground",
              )}
            >
              {totalBalance > 0
                ? `৳${(totalBalance / 1000).toFixed(0)}K`
                : "৳0"}
            </div>
            {unpaidCount > 0 && (
              <div className="text-[10px] text-destructive mt-0.5">
                {unpaidCount} unpaid
              </div>
            )}
          </Card>
        )}
      </div>

      {/* ── Accordion Sections ── */}
      <Accordion
        type="multiple"
        defaultValue={["personal", "enrollment", "family", "addresses"]}
        className="flex flex-col gap-2"
      >
        {/* Personal Info */}
        <Card className={accordionCard}>
          <AccordionItem value="personal" className="border-b-0">
            <AccordionTrigger className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground hover:no-underline [&[data-state=open]>svg]:rotate-180">
              Personal Info
            </AccordionTrigger>
            <AccordionContent className="px-3.5 pb-3 pt-0">
              <div className="flex flex-col gap-1.5">
                <InfoRow label="Gender" value={student.gender} />
                <InfoRow
                  label="Date of Birth"
                  value={formatDate(student.dateOfBirth)}
                />
                <InfoRow label="Birthplace" value={student.placeOfBirth} />
                <InfoRow label="Citizenship" value={student.citizenship} />
                <InfoRow label="Religion" value={student.religion} />
                <InfoRow label="Blood Group" value={student.bloodGroup} />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Card>

        {/* Enrollment */}
        <Card className={accordionCard}>
          <AccordionItem value="enrollment" className="border-b-0">
            <AccordionTrigger className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground hover:no-underline [&[data-state=open]>svg]:rotate-180">
              Enrollment
            </AccordionTrigger>
            <AccordionContent className="px-3.5 pb-3 pt-0">
              <div className="flex flex-col gap-1.5">
                <InfoRow label="Level" value={student.standardLevelDoc?.name} />
                <InfoRow
                  label="Section / Roll"
                  value={
                    currentEnrollment
                      ? [
                          currentEnrollment.section,
                          currentEnrollment.rollNumber
                            ? `#${currentEnrollment.rollNumber}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" / ") || "—"
                      : "—"
                  }
                />
                <InfoRow label="Campus" value={student.campusDoc?.name} />
                <InfoRow
                  label="Type"
                  value={currentEnrollment?.enrollmentType}
                />
                <InfoRow
                  label="Admitted"
                  value={formatDate(student.admissionDate)}
                />
                <InfoRow
                  label="Class Start"
                  value={formatDate(student.classStartDate)}
                />
                <InfoRow label="Consultant" value={student.consultantName} />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Card>

        {/* Family & Contacts */}
        <Card className={accordionCard}>
          <AccordionItem value="family" className="border-b-0">
            <AccordionTrigger className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground hover:no-underline [&[data-state=open]>svg]:rotate-180">
              Family &amp; Contacts
            </AccordionTrigger>
            <AccordionContent className="px-3.5 pb-3 pt-0">
              <div className="flex flex-col gap-2.5">
                {/* Father */}
                <div className="bg-muted rounded-md p-2.5">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-7 h-7 rounded-md bg-border flex items-center justify-center text-[10px] font-semibold shrink-0">
                      {getInitials(student.fatherName)}
                    </div>
                    <div>
                      <div className="font-semibold text-xs">
                        {student.fatherName ?? <NotRecorded />}
                      </div>
                      <div className="text-school-green text-[10px]">
                        Father
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 pl-9">
                    <InfoRow
                      label="Occupation"
                      value={student.fatherOccupation}
                    />
                    <PhoneRow phone={student.fatherPhoneNumber} />
                    {seesSensitive && (
                      <InfoRow label="NID" value={student.fatherNidNumber} />
                    )}
                  </div>
                </div>

                {/* Mother */}
                <div className="bg-muted rounded-md p-2.5">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-7 h-7 rounded-md bg-tone-highlight/50 dark:bg-tone-highlight flex items-center justify-center text-[10px] font-semibold shrink-0">
                      {getInitials(student.motherName)}
                    </div>
                    <div>
                      <div className="font-semibold text-xs">
                        {student.motherName ?? <NotRecorded />}
                      </div>
                      <div className="text-school-green text-[10px]">
                        Mother
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 pl-9">
                    <InfoRow
                      label="Occupation"
                      value={student.motherOccupation}
                    />
                    <PhoneRow phone={student.motherPhoneNumber} />
                    {seesSensitive && (
                      <InfoRow label="NID" value={student.motherNidNumber} />
                    )}
                  </div>
                </div>

                {/* Guardian */}
                <div className="bg-muted rounded-md p-2.5">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-7 h-7 rounded-md bg-tone-info/50 dark:bg-tone-info flex items-center justify-center text-[10px] font-semibold shrink-0">
                      {getInitials(student.guardianName)}
                    </div>
                    <div>
                      <div className="font-semibold text-xs">
                        {student.guardianName ?? <NotRecorded />}
                      </div>
                      <div className="text-school-green text-[10px]">
                        {student.guardianRelation
                          ? `Guardian · ${student.guardianRelation}`
                          : "Guardian"}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 pl-9">
                    <PhoneRow phone={student.guardianPhoneNumber} />
                    {seesSensitive && (
                      <InfoRow label="NID" value={student.guardianNidNumber} />
                    )}
                  </div>
                </div>

                {/* Income */}
                {seesSensitive && (
                  <div className="flex justify-between gap-2 border-t pt-2">
                    <span className="text-muted-foreground">Annual Income</span>
                    <span className="font-medium">
                      {student.familyAnnualIncome || "—"}
                    </span>
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Card>

        {/* Addresses */}
        <Card className={accordionCard}>
          <AccordionItem value="addresses" className="border-b-0">
            <AccordionTrigger className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground hover:no-underline [&[data-state=open]>svg]:rotate-180">
              Addresses
            </AccordionTrigger>
            <AccordionContent className="px-3.5 pb-3 pt-0">
              <div className="flex flex-col gap-2">
                <div>
                  <div className="text-muted-foreground text-[10px] mb-0.5">
                    Present
                  </div>
                  <div className="font-medium">
                    {student.presentAddress ?? "—"}
                  </div>
                </div>
                {student.permanentAddress && (
                  <div className="border-t pt-2">
                    <div className="text-muted-foreground text-[10px] mb-0.5">
                      Permanent
                    </div>
                    <div className="font-medium">
                      {student.permanentAddress}
                    </div>
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Card>

        {/* Documents (collapsed by default) */}
        <Card className={accordionCard}>
          <AccordionItem value="documents" className="border-b-0">
            <AccordionTrigger className="px-3.5 py-2.5 hover:no-underline [&[data-state=open]>svg]:rotate-180">
              <div className="flex items-center justify-between w-full pr-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Documents
                </span>
                <span className="text-[9px] text-muted-foreground">
                  {docCount} doc{docCount !== 1 ? "s" : ""}
                </span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-3.5 pb-3 pt-0">
              <div className="flex flex-col gap-1.5">
                {seesSensitive && (
                  <>
                    <InfoRow
                      label="Birth Cert"
                      value={student.birthCertificateNumber}
                    />
                    <InfoRow label="Passport" value={student.passportNumber} />
                  </>
                )}
                <InfoRow
                  label="Passport Expiry"
                  value={formatDate(student.passportValidTill)}
                />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Card>

        {/* Health (collapsed by default) */}
        <Card className={accordionCard}>
          <AccordionItem value="health" className="border-b-0">
            <AccordionTrigger className="px-3.5 py-2.5 hover:no-underline [&[data-state=open]>svg]:rotate-180">
              <div className="flex items-center justify-between w-full pr-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Health
                </span>
                {/* `healthIssue` is optional since #93. "No issues" is a
                  positive medical claim — never assert it from an absent
                  record; say the record is silent instead. */}
                <span
                  className={cn(
                    "text-[9px] font-medium",
                    student.healthIssue === undefined
                      ? "text-muted-foreground"
                      : student.healthIssue.hasHealthIssues
                        ? "text-destructive"
                        : "text-tone-success-foreground",
                  )}
                >
                  {student.healthIssue === undefined
                    ? "Not recorded"
                    : student.healthIssue.hasHealthIssues
                      ? "Has issues"
                      : "No issues"}
                </span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-3.5 pb-3 pt-0">
              <div className="flex flex-col gap-1.5">
                <InfoRow
                  label="Has Issues"
                  value={
                    student.healthIssue === undefined
                      ? undefined
                      : student.healthIssue.hasHealthIssues
                        ? "Yes"
                        : "No"
                  }
                />
                {student.healthIssue?.issueDescription && (
                  <div>
                    <span className="text-muted-foreground text-xs">
                      Description
                    </span>
                    <p className="font-medium text-sm mt-0.5 break-words">
                      {student.healthIssue.issueDescription}
                    </p>
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Card>

        {/* Previous School (collapsed, conditional) */}
        {student.previousSchoolName && (
          <Card className={accordionCard}>
            <AccordionItem value="previousSchool" className="border-b-0">
              <AccordionTrigger className="px-3.5 py-2.5 hover:no-underline [&[data-state=open]>svg]:rotate-180">
                <div className="flex items-center justify-between w-full pr-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Previous School
                  </span>
                  <span className="text-[9px] text-muted-foreground truncate max-w-[120px]">
                    {student.previousSchoolName}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-3.5 pb-3 pt-0">
                <div className="flex flex-col gap-1.5">
                  <InfoRow label="School" value={student.previousSchoolName} />
                  <InfoRow
                    label="Address"
                    value={student.previousSchoolAddress}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>
          </Card>
        )}

        {/* Siblings (collapsed) — hidden when empty, except for someone who
            can link one and needs somewhere to do it from. */}
        {siblings && (siblings.length > 0 || canLinkSiblings) && (
          <Card className={accordionCard}>
            <AccordionItem value="siblings" className="border-b-0">
              <AccordionTrigger className="px-3.5 py-2.5 hover:no-underline [&[data-state=open]>svg]:rotate-180">
                <div className="flex items-center justify-between w-full pr-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Siblings
                  </span>
                  <span className="text-[9px] text-muted-foreground">
                    {siblingCount} linked
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-3.5 pb-3 pt-0">
                <div className="flex flex-col gap-2">
                  {siblings.length === 0 && (
                    <p className="text-muted-foreground">
                      No siblings linked yet.
                    </p>
                  )}
                  {siblings.map(
                    (s) =>
                      s && (
                        <div key={s._id} className="flex items-center gap-1">
                          <Link
                            href={`/students/${s._id}`}
                            className="flex flex-1 min-w-0 items-center gap-2 p-2 bg-muted rounded-md hover:bg-primary/10 hover:border-school-green transition-colors border border-transparent"
                          >
                            <div className="w-6 h-6 rounded-full bg-border flex items-center justify-center text-[9px] font-semibold shrink-0">
                              {getInitials(s.studentFullName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-xs truncate">
                                {s.studentFullName ?? s.studentNumber}
                              </div>
                              {/* Level and campus are each optional (#93) — join
                                only what is actually on record. */}
                              <div className="text-[9px] text-muted-foreground">
                                {[s.standardLevelName, s.campusName]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                              </div>
                            </div>
                          </Link>
                          {canLinkSiblings && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                              aria-label={`Unlink ${s.studentFullName ?? s.studentNumber}`}
                              disabled={siblingLinks.isPending}
                              onClick={() => siblingLinks.unlink(s)}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      ),
                  )}
                  {canLinkSiblings && (
                    <Popover open={linkOpen} onOpenChange={setLinkOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 w-full text-xs"
                          disabled={siblingLinks.isPending}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Link sibling
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-72 p-0" align="start">
                        <Command>
                          <CommandInput placeholder="Name or student number…" />
                          <CommandList>
                            <CommandEmpty>
                              {siblingLinks.candidates
                                ? "No students found."
                                : "Loading students…"}
                            </CommandEmpty>
                            <CommandGroup>
                              {siblingLinks.candidates?.map((c) => (
                                <CommandItem
                                  key={c._id}
                                  value={`${c.studentFullName ?? ""} ${c.studentNumber}`}
                                  onSelect={() => {
                                    setLinkOpen(false);
                                    siblingLinks.link(c);
                                  }}
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-medium truncate">
                                      {c.studentFullName ?? c.studentNumber}
                                    </div>
                                    <div className="text-[10px] text-muted-foreground">
                                      {c.studentNumber} ·{" "}
                                      {c.standardLevelName ?? "—"}
                                    </div>
                                  </div>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Card>
        )}
      </Accordion>

      {/* Footer: Created date */}
      <div className="text-[9px] text-muted-foreground text-center pt-1">
        Created {formatDate(student.createdAt)}
      </div>
    </div>
  );
}
