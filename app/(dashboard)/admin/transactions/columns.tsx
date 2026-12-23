"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import type { Id } from "@/convex/_generated/dataModel";
import {
  PAYMENT_MODE_TONE,
  type PaymentMode,
  SESSION_STATUS_TONE,
  type SessionStatus,
} from "@/lib/tones";
import {
  formatCurrency,
  formatTransactionDate,
} from "@/lib/transactionLogUtils";

export type SessionRow = {
  _id: Id<"feeCollectionSessions">;
  transactionDate: number;
  campus: string | null;
  totalAmount: number;
  paymentMode: PaymentMode;
  status: SessionStatus;
  feeCount: number;
  studentName: string;
  studentNumber: string;
  collectedByName: string;
};

export const columns: ColumnDef<SessionRow>[] = [
  {
    accessorKey: "transactionDate",
    header: "Date",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-sm">
        {formatTransactionDate(row.original.transactionDate)}
      </span>
    ),
  },
  {
    id: "student",
    header: "Student",
    accessorFn: (row) => `${row.studentName} ${row.studentNumber}`,
    cell: ({ row }) => (
      <div className="min-w-[140px]">
        <p className="text-sm font-medium">{row.original.studentName}</p>
        <p className="text-xs text-muted-foreground">
          {row.original.studentNumber}
        </p>
      </div>
    ),
  },
  {
    accessorKey: "campus",
    header: "Campus",
    cell: ({ row }) => (
      <span className="text-sm">{row.original.campus ?? "—"}</span>
    ),
  },
  {
    accessorKey: "totalAmount",
    header: () => <span className="flex justify-end">Amount</span>,
    cell: ({ row }) => (
      <span className="flex justify-end font-medium text-sm">
        {formatCurrency(row.original.totalAmount)}
      </span>
    ),
  },
  {
    accessorKey: "paymentMode",
    header: "Payment Mode",
    cell: ({ row }) => (
      <Badge variant={PAYMENT_MODE_TONE[row.original.paymentMode]}>
        {row.original.paymentMode}
      </Badge>
    ),
  },
  {
    accessorKey: "collectedByName",
    header: "Collected By",
    cell: ({ row }) => (
      <span className="text-sm">{row.original.collectedByName}</span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={SESSION_STATUS_TONE[row.original.status]}>
        {row.original.status === "completed" ? "Completed" : "Voided"}
      </Badge>
    ),
  },
  {
    accessorKey: "feeCount",
    header: () => <span className="flex justify-end">Fee Count</span>,
    cell: ({ row }) => (
      <span className="flex justify-end text-sm">{row.original.feeCount}</span>
    ),
  },
];
