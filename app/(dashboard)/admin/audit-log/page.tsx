"use client";

import { useQuery } from "convex/react";
import { format } from "date-fns";
import { ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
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
import type { Doc } from "@/convex/_generated/dataModel";
import { useAuditLogFilters } from "@/hooks/use-audit-log-filters";
import type { Tone } from "@/lib/tones";

// ── Constants ────────────────────────────────────────────────────────────────

type AuditAction = Doc<"auditLogs">["action"];

const ACTION_OPTIONS: { value: AuditAction; label: string }[] = [
  { value: "create", label: "Create" },
  { value: "update", label: "Update" },
  { value: "delete", label: "Delete" },
  { value: "status_change", label: "Status Change" },
  { value: "collect_payment", label: "Collect Payment" },
  { value: "collect_fees", label: "Collect Fees" },
  { value: "apply_discount", label: "Apply Discount" },
  { value: "upload", label: "Upload" },
  { value: "promote", label: "Promote" },
  { value: "role_change", label: "Role Change" },
  { value: "void", label: "Void" },
];

const AUDIT_ACTION_TONE: Record<AuditAction, Tone> = {
  create: "success",
  update: "info",
  delete: "danger",
  status_change: "caution",
  collect_payment: "success",
  collect_fees: "success",
  apply_discount: "highlight",
  upload: "info",
  promote: "highlight",
  role_change: "warning",
  void: "neutral",
};

function formatActionLabel(action: AuditAction): string {
  return action
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function AuditLogPage() {
  return (
    <RoleGate capability="viewAuditLog">
      <AuditLogPageContent />
    </RoleGate>
  );
}

// ── Content ──────────────────────────────────────────────────────────────────

function AuditLogPageContent() {
  const logs = useQuery(api.auditLogs.getRecentLogs, { limit: 200 });
  const {
    filteredLogs,
    actionFilter,
    setActionFilter,
    entityTypeFilter,
    setEntityTypeFilter,
    entityTypeOptions,
    allFilterValue,
  } = useAuditLogFilters(logs);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ClipboardList}
        title="Audit Log"
        description="Track all system activity"
      />

      {/* Filters */}
      <Card className="gap-0 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="action-filter">Action Type</Label>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger
                id="action-filter"
                aria-label="Filter by action type"
              >
                <SelectValue placeholder="All actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={allFilterValue}>All Actions</SelectItem>
                {ACTION_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1 space-y-1.5">
            <Label htmlFor="entity-filter">Entity Type</Label>
            <Select
              value={entityTypeFilter}
              onValueChange={setEntityTypeFilter}
            >
              <SelectTrigger
                id="entity-filter"
                aria-label="Filter by entity type"
              >
                <SelectValue placeholder="All entities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={allFilterValue}>All Entities</SelectItem>
                {entityTypeOptions.map((entityType) => (
                  <SelectItem key={entityType} value={entityType}>
                    {entityType}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Table */}
      {logs === undefined ? (
        <AuditLogSkeleton />
      ) : logs.length === 0 ? (
        <Card className="items-center justify-center gap-0 py-20 text-center">
          <ClipboardList className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground font-medium">
            No activity recorded yet
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Actions will appear here as users interact with the system
          </p>
        </Card>
      ) : filteredLogs.length === 0 ? (
        <Card className="items-center justify-center gap-0 py-20 text-center">
          <ClipboardList className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground font-medium">
            No logs match the selected filters
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Try adjusting your filters to see more results
          </p>
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="min-w-[160px]">Timestamp</TableHead>
                  <TableHead className="min-w-[120px]">User</TableHead>
                  <TableHead className="min-w-[120px]">Action</TableHead>
                  <TableHead className="min-w-[120px]">Entity Type</TableHead>
                  <TableHead className="min-w-[200px]">Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log._id}>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {format(
                        new Date(log.timestamp),
                        "MMM dd, yyyy 'at' h:mm a",
                      )}
                    </TableCell>
                    <TableCell className="text-sm font-medium text-foreground">
                      {log.userName}
                    </TableCell>
                    <TableCell>
                      <Badge variant={AUDIT_ACTION_TONE[log.action]}>
                        {formatActionLabel(log.action)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-foreground">
                      {log.entityType}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {log.description}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Result count */}
          <div className="border-t px-4 py-2">
            <p className="text-xs text-muted-foreground">
              Showing {filteredLogs.length} of {logs.length} entries
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}

// ── Loading Skeleton ─────────────────────────────────────────────────────────

function AuditLogSkeleton() {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="min-w-[160px]">Timestamp</TableHead>
              <TableHead className="min-w-[120px]">User</TableHead>
              <TableHead className="min-w-[120px]">Action</TableHead>
              <TableHead className="min-w-[120px]">Entity Type</TableHead>
              <TableHead className="min-w-[200px]">Description</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 8 }, (_, i) => `sk-${i}`).map((key) => (
              <TableRow key={key}>
                <TableCell>
                  <Skeleton className="h-4 w-36" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-20" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-48" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
