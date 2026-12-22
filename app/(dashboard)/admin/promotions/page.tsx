"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "convex/react";
import { AlertTriangle, ArrowUpCircle, Plus, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeader } from "@/components/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useCapabilities } from "@/hooks/use-capabilities";
import { serverErrorMessage } from "@/lib/placementErrors";

// ── Page ──────────────────────────────────────────────────────────────────────

export default function PromotionsPage() {
  return (
    <RoleGate capability="promoteStudents">
      <PromotionsPageContent />
    </RoleGate>
  );
}

// ── Content ───────────────────────────────────────────────────────────────────

type PromotionAction = "promote" | "hold_back" | "graduate";

function isNonNull<T>(value: T | null | undefined): value is T {
  return value != null;
}

// ── Create Academic Year Schema ──────────────────────────────────────────────

const createAcademicYearSchema = z
  .object({
    name: z.string().min(1, "Name is required"),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
  })
  .refine((data) => data.startDate < data.endDate, {
    message: "Start date must be before end date",
    path: ["endDate"],
  });

type CreateAcademicYearValues = z.infer<typeof createAcademicYearSchema>;

function suggestNextYear(sourceYearName: string) {
  const match = sourceYearName.match(/^(\d{4})-(\d{4})$/);
  if (!match) return { name: "", startDate: "", endDate: "" };
  const startYear = Number(match[2]);
  const endYear = startYear + 1;
  return {
    name: `${startYear}-${endYear}`,
    startDate: `${startYear}-06-01`,
    endDate: `${endYear}-05-31`,
  };
}

function PromotionsPageContent() {
  const [selectedSourceYearId, setSelectedSourceYearId] = useState("");
  const [selectedTargetYearId, setSelectedTargetYearId] = useState("");
  const [selectedLevelId, setSelectedLevelId] = useState("");
  const [selectedCampusId, setSelectedCampusId] = useState("");
  const [actions, setActions] = useState<Record<string, PromotionAction>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [autoAssignFees, setAutoAssignFees] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createYearOpen, setCreateYearOpen] = useState(false);

  // ── Queries ─────────────────────────────────────────────────────────────
  const levels = useQuery(api.standardLevels.list);
  const years = useQuery(api.academicYears.list);
  const campuses = useQuery(api.campus.list);
  // A Class is per campus (ADR-0007): candidates are one campus's class.
  const candidates = useQuery(
    api.promotions.getPromotionCandidates,
    selectedSourceYearId && selectedLevelId && selectedCampusId
      ? {
          campus: selectedCampusId as Id<"campuses">,
          standardLevelId: selectedLevelId as Id<"standardLevels">,
          academicYearId: selectedSourceYearId as Id<"academicYears">,
        }
      : "skip",
  );

  // ── Mutations ───────────────────────────────────────────────────────────
  const bulkPromote = useMutation(api.promotions.bulkPromote);
  const createYear = useMutation(api.academicYears.create);
  // Creating a year is school setup; a teacher granted Promotions picks from
  // the years that exist.
  const canCreateYear = useCapabilities().can("manageSchoolSetup");

  // ── Create Year Form ──────────────────────────────────────────────────
  const createYearForm = useForm<CreateAcademicYearValues>({
    resolver: zodResolver(createAcademicYearSchema),
    defaultValues: { name: "", startDate: "", endDate: "" },
  });

  // ── Initialize actions when candidates load ─────────────────────────────
  useEffect(() => {
    if (!candidates) return;
    const initial: Record<string, PromotionAction> = {};
    for (const c of candidates.filter(isNonNull)) {
      initial[c.enrollmentId] = c.isGraduationCandidate
        ? "graduate"
        : "promote";
    }
    setActions(initial);
  }, [candidates]);

  // ── Summary ─────────────────────────────────────────────────────────────
  const summary = useMemo(() => {
    const result = { promote: 0, holdBack: 0, graduate: 0 };
    for (const action of Object.values(actions)) {
      if (action === "promote") result.promote++;
      else if (action === "hold_back") result.holdBack++;
      else if (action === "graduate") result.graduate++;
    }
    return result;
  }, [actions]);

  const actionableCount = Object.keys(actions).length;

  // ── Submit handler ──────────────────────────────────────────────────────
  async function handleConfirmPromotion() {
    if (!selectedTargetYearId) {
      toast.error("Please select a target academic year");
      return;
    }
    setIsSubmitting(true);
    try {
      const promotionItems = (candidates ?? []).filter(isNonNull).map((c) => ({
        studentId: c.studentId,
        enrollmentId: c.enrollmentId,
        action:
          actions[c.enrollmentId] ??
          (c.isGraduationCandidate
            ? ("graduate" as const)
            : ("promote" as const)),
      }));

      const result = await bulkPromote({
        sourceAcademicYearId: selectedSourceYearId as Id<"academicYears">,
        targetAcademicYearId: selectedTargetYearId as Id<"academicYears">,
        standardLevelId: selectedLevelId as Id<"standardLevels">,
        promotions: promotionItems,
        autoAssignFees,
      });

      toast.success(
        `${result.promoted} promoted, ${result.heldBack} held back, ${result.graduated} graduated. ${result.feesAssigned} fee records created.${result.skipped ? ` ${result.skipped} skipped (already enrolled in the target year).` : ""}`,
      );
      setSelectedLevelId("");
      setActions({});
      setConfirmOpen(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Promotion failed";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Create Year Submit ─────────────────────────────────────────────────
  async function handleCreateYear(values: CreateAcademicYearValues) {
    try {
      const newId = await createYear({
        name: values.name,
        startDate: new Date(values.startDate).getTime(),
        endDate: new Date(values.endDate).getTime(),
      });
      toast.success(`Academic year ${values.name} created`);
      setSelectedTargetYearId(newId);
      setCreateYearOpen(false);
    } catch (err: unknown) {
      toast.error(serverErrorMessage(err, "Failed to create academic year"));
    }
  }

  // ── Helpers ─────────────────────────────────────────────────────────────
  const filtersSelected =
    selectedSourceYearId && selectedLevelId && selectedCampusId;

  function getLevelName(id: string): string {
    return levels?.find((l) => l._id === id)?.name ?? "";
  }

  function getYearName(id: string): string {
    return years?.find((y) => y._id === id)?.name ?? "";
  }

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <PageHeader
        icon={ArrowUpCircle}
        title="Student Promotion"
        description="Promote students to the next grade level"
      />

      {/* Filter Bar */}
      <Card className="gap-0 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          {/* Source Academic Year */}
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="source-year">Source Academic Year</Label>
            <Select
              value={selectedSourceYearId}
              onValueChange={(v) => {
                setSelectedSourceYearId(v);
                // Clear target if it matches the new source
                if (selectedTargetYearId === v) setSelectedTargetYearId("");
              }}
            >
              <SelectTrigger
                id="source-year"
                aria-label="Select source academic year"
              >
                <SelectValue placeholder="Select source year" />
              </SelectTrigger>
              <SelectContent>
                {years?.map((y) => (
                  <SelectItem key={y._id} value={y._id}>
                    {y.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Target Academic Year */}
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="target-year">Target Academic Year</Label>
            <Select
              value={selectedTargetYearId}
              onValueChange={setSelectedTargetYearId}
              disabled={!selectedSourceYearId || (years?.length ?? 0) <= 1}
            >
              <SelectTrigger
                id="target-year"
                aria-label="Select target academic year"
              >
                <SelectValue placeholder="Select target year" />
              </SelectTrigger>
              <SelectContent>
                {years
                  ?.filter((y) => y._id !== selectedSourceYearId)
                  .map((y) => (
                    <SelectItem key={y._id} value={y._id}>
                      {y.name}
                    </SelectItem>
                  ))}
                {canCreateYear && (
                  <>
                    <SelectSeparator />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start rounded-sm px-2 font-normal text-school-green hover:text-school-green"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setCreateYearOpen(true);
                      }}
                      aria-label="Create new academic year"
                    >
                      <Plus className="h-4 w-4" />
                      New Academic Year
                    </Button>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Grade Level */}
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="grade-level">Grade Level</Label>
            <Select value={selectedLevelId} onValueChange={setSelectedLevelId}>
              <SelectTrigger id="grade-level" aria-label="Select grade level">
                <SelectValue placeholder="Select grade level" />
              </SelectTrigger>
              <SelectContent>
                {levels?.map((l) => (
                  <SelectItem key={l._id} value={l._id}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Campus */}
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="promotion-campus">Campus</Label>
            <Select
              value={selectedCampusId}
              onValueChange={setSelectedCampusId}
            >
              <SelectTrigger id="promotion-campus" aria-label="Select campus">
                <SelectValue placeholder="Select campus" />
              </SelectTrigger>
              <SelectContent>
                {campuses?.map((c) => (
                  <SelectItem key={c._id} value={c._id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* No target year warning */}
      {years &&
        years.filter((y) => y._id !== selectedSourceYearId).length === 0 &&
        selectedSourceYearId && (
          <div className="flex items-center gap-2 rounded-lg border border-tone-caution bg-tone-caution/30 p-3 text-sm text-tone-caution-foreground">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span>No target year available.</span>
            {canCreateYear && (
              <Button
                variant="link"
                className="text-school-green p-0 h-auto"
                onClick={() => setCreateYearOpen(true)}
                aria-label="Create new academic year"
              >
                Create a new academic year
              </Button>
            )}
          </div>
        )}

      {/* Content Area */}
      {!filtersSelected ? (
        <Card className="items-center justify-center gap-0 px-4 py-20 text-center">
          <ArrowUpCircle className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground font-medium">
            Select a source year, grade level and campus to view students
          </p>
        </Card>
      ) : candidates === undefined ? (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Current Level</TableHead>
                  <TableHead>Next Level</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 5 }, (_, i) => `sk-${i}`).map((key) => (
                  <TableRow key={key}>
                    <TableCell>
                      <Skeleton className="h-4 w-6" />
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Skeleton className="h-4 w-36" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-8 w-28" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      ) : candidates.filter(isNonNull).length === 0 ? (
        <Card className="items-center justify-center gap-0 px-4 py-20 text-center">
          <Users className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground font-medium">
            No active students in {getLevelName(selectedLevelId)} for{" "}
            {getYearName(selectedSourceYearId)}
          </p>
        </Card>
      ) : (
        <>
          {/* Data Table */}
          <Card className="gap-0 overflow-hidden py-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Current Level</TableHead>
                    <TableHead>Next Level</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {candidates.filter(isNonNull).map((candidate, index) => (
                    <TableRow key={candidate.enrollmentId}>
                      <TableCell className="text-sm text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm text-foreground">
                            {candidate.studentName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {candidate.studentNumber}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {candidate.currentLevelName}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {candidate.isGraduationCandidate ? (
                          <span className="text-muted-foreground">
                            N/A (Graduation)
                          </span>
                        ) : (
                          candidate.nextLevelName
                        )}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={actions[candidate.enrollmentId] ?? "promote"}
                          onValueChange={(v) =>
                            setActions((prev) => ({
                              ...prev,
                              [candidate.enrollmentId]: v as PromotionAction,
                            }))
                          }
                        >
                          <SelectTrigger
                            className="w-32 h-8 text-xs"
                            aria-label={`Action for ${candidate.studentName}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {candidate.isGraduationCandidate ? (
                              <>
                                <SelectItem value="graduate">
                                  Graduate
                                </SelectItem>
                                <SelectItem value="hold_back">
                                  Hold Back
                                </SelectItem>
                              </>
                            ) : (
                              <>
                                <SelectItem value="promote">Promote</SelectItem>
                                <SelectItem value="hold_back">
                                  Hold Back
                                </SelectItem>
                              </>
                            )}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>

          {/* Summary Bar */}
          <Card className="gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">{summary.promote} promote</Badge>
              <Badge variant="caution">{summary.holdBack} hold back</Badge>
              <Badge variant="highlight">{summary.graduate} graduate</Badge>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="auto-fees"
                  checked={autoAssignFees}
                  onCheckedChange={(checked) =>
                    setAutoAssignFees(checked === true)
                  }
                  aria-label="Auto-assign fees for new academic year"
                />
                <Label
                  htmlFor="auto-fees"
                  className="cursor-pointer font-normal"
                >
                  Auto-assign fees for new academic year
                </Label>
              </div>

              <Button
                disabled={isSubmitting || actionableCount === 0}
                onClick={() => {
                  if (!selectedTargetYearId) {
                    toast.error("Please select a target academic year");
                    return;
                  }
                  setConfirmOpen(true);
                }}
                aria-label="Confirm promotion"
              >
                Confirm Promotion
              </Button>
            </div>
          </Card>
        </>
      )}

      {/* Confirm Dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-tone-caution-foreground" />
              Confirm Student Promotion
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  You are about to process {actionableCount} students:{" "}
                  {summary.promote} promotions, {summary.holdBack} held back,{" "}
                  {summary.graduate} graduated.
                </p>
                {autoAssignFees && (
                  <p className="text-sm text-muted-foreground">
                    Fee structures will be automatically assigned for the target
                    academic year.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmPromotion}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Processing..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create Academic Year Dialog */}
      <Dialog
        open={createYearOpen}
        onOpenChange={(open) => {
          setCreateYearOpen(open);
          if (open) {
            const sourceYearName =
              years?.find((y) => y._id === selectedSourceYearId)?.name ?? "";
            const suggestion = suggestNextYear(sourceYearName);
            createYearForm.reset(suggestion);
          }
        }}
      >
        <DialogContent className="max-w-sm sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Academic Year</DialogTitle>
          </DialogHeader>
          <Form {...createYearForm}>
            <form
              onSubmit={createYearForm.handleSubmit(handleCreateYear)}
              className="space-y-4"
            >
              <FormField
                control={createYearForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. 2026-2027" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={createYearForm.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={createYearForm.control}
                  name="endDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>End Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateYearOpen(false)}
                  aria-label="Cancel creating academic year"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createYearForm.formState.isSubmitting}
                  aria-label="Create academic year"
                >
                  {createYearForm.formState.isSubmitting
                    ? "Creating..."
                    : "Create"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
