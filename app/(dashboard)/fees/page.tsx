"use client";

import { useQuery } from "convex/react";
import { format } from "date-fns";
import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CreateFeeDialog } from "./_components/CreateFeeDialog";

export default function FeesPage() {
  return (
    <RoleGate capability="manageFeeStructures">
      <FeesPageContent />
    </RoleGate>
  );
}

function FeesPageContent() {
  const [createFor, setCreateFor] = useState<Id<"standardLevels"> | null>(null);

  const levels = useQuery(api.standardLevels.list);
  const allFees = useQuery(api.feeStructure.list);

  if (levels === undefined || allFees === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton elements never reorder
            <Skeleton key={i} className="h-12 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (levels.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Fee Structures" />
        <Card className="items-center justify-center gap-0 py-20 text-center">
          <p className="font-medium text-muted-foreground">
            No standard levels found
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add standard levels before managing fee structures.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Fee Structures" />

      <Card className="gap-0 divide-y overflow-hidden py-0">
        {levels.map((level) => {
          const levelFees = allFees.filter(
            (f) => f.standardLevel === level._id,
          );
          const lastUpdated =
            levelFees.length > 0
              ? Math.max(...levelFees.map((f) => f._creationTime))
              : null;

          return (
            <div
              key={level._id}
              className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
            >
              <Link
                href={`/fees/${level._id}`}
                className="flex min-w-0 flex-1 flex-col gap-1.5 xl:flex-row xl:items-center xl:gap-4"
                aria-label={`View fee structure for ${level.name}`}
              >
                <span className="flex shrink-0 items-baseline gap-2 xl:w-52">
                  <span className="text-sm font-semibold text-foreground">
                    {level.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {levelFees.length === 1
                      ? "1 fee type"
                      : `${levelFees.length} fee types`}
                  </span>
                </span>
                {levelFees.length > 0 && (
                  <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                    {levelFees.map((f) => (
                      <Badge
                        key={f._id}
                        variant="outline"
                        className="text-xs capitalize"
                      >
                        {f.feeType}
                      </Badge>
                    ))}
                  </span>
                )}
                {lastUpdated && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    Last updated: {format(new Date(lastUpdated), "dd MMM yyyy")}
                  </span>
                )}
              </Link>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 text-xs"
                onClick={() => setCreateFor(level._id)}
                aria-label={`Add fee type for ${level.name}`}
              >
                <Plus className="h-3.5 w-3.5 sm:mr-1" />
                <span className="hidden sm:inline">Add Fee Type</span>
              </Button>
              <Link
                href={`/fees/${level._id}`}
                aria-hidden="true"
                tabIndex={-1}
                className="shrink-0"
              >
                <ChevronRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground" />
              </Link>
            </div>
          );
        })}
      </Card>

      {createFor && (
        <CreateFeeDialog
          open={true}
          onClose={() => setCreateFor(null)}
          standardLevelId={createFor}
        />
      )}
    </div>
  );
}
