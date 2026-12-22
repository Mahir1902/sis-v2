"use client";

import { useMutation } from "convex/react";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useCapabilities } from "@/hooks/use-capabilities";
import { placementErrorMessage } from "@/lib/placementErrors";
import { STUDENT_STATUS_TONE, type StudentStatus } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { ReadmitDialog } from "./ReadmitDialog";

type Status = StudentStatus;

const allStatuses: Status[] = [
  "active",
  "graduated",
  "transferred",
  "withdrawn",
  "suspended",
  "expelled",
];

/** Leaving closes the student's enrollment (convex/lib/placement.ts). */
const leaverStatuses: Status[] = [
  "graduated",
  "transferred",
  "withdrawn",
  "expelled",
];

interface StatusBadgeProps {
  studentId: Id<"students">;
  /** Undefined for imported students whose status cell was blank (#93). */
  status: Status | undefined;
  readonly?: boolean;
}

export function StatusBadge({
  studentId,
  status,
  readonly: readonlyProp = false,
}: StatusBadgeProps) {
  // Changing a status is an admin action; everyone else gets a plain badge.
  const readonly = !useCapabilities().can("manageStudents") || readonlyProp;
  const [pendingStatus, setPendingStatus] = useState<Status | null>(null);
  const [readmitOpen, setReadmitOpen] = useState(false);
  const updateStatus = useMutation(api.students.updateStudentStatus);
  const hasLeft = !!status && leaverStatuses.includes(status);

  async function handleConfirm() {
    if (!pendingStatus) return;
    try {
      await updateStatus({ studentId, status: pendingStatus });
      toast.success(`Status updated to ${pendingStatus}`);
    } catch (err) {
      toast.error(placementErrorMessage(err, "Failed to update status"));
    } finally {
      setPendingStatus(null);
    }
  }

  function choose(s: Status) {
    // Anything but active is confirmed first (leaving removes the class).
    if (s !== "active") setPendingStatus(s);
    // A leaver goes back to active only by re-admission into a class.
    else if (hasLeft) setReadmitOpen(true);
    else
      updateStatus({ studentId, status: s })
        .then(() => toast.success(`Status updated to ${s}`))
        .catch((err) =>
          toast.error(placementErrorMessage(err, "Failed to update status")),
        );
  }

  const label = (
    <>
      {status ?? "Unspecified"}
      {!readonly && <ChevronDown />}
    </>
  );
  // A blank imported status has no tone of its own: a quiet grey pill.
  const badgeProps = {
    variant: status ? STUDENT_STATUS_TONE[status] : "secondary",
    className: cn("px-2.5 capitalize", !status && "text-muted-foreground"),
  } as const;

  if (readonly) return <Badge {...badgeProps}>{label}</Badge>;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Badge asChild {...badgeProps}>
            <button
              type="button"
              aria-label={`Change status, currently ${status ?? "unspecified"}`}
            >
              {label}
            </button>
          </Badge>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {allStatuses.map((s) => (
            <DropdownMenuItem
              key={s}
              // A leaver cannot be suspended — they have no class to keep.
              disabled={s === status || (hasLeft && s === "suspended")}
              onClick={() => choose(s)}
              className="capitalize"
            >
              {hasLeft && s === "active" ? "Re-admit…" : s}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={!!pendingStatus}
        onOpenChange={() => setPendingStatus(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Mark student as {pendingStatus}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will change the student&apos;s status to{" "}
              <strong>{pendingStatus}</strong>.{" "}
              {hasLeft
                ? "They stay without a class; going back to active needs a re-admission."
                : pendingStatus && leaverStatuses.includes(pendingStatus)
                  ? "They will be removed from their class; bringing them back needs a re-admission."
                  : "They keep their class. This can be reversed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirm}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Mounted only while open: fresh form each time, none per table row. */}
      {readmitOpen && (
        <ReadmitDialog
          open
          onOpenChange={setReadmitOpen}
          studentId={studentId}
        />
      )}
    </>
  );
}
