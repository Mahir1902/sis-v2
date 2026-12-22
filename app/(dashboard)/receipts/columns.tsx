"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/currency";
import { fmtDayMonthYear } from "@/lib/dateFormat";
import type { ReceiptListRow } from "@/lib/receiptsListFilter";
import { RECEIPT_STATUS_TONE } from "@/lib/tones";

export type ReceiptRow = ReceiptListRow;

export const columns: ColumnDef<ReceiptRow>[] = [
  {
    accessorKey: "receiptNumber",
    header: "Receipt #",
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <span className="font-mono text-sm">{row.original.receiptNumber}</span>
        {row.original.supersededBy && (
          <Badge
            variant="danger"
            aria-label="This receipt was superseded by a re-issued receipt"
          >
            <Repeat className="mr-1 h-3 w-3" aria-hidden />
            Superseded
          </Badge>
        )}
        {row.original.supersedes && (
          <Badge
            variant="caution"
            aria-label="This receipt was re-issued to replace an earlier receipt"
          >
            <Repeat className="mr-1 h-3 w-3" aria-hidden />
            Re-issued
          </Badge>
        )}
      </div>
    ),
  },
  {
    accessorKey: "paymentDate",
    header: "Payment Date",
    cell: ({ row }) => (
      <span className="text-sm text-foreground">
        {fmtDayMonthYear(row.original.paymentDate)}
      </span>
    ),
  },
  {
    accessorKey: "studentNameSnapshot",
    header: "Student",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="text-sm font-medium text-foreground">
          {row.original.studentNameSnapshot}
        </span>
        <span className="text-xs text-muted-foreground">
          {row.original.studentNumberSnapshot}
        </span>
      </div>
    ),
  },
  {
    accessorKey: "payerName",
    header: "Payer",
    cell: ({ row }) => (
      <span className="text-sm text-foreground">{row.original.payerName}</span>
    ),
  },
  {
    accessorKey: "paymentMethod",
    header: "Method",
    cell: ({ row }) => (
      <span className="text-sm text-foreground">
        {row.original.paymentMethod}
      </span>
    ),
  },
  {
    accessorKey: "totalAmount",
    header: () => <div className="text-right">Amount</div>,
    cell: ({ row }) => (
      <div className="text-right text-sm font-medium text-foreground">
        {formatCurrency(row.original.totalAmount)}
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.original.status;
      return (
        <Badge
          variant={RECEIPT_STATUS_TONE[status]}
          aria-label={`Status: ${status}`}
        >
          {status === "issued" ? "Issued" : "Voided"}
        </Badge>
      );
    },
  },
];
