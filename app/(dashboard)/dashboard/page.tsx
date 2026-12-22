"use client";

import { useQuery } from "convex/react";
import { format } from "date-fns";
import {
  ArrowRight,
  BookOpen,
  DollarSign,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageHeader } from "@/components/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { useCapabilities } from "@/hooks/use-capabilities";
import { homeFor } from "@/lib/accessPolicy";

export default function DashboardPage() {
  const { me, can } = useCapabilities();
  const router = useRouter();

  // /dashboard is the default landing page ("/" and the login redirect both
  // point here), but not every role may open it. Send the others to their
  // own home instead of showing them Access Denied.
  const home = me?.isActive && !can("viewDashboard") ? homeFor(me) : null;
  const shouldRedirect = home !== null;
  useEffect(() => {
    if (home) router.replace(home);
  }, [home, router]);

  if (shouldRedirect) return null;

  return (
    <RoleGate capability="viewDashboard">
      <DashboardContent />
    </RoleGate>
  );
}

function DashboardContent() {
  const me = useQuery(api.users.getMe);
  const stats = useQuery(api.dashboard.getSummaryStats);

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome back, ${me?.name ?? "Admin"}`}
        description={format(new Date(), "EEEE, dd MMMM yyyy")}
      />

      {/* Stats Cards */}
      {stats === undefined ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton elements never reorder
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Students"
            value={stats.totalStudents}
            icon={Users}
            accent="bg-school-green/10 text-school-green"
          />
          <StatCard
            label="Active Students"
            value={stats.activeStudents}
            icon={UserCheck}
            accent="bg-tone-success text-tone-success-foreground"
          />
          <StatCard
            label="Outstanding Fees"
            value={`৳${stats.totalOutstanding.toLocaleString()}`}
            subtitle={
              stats.overdueCount > 0
                ? `${stats.overdueCount} overdue`
                : "All on time"
            }
            icon={DollarSign}
            accent={
              stats.totalOutstanding > 0
                ? "bg-tone-danger text-tone-danger-foreground"
                : "bg-tone-success text-tone-success-foreground"
            }
          />
          <StatCard
            label="Active Assessments"
            value={stats.assessmentCount}
            icon={BookOpen}
            accent="bg-tone-info text-tone-info-foreground"
          />
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Quick Actions
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/students">
            <Button
              variant="outline"
              className="gap-2"
              aria-label="View all students"
            >
              <Users className="h-4 w-4" />
              View Students
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </Link>
          <Link href="/student-fees">
            <Button
              variant="outline"
              className="gap-2"
              aria-label="Manage student fees"
            >
              <DollarSign className="h-4 w-4" />
              Collect Fees
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </Link>
          <Link href="/admin/assessments">
            <Button
              variant="outline"
              className="gap-2"
              aria-label="View assessments"
            >
              <BookOpen className="h-4 w-4" />
              Assessments
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

// ── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}) {
  return (
    <Card className="flex-row items-start gap-4 p-5">
      <div className={`p-2.5 rounded-lg ${accent}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </p>
        <p className="text-2xl font-bold text-foreground mt-0.5">{value}</p>
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        )}
      </div>
    </Card>
  );
}
