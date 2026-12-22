"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { Receipt } from "lucide-react";
import { useState } from "react";
import { DataTable } from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { useTransactionFilters } from "@/hooks/use-transaction-filters";
import { ExportButton } from "./_components/ExportButton";
import { SessionDetailSheet } from "./_components/SessionDetailSheet";
import { SummaryCards } from "./_components/SummaryCards";
import { TransactionFilters } from "./_components/TransactionFilters";
import { columns, type SessionRow } from "./columns";

export default function TransactionLogPage() {
  return (
    <RoleGate capability="viewTransactionLog">
      <TransactionLogContent />
    </RoleGate>
  );
}

function TransactionLogContent() {
  const academicYears = useQuery(api.academicYears.list);
  const defaultYearId =
    academicYears && academicYears.length > 0
      ? academicYears[0]._id
      : undefined;

  const filters = useTransactionFilters(defaultYearId);
  const [selectedSession, setSelectedSession] =
    useState<Id<"feeCollectionSessions"> | null>(null);

  const {
    results: sessions,
    status,
    loadMore,
  } = usePaginatedQuery(
    api.transactionLog.getTransactionLog,
    filters.queryArgs === "skip" ? "skip" : filters.queryArgs,
    { initialNumItems: 100 },
  );
  const totals = useQuery(
    api.transactionLog.getTransactionLogTotals,
    filters.queryArgs === "skip" ? "skip" : filters.queryArgs,
  );
  const aggregates = totals?.aggregates;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transaction Log"
        description="View and filter all fee collection sessions"
        actions={
          <ExportButton
            queryArgs={filters.queryArgs === "skip" ? null : filters.queryArgs}
            yearName={
              academicYears?.find((y) => y._id === filters.effectiveYearId)
                ?.name ?? ""
            }
            levelName={totals?.standardLevelName ?? undefined}
            dateRangeLabel={filters.dateRangeLabel || undefined}
            disabled={aggregates === undefined || aggregates.sessionCount === 0}
          />
        }
      />

      {/* Filter Bar */}
      {academicYears && academicYears.length > 0 && (
        <TransactionFilters
          academicYears={academicYears}
          effectiveYearId={filters.effectiveYearId}
          onYearChange={filters.setAcademicYearId}
          standardLevelId={filters.standardLevelId}
          onStandardLevelChange={filters.setStandardLevelId}
          dateRange={filters.dateRange}
          onDateRangeChange={filters.setDateRange}
          datePresetLabel={filters.datePresetLabel}
          onPresetSelect={(label, range) => {
            filters.setDatePresetLabel(label);
            filters.setDateRange(range);
          }}
          onDateClear={() => {
            filters.setDateRange({ from: undefined, to: undefined });
            filters.setDatePresetLabel(null);
          }}
          studentIds={filters.studentIds}
          onStudentIdsChange={filters.setStudentIds}
          campusFilter={filters.campusFilter}
          onCampusChange={filters.setCampusFilter}
          paymentMode={filters.paymentMode}
          onPaymentModeChange={(mode) =>
            filters.setPaymentMode(
              mode as
                | "Cash"
                | "Bank Transfer"
                | "Cheque"
                | "UPI"
                | "Online"
                | undefined,
            )
          }
          includeVoided={filters.includeVoided}
          onIncludeVoidedChange={filters.setIncludeVoided}
          hasActiveFilters={filters.hasActiveFilters}
          onReset={filters.resetAll}
        />
      )}

      {/* Summary Cards */}
      <SummaryCards aggregates={aggregates} />

      {/* Content: Skeleton → Empty → Table */}
      {status === "LoadingFirstPage" ? (
        <TransactionLogSkeleton />
      ) : sessions.length === 0 && status === "Exhausted" ? (
        <TransactionLogEmpty />
      ) : (
        <>
          <DataTable<SessionRow, unknown>
            columns={columns}
            data={sessions as unknown as SessionRow[]}
            searchPlaceholder="Search transactions..."
            pageSize={25}
            pageSizeOptions={[10, 25, 50]}
            onRowClick={(row) => setSelectedSession(row._id)}
          />
          {status !== "Exhausted" && (
            <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
              <span>
                Showing {sessions.length} of {aggregates?.sessionCount ?? "…"}{" "}
                sessions
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadMore(200)}
                disabled={status === "LoadingMore"}
                aria-label="Load more sessions"
              >
                {status === "LoadingMore" ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
        </>
      )}

      {/* Session Detail Sheet */}
      <SessionDetailSheet
        sessionId={selectedSession}
        onClose={() => setSelectedSession(null)}
      />
    </div>
  );
}

export function TransactionLogSkeleton() {
  return (
    <Card className="gap-0 py-0">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Invoice #</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Campus</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Payment Mode</TableHead>
              <TableHead>Collected By</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Fee Count</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 8 }, (_, i) => `sk-${i}`).map((key) => (
              <TableRow key={key}>
                <TableCell>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-28" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-36" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-20" />
                </TableCell>
                <TableCell className="text-right">
                  <Skeleton className="ml-auto h-4 w-20" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </TableCell>
                <TableCell className="text-right">
                  <Skeleton className="ml-auto h-4 w-8" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

function TransactionLogEmpty() {
  return (
    <Card className="items-center justify-center gap-0 py-16">
      <Receipt className="mx-auto h-12 w-12 text-muted-foreground/50" />
      <h3 className="mt-4 text-lg font-semibold">
        No transactions recorded yet
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Fee collection sessions will appear here once payments are recorded.
      </p>
    </Card>
  );
}
