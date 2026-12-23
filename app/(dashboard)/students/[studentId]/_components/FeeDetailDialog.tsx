"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { CreditCard, Receipt, Tag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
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
import type { FeeStatus } from "@/lib/feeCollectionUtils";
import { FEE_STATUS_TONE } from "@/lib/tones";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────────

interface AppliedDiscount {
  discountId: Id<"discountRules">;
  type: string;
  amount: number;
}

interface EnrichedDiscount extends AppliedDiscount {
  ruleName: string;
  ruleValue?: number;
}

interface FeeRecord {
  _id: Id<"studentFees">;
  originalAmount: number;
  paidAmount: number;
  balance: number;
  status: FeeStatus;
  dueDate: number;
  academicYear: Id<"academicYears">;
  appliedDiscounts: AppliedDiscount[];
  feeStructureDoc?: { feeType?: string; name?: string } | null;
  academicYearDoc?: { name?: string } | null;
  enrichedDiscounts: EnrichedDiscount[];
}

interface FeeDetailDialogProps {
  open: boolean;
  onClose: () => void;
  fee: FeeRecord;
  studentId: Id<"students">;
  onCollectFee: () => void;
}

// ── Main Dialog ────────────────────────────────────────────────────────────────

export function FeeDetailDialog({
  open,
  onClose,
  fee,
  studentId,
  onCollectFee,
}: FeeDetailDialogProps) {
  const [showDiscountDialog, setShowDiscountDialog] = useState(false);

  const totalDiscounts = fee.enrichedDiscounts.reduce(
    (sum, d) => sum + d.amount,
    0,
  );

  const feeLabel =
    fee.feeStructureDoc?.feeType ?? fee.feeStructureDoc?.name ?? "Fee";

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="capitalize">{feeLabel} Details</DialogTitle>
          <DialogDescription>
            {fee.academicYearDoc?.name
              ? `Academic Year: ${fee.academicYearDoc.name}`
              : "Fee breakdown and payment history"}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 -mx-6 px-6">
          <div className="space-y-6 pb-2">
            {/* ── Section 1: Fee Breakdown ─────────────────────────────── */}
            <div className="space-y-2 rounded-lg border bg-muted p-4">
              <div className="flex items-center gap-2 mb-3">
                <Receipt
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-foreground">
                  Fee Breakdown
                </h3>
              </div>

              {/* Original amount */}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Original Amount</span>
                <span className="font-medium">
                  ৳{fee.originalAmount.toLocaleString()}
                </span>
              </div>

              {/* Applied discounts */}
              {fee.enrichedDiscounts.length > 0 && (
                <>
                  {fee.enrichedDiscounts.map((discount, idx) => (
                    <div
                      key={`${String(discount.discountId)}-${idx}`}
                      className="flex justify-between text-sm"
                    >
                      <span className="text-tone-success-foreground">
                        {discount.ruleName}
                        {discount.ruleValue != null && (
                          <span className="ml-1 text-xs text-tone-success-foreground/80">
                            (
                            {discount.type === "percentage"
                              ? `${discount.ruleValue}%`
                              : `৳${discount.ruleValue.toLocaleString()}`}
                            )
                          </span>
                        )}
                      </span>
                      <span className="font-medium text-tone-success-foreground">
                        -৳{discount.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}

                  <div className="flex justify-between text-sm font-medium">
                    <span className="text-tone-success-foreground">
                      Total Discounts
                    </span>
                    <span className="text-tone-success-foreground">
                      -৳{totalDiscounts.toLocaleString()}
                    </span>
                  </div>
                </>
              )}

              <Separator />

              {/* Paid */}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Paid</span>
                <span className="font-medium text-tone-success-foreground">
                  ৳{fee.paidAmount.toLocaleString()}
                </span>
              </div>

              {/* Balance */}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Balance</span>
                <span
                  className={cn(
                    "font-medium",
                    fee.balance > 0
                      ? "text-destructive"
                      : "text-tone-success-foreground",
                  )}
                >
                  ৳{fee.balance.toLocaleString()}
                </span>
              </div>

              {/* Status */}
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={FEE_STATUS_TONE[fee.status]}>
                  {fee.status}
                </Badge>
              </div>

              {/* Due date */}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Due Date</span>
                <span className="text-foreground">
                  {format(new Date(fee.dueDate), "dd/MM/yyyy")}
                </span>
              </div>
            </div>

            {/* ── Section 2: Payment History ───────────────────────────── */}
            <PaymentHistorySection feeId={fee._id} />

            {/* ── Section 3: Actions ───────────────────────────────────── */}
            {fee.balance > 0 && (
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowDiscountDialog(true)}
                  aria-label="Apply a discount to this fee"
                >
                  <Tag className="h-4 w-4 mr-2" aria-hidden="true" />
                  Apply Discount
                </Button>
                <Button
                  className="flex-1"
                  onClick={onCollectFee}
                  aria-label="Collect payment for this fee"
                >
                  <CreditCard className="h-4 w-4 mr-2" aria-hidden="true" />
                  Collect Fee
                </Button>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* ── Apply Discount Sub-Dialog ──────────────────────────────── */}
        {showDiscountDialog && (
          <ApplyDiscountSubDialog
            open={showDiscountDialog}
            onClose={() => setShowDiscountDialog(false)}
            fee={fee}
            studentId={studentId}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Payment History Section ────────────────────────────────────────────────────

function PaymentHistorySection({ feeId }: { feeId: Id<"studentFees"> }) {
  const transactions = useQuery(api.feeTransactions.getByFee, { feeId });

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <CreditCard
          className="h-4 w-4 text-muted-foreground"
          aria-hidden="true"
        />
        <h3 className="text-sm font-semibold text-foreground">
          Payment History
        </h3>
      </div>

      {transactions === undefined ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton elements never reorder
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : transactions.length === 0 ? (
        <div className="text-center py-8 border border-dashed rounded-lg">
          <CreditCard
            className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50"
            aria-hidden="true"
          />
          <p className="text-sm text-muted-foreground">
            No payments recorded yet
          </p>
        </div>
      ) : (
        <div className="rounded-lg border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted hover:bg-muted">
                <TableHead className="text-xs">Date</TableHead>
                <TableHead className="text-xs text-right">Amount</TableHead>
                <TableHead className="text-xs">Mode</TableHead>
                <TableHead className="text-xs">Reference</TableHead>
                <TableHead className="text-xs">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...transactions]
                .sort((a, b) => b.transactionDate - a.transactionDate)
                .map((txn) => (
                  <TableRow
                    key={txn._id}
                    className={cn(
                      txn.voidedAt !== undefined && "text-muted-foreground",
                    )}
                  >
                    <TableCell className="text-sm">
                      {format(new Date(txn.transactionDate), "dd/MM/yyyy")}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-sm text-right font-medium",
                        txn.voidedAt === undefined
                          ? "text-tone-success-foreground"
                          : "line-through",
                      )}
                    >
                      ৳{txn.amount.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {txn.paymentMode}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {txn.referenceNumber ?? "—"}
                    </TableCell>
                    <TableCell>
                      {txn.voidedAt !== undefined ? (
                        <Badge variant="danger">Voided</Badge>
                      ) : (
                        <Badge variant="success">Live</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

// ── Apply Discount Sub-Dialog ──────────────────────────────────────────────────

interface DiscountRule {
  _id: Id<"discountRules">;
  _creationTime: number;
  name: string;
  discountType: "percentage" | "fixed";
  amount: number;
  maxDiscountAmount?: number;
  isActive?: boolean;
  description?: string;
  discription?: string;
  startDate?: string;
  endDate?: string;
}

function ApplyDiscountSubDialog({
  open,
  onClose,
  fee,
  studentId,
}: {
  open: boolean;
  onClose: () => void;
  fee: FeeRecord;
  studentId: Id<"students">;
}) {
  const [selectedRuleId, setSelectedRuleId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const discountRules = useQuery(api.discounts.list);
  const applyDiscount = useMutation(api.studentFees.applyDiscount);

  const activeRules: DiscountRule[] = (discountRules ?? []).filter(
    (r): r is DiscountRule => r.isActive === true,
  );

  const selectedRule = activeRules.find(
    (r) => String(r._id) === selectedRuleId,
  );

  // Calculate preview discount amount
  function computeDiscountPreview(rule: DiscountRule): number {
    let discountAmount: number;
    if (rule.discountType === "percentage") {
      discountAmount = (fee.originalAmount * rule.amount) / 100;
      if (rule.maxDiscountAmount) {
        discountAmount = Math.min(discountAmount, rule.maxDiscountAmount);
      }
    } else {
      discountAmount = rule.amount;
    }
    return Math.min(discountAmount, fee.balance);
  }

  const previewAmount = selectedRule ? computeDiscountPreview(selectedRule) : 0;

  async function handleApplyDiscount() {
    if (!selectedRule) return;
    setIsSubmitting(true);
    try {
      const { discountAmount, balance } = await applyDiscount({
        feeId: fee._id,
        discountRuleId: selectedRule._id,
      });
      toast.success(
        `Discount of ৳${discountAmount.toLocaleString()} applied successfully`,
        balance === 0
          ? {
              description:
                "Nothing is owed now. Collect ৳0 to issue the receipt that settles this fee.",
            }
          : undefined,
      );
      onClose();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to apply discount";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Apply Discount</DialogTitle>
          <DialogDescription>
            Select a discount rule to apply to this fee.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {discountRules === undefined ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : activeRules.length === 0 ? (
            <div className="text-center py-6 border border-dashed rounded-lg">
              <Tag
                className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50"
                aria-hidden="true"
              />
              <p className="text-sm text-muted-foreground">
                No active discount rules available
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="discount-rule-select"
                  className="text-sm font-medium text-foreground"
                >
                  Discount Rule
                </label>
                <Select
                  value={selectedRuleId}
                  onValueChange={setSelectedRuleId}
                >
                  <SelectTrigger id="discount-rule-select">
                    <SelectValue placeholder="Select a discount rule" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeRules.map((rule) => (
                      <SelectItem key={rule._id} value={String(rule._id)}>
                        {rule.name}{" "}
                        <span className="text-muted-foreground">
                          (
                          {rule.discountType === "percentage"
                            ? `${rule.amount}%`
                            : `৳${rule.amount.toLocaleString()}`}
                          )
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Discount preview */}
              {selectedRule && (
                <div className="rounded-lg border border-tone-success bg-tone-success/30 p-3">
                  <p className="text-sm text-tone-success-foreground">
                    This will apply a{" "}
                    <span className="font-bold">
                      ৳{previewAmount.toLocaleString()}
                    </span>{" "}
                    discount
                  </p>
                  {selectedRule.discountType === "percentage" && (
                    <p className="mt-1 text-xs text-tone-success-foreground">
                      {selectedRule.amount}% of ৳
                      {fee.originalAmount.toLocaleString()}
                      {selectedRule.maxDiscountAmount
                        ? `, capped at ৳${selectedRule.maxDiscountAmount.toLocaleString()}`
                        : ""}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    New balance: ৳
                    {(fee.balance - previewAmount).toLocaleString()}
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <Button variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  onClick={handleApplyDiscount}
                  disabled={!selectedRule || isSubmitting}
                  aria-label="Confirm and apply the selected discount"
                >
                  {isSubmitting ? "Applying..." : "Apply Discount"}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
