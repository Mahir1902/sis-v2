import { format } from "date-fns";

/**
 * Formats an amount as BDT currency with the ৳ symbol.
 * Uses Indian numbering system (lakh/crore grouping).
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "BDT",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats a Unix ms timestamp to a human-readable date string.
 * Example: "Jan 15, 2025"
 */
export function formatTransactionDate(timestamp: number): string {
  return format(new Date(timestamp), "MMM d, yyyy");
}

// ── Line item formatting ────────────────────────────────────────────────────

/** Formats a single fee transaction line item for display in the detail sheet. */
export function formatLineItem(txn: {
  amount: number;
  feeStructureName?: string;
  billingPeriod?: string;
}): { label: string; amount: string; period: string } {
  return {
    label: txn.feeStructureName ?? "—",
    amount: formatCurrency(txn.amount),
    period: txn.billingPeriod
      ? format(new Date(`${txn.billingPeriod}-01`), "MMM yyyy")
      : "—",
  };
}
