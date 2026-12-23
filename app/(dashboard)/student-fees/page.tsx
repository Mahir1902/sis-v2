"use client";

import { useQuery } from "convex/react";
import { DollarSign, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import type { Id } from "@/convex/_generated/dataModel";
import { FEE_STATUS_TONE } from "@/lib/tones";

// `name` is optional because `students.studentFullName` was widened for the
// Excel import (#93). An unnamed record shows an em-dash, never invented
// initials.
function getInitials(name: string | undefined) {
  if (!name) return "—";
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function StudentFeesPage() {
  return (
    <RoleGate capability="manageStudentFees">
      <StudentFeesPageContent />
    </RoleGate>
  );
}

function StudentFeesPageContent() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedYearId, setSelectedYearId] = useState<string>("all");
  const [selectedLevelId, setSelectedLevelId] = useState<string>("all");

  const years = useQuery(api.academicYears.list);
  const levels = useQuery(api.standardLevels.list);
  // Get all students with fee summary
  const studentsResult = useQuery(api.students.getAllStudents, {});

  if (!studentsResult || years === undefined || levels === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-full max-w-sm" />
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton elements never reorder
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const students = studentsResult;

  // Filter students
  const filtered = students.filter((s) => {
    const matchesSearch =
      !search ||
      // An unnamed student is still findable by student number; it just never
      // matches a name search rather than matching on a stand-in value.
      (s.studentFullName?.toLowerCase().includes(search.toLowerCase()) ??
        false) ||
      s.studentNumber.toLowerCase().includes(search.toLowerCase());
    const matchesYear =
      selectedYearId === "all" || s.academicYear === selectedYearId;
    const matchesLevel =
      selectedLevelId === "all" || s.standardLevel === selectedLevelId;
    return matchesSearch && matchesYear && matchesLevel;
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Student Fees" />

      {/* Filters */}
      <Card className="flex-row flex-wrap gap-3 p-4">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select value={selectedYearId} onValueChange={setSelectedYearId}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Years" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Years</SelectItem>
            {years?.map((y) => (
              <SelectItem key={y._id} value={y._id}>
                {y.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={selectedLevelId} onValueChange={setSelectedLevelId}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Levels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Levels</SelectItem>
            {levels?.map((l) => (
              <SelectItem key={l._id} value={l._id}>
                {l.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Card>

      {/* Table */}
      {filtered.length === 0 ? (
        <Card className="items-center justify-center gap-0 py-20 text-center">
          <DollarSign className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="font-medium text-muted-foreground">No students found</p>
        </Card>
      ) : (
        <Card className="gap-0 overflow-x-auto py-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted hover:bg-muted">
                <TableHead>Student</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>Year</TableHead>
                <TableHead className="text-right">Total Fees</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((student) => (
                <StudentFeeRow
                  key={student._id}
                  student={student}
                  onClick={() =>
                    router.push(`/students/${student._id}?tab=fees`)
                  }
                />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

// ── Student Fee Row ───────────────────────────────────────────────────────────

function StudentFeeRow({
  student,
  onClick,
}: {
  student: {
    _id: Id<"students">;
    studentFullName?: string;
    studentNumber: string;
    studentPhotoUrl?: string | null;
    standardLevelName: string | null;
    academicYearName: string | null;
  };
  onClick: () => void;
}) {
  const fees = useQuery(api.studentFees.getByStudent, {
    studentId: student._id,
  });

  const totalFees = fees?.reduce((s, f) => s + f.originalAmount, 0) ?? 0;
  const totalPaid = fees?.reduce((s, f) => s + f.paidAmount, 0) ?? 0;
  const totalBalance = fees?.reduce((s, f) => s + f.balance, 0) ?? 0;

  const overallStatus =
    fees === undefined ? "loading" : totalBalance <= 0 ? "paid" : "unpaid";

  return (
    <TableRow onClick={onClick} className="cursor-pointer transition-colors">
      <TableCell>
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8">
            <AvatarImage
              src={
                typeof student.studentPhotoUrl === "string"
                  ? student.studentPhotoUrl
                  : undefined
              }
              alt={student.studentFullName ?? student.studentNumber}
            />
            <AvatarFallback className="text-xs bg-school-green/10 text-school-green">
              {getInitials(student.studentFullName)}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium text-sm text-foreground">
              {student.studentFullName ?? (
                <span className="italic text-muted-foreground">
                  Name not recorded
                </span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {student.studentNumber}
            </p>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {student.standardLevelName ?? "—"}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {student.academicYearName ?? "—"}
      </TableCell>
      <TableCell className="text-right text-sm">
        {fees === undefined ? "—" : `৳${totalFees.toLocaleString()}`}
      </TableCell>
      <TableCell className="text-right text-sm text-tone-success-foreground">
        {fees === undefined ? "—" : `৳${totalPaid.toLocaleString()}`}
      </TableCell>
      <TableCell
        className={`text-right text-sm font-medium ${totalBalance > 0 ? "text-destructive" : "text-foreground"}`}
      >
        {fees === undefined ? "—" : `৳${totalBalance.toLocaleString()}`}
      </TableCell>
      <TableCell>
        {overallStatus !== "loading" && (
          <Badge variant={FEE_STATUS_TONE[overallStatus]}>
            {overallStatus}
          </Badge>
        )}
      </TableCell>
    </TableRow>
  );
}
