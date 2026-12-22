"use client";

import { useMutation, useQuery } from "convex/react";
import {
  DollarSign,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Receipt,
  Users,
} from "lucide-react";
import { use, useState } from "react";
import { toast } from "sonner";
import { PageBackLink, PageHeader } from "@/components/PageHeader";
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
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { useFeeLevelSummary } from "@/hooks/use-fee-level-summary";
import { FEE_TYPE_TONE, type FeeType } from "@/lib/tones";
import { CreateFeeDialog } from "../_components/CreateFeeDialog";
import { EditFeeDialog } from "../_components/EditFeeDialog";

// ── Types ─────────────────────────────────────────────────────────────────────

interface FeeWithCount {
  _id: Id<"feeStructure">;
  _creationTime: number;
  name: string;
  feeType: FeeType;
  baseAmount: number;
  frequency: "one-time" | "monthly" | "yearly";
  standardLevel: Id<"standardLevels">;
  isActive: boolean;
  dueDate?: number;
  lateFeeConfig?: {
    enabled: boolean;
    amount?: number;
    amountPerDay?: number;
    maxAmount?: number;
    maxDays?: number;
  };
  studentCount: number;
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function FeeDetailPage({
  params,
}: {
  params: Promise<{ levelId: string }>;
}) {
  const { levelId } = use(params);

  return (
    <RoleGate capability="manageFeeStructures">
      <FeeDetailContent levelId={levelId as Id<"standardLevels">} />
    </RoleGate>
  );
}

// ── Content ───────────────────────────────────────────────────────────────────

function FeeDetailContent({ levelId }: { levelId: Id<"standardLevels"> }) {
  const [editFee, setEditFee] = useState<FeeWithCount | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [deactivateId, setDeactivateId] = useState<Id<"feeStructure"> | null>(
    null,
  );
  const [reactivateId, setReactivateId] = useState<Id<"feeStructure"> | null>(
    null,
  );
  const [isToggling, setIsToggling] = useState(false);

  const fees = useQuery(api.feeStructure.getByLevel, {
    standardLevel: levelId,
  });
  const levels = useQuery(api.standardLevels.list);
  const toggleActive = useMutation(api.feeStructure.toggleActive);

  const { level, summaryStats } = useFeeLevelSummary(fees, levels, levelId);

  // Find the fee being targeted for deactivate/reactivate
  const feeToDeactivate = fees?.find((f) => f._id === deactivateId);
  const feeToReactivate = fees?.find((f) => f._id === reactivateId);

  // ── Toggle handler ────────────────────────────────────────────────────────

  async function handleToggle(feeId: Id<"feeStructure">, isActive: boolean) {
    setIsToggling(true);
    try {
      await toggleActive({ feeId, isActive });
      toast.success(
        isActive ? "Fee structure reactivated" : "Fee structure deactivated",
      );
      setDeactivateId(null);
      setReactivateId(null);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to update fee status";
      toast.error(message);
    } finally {
      setIsToggling(false);
    }
  }

  // ── Loading state ─────────────────────────────────────────────────────────

  if (fees === undefined || levels === undefined) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton elements
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  // ── Not found state ───────────────────────────────────────────────────────

  if (!level) {
    return (
      <div className="space-y-6">
        <PageBackLink href="/fees" label="Fee Structures" />
        <Card className="items-center justify-center gap-0 py-20 text-center">
          <Receipt className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="font-medium text-muted-foreground">
            Standard level not found
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            This standard level may have been removed.
          </p>
        </Card>
      </div>
    );
  }

  // ── Empty state ───────────────────────────────────────────────────────────

  if (fees.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          back={{ href: "/fees", label: "Fee Structures" }}
          title={`${level.name} — Fee Structure`}
          description="Manage fee types assigned to this standard level"
        />

        {/* Empty state */}
        <Card className="items-center justify-center gap-0 py-20 text-center">
          <Receipt className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="font-medium text-muted-foreground">No fee types yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add your first fee type to this standard level
          </p>
          <Button
            className="mt-4"
            onClick={() => setCreateDialogOpen(true)}
            aria-label="Add your first fee type"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Fee Type
          </Button>
        </Card>

        <CreateFeeDialog
          open={createDialogOpen}
          onClose={() => setCreateDialogOpen(false)}
          standardLevelId={levelId}
        />
      </div>
    );
  }

  // ── Main content ──────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/fees", label: "Fee Structures" }}
        title={`${level.name} — Fee Structure`}
        description="Manage fee types assigned to this standard level"
        actions={
          <Button
            onClick={() => setCreateDialogOpen(true)}
            aria-label="Add a new fee type"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Fee Type
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-tone-success flex items-center justify-center">
                <Receipt className="h-5 w-5 text-tone-success-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Fees</p>
                <p className="text-2xl font-bold text-foreground">
                  {summaryStats.activeFees}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-tone-info flex items-center justify-center">
                <DollarSign className="h-5 w-5 text-tone-info-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Total Annual Cost
                </p>
                <p className="text-2xl font-bold text-foreground">
                  ৳{summaryStats.totalAnnualCost.toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-tone-highlight flex items-center justify-center">
                <Users className="h-5 w-5 text-tone-highlight-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Students</p>
                <p className="text-2xl font-bold text-foreground">
                  {summaryStats.students}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fee table */}
      <Card className="gap-0 overflow-x-auto py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead className="text-right">Late Fee</TableHead>
              <TableHead className="text-right">Students</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fees.map((fee) => (
              <TableRow
                key={fee._id}
                className={fee.isActive ? "" : "opacity-50"}
              >
                <TableCell className="font-medium">{fee.name}</TableCell>
                <TableCell>
                  <Badge variant={FEE_TYPE_TONE[fee.feeType]}>
                    <span className="capitalize">{fee.feeType}</span>
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-mono">
                  ৳{fee.baseAmount.toLocaleString()}
                </TableCell>
                <TableCell className="capitalize">{fee.frequency}</TableCell>
                <TableCell className="text-right font-mono">
                  {fee.lateFeeConfig?.enabled && fee.lateFeeConfig?.amount
                    ? `৳${fee.lateFeeConfig.amount.toLocaleString()}`
                    : "—"}
                </TableCell>
                <TableCell className="text-right">{fee.studentCount}</TableCell>
                <TableCell>
                  <Badge variant={fee.isActive ? "success" : "neutral"}>
                    {fee.isActive ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Actions for ${fee.name}`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => setEditFee(fee)}
                        aria-label={`Edit ${fee.name}`}
                      >
                        <Pencil className="h-4 w-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      {fee.isActive ? (
                        <DropdownMenuItem
                          onClick={() => setDeactivateId(fee._id)}
                          variant="destructive"
                          aria-label={`Deactivate ${fee.name}`}
                        >
                          <PowerOff className="h-4 w-4 mr-2" />
                          Deactivate
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={() => setReactivateId(fee._id)}
                          className="text-tone-success-foreground focus:text-tone-success-foreground"
                          aria-label={`Reactivate ${fee.name}`}
                        >
                          <Power className="h-4 w-4 mr-2" />
                          Reactivate
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Create Fee Dialog */}
      <CreateFeeDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        standardLevelId={levelId}
      />

      {/* Edit Fee Dialog */}
      {editFee && (
        <EditFeeDialog
          key={editFee._id}
          open={!!editFee}
          onClose={() => setEditFee(null)}
          fee={{
            _id: editFee._id,
            name: editFee.name,
            feeType: editFee.feeType,
            baseAmount: editFee.baseAmount,
            frequency: editFee.frequency,
            dueDate: editFee.dueDate,
            lateFeeConfig: editFee.lateFeeConfig,
          }}
        />
      )}

      {/* Deactivate Confirmation */}
      <AlertDialog
        open={!!deactivateId}
        onOpenChange={() => setDeactivateId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate Fee Structure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will deactivate{" "}
              <strong>{feeToDeactivate?.name ?? "this fee"}</strong>. Existing
              student fees will be preserved but this fee will not be assigned
              to new students.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isToggling}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isToggling}
              onClick={async (e) => {
                e.preventDefault();
                if (deactivateId) {
                  await handleToggle(deactivateId, false);
                }
              }}
            >
              {isToggling ? "Deactivating..." : "Deactivate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reactivate Confirmation */}
      <AlertDialog
        open={!!reactivateId}
        onOpenChange={() => setReactivateId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reactivate Fee Structure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will reactivate{" "}
              <strong>{feeToReactivate?.name ?? "this fee"}</strong>. It will
              become available for assignment to new students again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isToggling}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isToggling}
              onClick={async (e) => {
                e.preventDefault();
                if (reactivateId) {
                  await handleToggle(reactivateId, true);
                }
              }}
            >
              {isToggling ? "Reactivating..." : "Reactivate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
