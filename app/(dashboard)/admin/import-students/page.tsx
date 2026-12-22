"use client";

import { useQuery } from "convex/react";
import { AlertTriangle, Download, FileSpreadsheet, Upload } from "lucide-react";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { PageHeader } from "@/components/PageHeader";
import { AcademicYearSelect } from "@/components/shared/AcademicYearSelect";
import { RoleGate } from "@/components/shared/RoleGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  countRows,
  type ImportPhase,
  type RowFilter,
  rowName,
  useFilteredRows,
  useStudentImport,
} from "@/hooks/use-student-import";
import { downloadIssuesCsv } from "@/lib/studentImportFile";
import type { PreviewField, PreviewRow } from "@/lib/studentImportMapping";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

/**
 * The Excel student import surface (spec §7): one screen showing every parsed
 * row, with the field-level inspector as the product. Everything here happens
 * in the browser before a byte is written — this preview *is* the gate.
 *
 * Copy says "the student data file" / "the sheet", never "workbook".
 */

export default function ImportStudentsPage() {
  return (
    <RoleGate capability="importStudents">
      <ImportSurface />
    </RoleGate>
  );
}

function ImportSurface() {
  const { phase, drop, commit, reset } = useStudentImport();
  const years = useQuery(api.academicYears.list);
  const current = useQuery(api.academicYears.getCurrent);
  const [picked, setPicked] = useState<Id<"academicYears">>();
  // The admin's pick, else the server's current year — never a guess.
  const yearId =
    picked ?? (current?.status === "current" ? current.year._id : undefined);

  if (
    phase.kind === "preview" ||
    phase.kind === "committing" ||
    phase.kind === "done"
  ) {
    const yearName = years?.find((y) => y._id === phase.academicYear)?.name;
    return (
      <Preview
        phase={phase}
        yearName={yearName}
        onCommit={commit}
        onReset={reset}
      />
    );
  }

  return (
    <div className="space-y-6">
      <Header />
      {phase.kind === "idle" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="import-year">
              Place every student in academic year
            </Label>
            <AcademicYearSelect
              id="import-year"
              years={years}
              value={yearId}
              onChange={setPicked}
              className="w-36"
            />
          </div>
          {yearId ? (
            <DropZone onFile={(file) => drop(file, yearId)} />
          ) : (
            <p className="rounded-lg border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
              {current === undefined || years === undefined
                ? "Loading academic years…"
                : years.length === 0
                  ? "No academic year exists yet. Create one on the Promotions page first."
                  : "Today is not inside exactly one academic year, so none is preselected. Choose the year to import into."}
            </p>
          )}
        </>
      )}
      {phase.kind === "parsing" && (
        <Card className="gap-0 p-8 sm:p-12">
          <ProgressBar fraction={phase.fraction} label={`${phase.label}…`} />
        </Card>
      )}
      {phase.kind === "error" && (
        <div className="rounded-lg border border-tone-danger bg-tone-danger/30 p-6 text-center text-tone-danger-foreground sm:p-8">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8" aria-hidden="true" />
          <p className="font-medium">{phase.message}</p>
          <Button variant="outline" className="mt-4" onClick={reset}>
            Try another file
          </Button>
        </div>
      )}
    </div>
  );
}

function Header() {
  return (
    <PageHeader
      title="Import students"
      description="Upload the school's student data file. Every sheet is read in one pass, and nothing is written until you have reviewed it."
    />
  );
}

// ── Idle ──────────────────────────────────────────────────────────────────────

function DropZone({ onFile }: { onFile: (file: File) => void }) {
  // No `accept` filter on purpose: a wrong file must be named and rejected
  // (§7.4), not silently ignored by the picker.
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    onDrop: (files) => files[0] && onFile(files[0]),
  });

  return (
    <div
      {...getRootProps()}
      className={`cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors sm:p-12 ${
        isDragActive
          ? "border-school-green bg-school-green/5"
          : "border-muted-foreground/30 bg-card hover:border-muted-foreground/60"
      }`}
    >
      <input {...getInputProps()} aria-label="Choose the student data file" />
      <FileSpreadsheet
        className="mx-auto mb-3 h-8 w-8 text-muted-foreground"
        aria-hidden="true"
      />
      <p className="font-medium text-foreground">
        Drop the student data file here
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        .xlsx · every sheet in the file is imported
      </p>
      <Button type="button" className="mt-4">
        <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
        Choose file
      </Button>
    </div>
  );
}

function ProgressBar({
  fraction,
  label,
  busy = false,
}: {
  fraction: number;
  label: string;
  /** Pulse the track while a step is in flight. The commit advances only at
   * batch boundaries, so a single-batch file would otherwise hold 0% for the
   * whole write — exactly the frozen look the determinate bar exists to
   * prevent. */
  busy?: boolean;
}) {
  const pct = Math.round(fraction * 100);
  return (
    <div className="w-full space-y-2">
      <div className="flex justify-between text-sm text-muted-foreground">
        <span>{label}</span>
        <span>{pct}%</span>
      </div>
      <div
        className={`h-2 w-full overflow-hidden rounded-full bg-muted ${busy ? "animate-pulse" : ""}`}
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-school-green transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ── Preview ───────────────────────────────────────────────────────────────────

type LoadedPhase = Extract<
  ImportPhase,
  { kind: "preview" | "committing" | "done" }
>;

function Preview({
  phase,
  yearName,
  onCommit,
  onReset,
}: {
  phase: LoadedPhase;
  yearName: string | undefined;
  onCommit: () => void;
  onReset: () => void;
}) {
  const { preview, fileName } = phase;
  const [filter, setFilter] = useState<RowFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const counts = countRows(preview.rows);
  const rows = useFilteredRows(preview.rows, filter, search);
  const selected = rows.find((r) => rowKey(r) === selectedKey) ?? rows[0];
  const rejectedTabs = preview.tabs.filter((t) => t.rejected);

  return (
    <div className="flex min-h-[calc(100vh-9rem)] flex-col gap-3">
      <PageHeader
        title={fileName}
        description={`${counts.all} rows · ${preview.tabs.length - rejectedTabs.length} sheets${yearName ? ` · into ${yearName}` : ""}`}
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => downloadIssuesCsv(preview, fileName)}
            >
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Issues CSV
            </Button>
            {phase.kind === "preview" && (
              <Button size="sm" variant="ghost" onClick={onReset}>
                Start over
              </Button>
            )}
          </>
        }
      />

      {preview.fileError && (
        <p className="rounded-lg border border-tone-danger bg-tone-danger/30 px-4 py-3 text-sm font-medium text-tone-danger-foreground">
          Nothing in this file can be imported — {preview.fileError}
        </p>
      )}

      {rejectedTabs.length > 0 && (
        <ul className="space-y-1 rounded-lg border border-tone-danger bg-tone-danger/30 px-4 py-3 text-sm text-tone-danger-foreground">
          {rejectedTabs.map((tab) => (
            <li key={tab.name}>
              <span className="font-medium">{tab.name}</span>: {tab.rejected}
            </li>
          ))}
        </ul>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        <RowList
          rows={rows}
          counts={counts}
          filter={filter}
          onFilter={setFilter}
          search={search}
          onSearch={setSearch}
          selectedKey={selected ? rowKey(selected) : null}
          onSelect={setSelectedKey}
        />
        <Card className="block min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {selected ? (
            <Inspector row={selected} />
          ) : (
            <p className="text-sm text-muted-foreground">
              No row is selected. Clear the search or pick another filter.
            </p>
          )}
        </Card>
      </div>

      <CommitBar
        phase={phase}
        counts={counts}
        onCommit={onCommit}
        onReset={onReset}
      />
    </div>
  );
}

/**
 * The bottom bar across all three post-parse states (§7.4). One button, no
 * confirm dialog — the preview above *is* the gate — and the button states the
 * split on its face so a number that looks wrong stops the admin here.
 */
function CommitBar({
  phase,
  counts,
  onCommit,
  onReset,
}: {
  phase: LoadedPhase;
  counts: Record<RowFilter, number>;
  onCommit: () => void;
  onReset: () => void;
}) {
  if (phase.kind === "committing") {
    return (
      <Card className="gap-0 px-4 py-3">
        <ProgressBar
          busy
          fraction={phase.total === 0 ? 1 : phase.written / phase.total}
          label={`Writing ${phase.written}/${phase.total} rows…`}
        />
      </Card>
    );
  }

  if (phase.kind === "done") {
    return (
      <Card className="flex-row flex-wrap items-center gap-x-4 gap-y-2 border-tone-success bg-tone-success/30 px-4 py-3">
        <p className="text-sm font-medium text-tone-success-foreground">
          {phase.created} created · {phase.updated} updated · {phase.skipped}{" "}
          skipped
        </p>
        <Button size="sm" className="ml-auto" onClick={onReset}>
          Import another file
        </Button>
      </Card>
    );
  }

  const writable = counts.insert + counts.update;
  return (
    <Card className="flex-row flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="text-sm text-muted-foreground">
        <strong className="font-medium text-foreground">
          {counts.insert} new
        </strong>{" "}
        ·{" "}
        <strong className="font-medium text-foreground">
          {counts.update} updates
        </strong>{" "}
        ·{" "}
        <strong className="font-medium text-foreground">
          {counts.reject} rejected
        </strong>
      </span>
      <Button
        className="ml-auto"
        // A file-level abort means nothing at all may be written (§3.2); a
        // file of nothing but rejections has nothing to write.
        disabled={phase.preview.fileError !== undefined || writable === 0}
        onClick={onCommit}
      >
        Import {writable} {writable === 1 ? "row" : "rows"}
      </Button>
    </Card>
  );
}

/** Sheet + Excel row is the only identity a parsed row has of its own. */
const rowKey = (row: PreviewRow) => `${row.sheet}:${row.excelRow}`;

const FILTER_LABELS: Record<RowFilter, string> = {
  all: "All",
  insert: "New",
  update: "Updates",
  warned: "Warned",
  reject: "Rejected",
};

function RowList({
  rows,
  counts,
  filter,
  onFilter,
  search,
  onSearch,
  selectedKey,
  onSelect,
}: {
  rows: readonly PreviewRow[];
  counts: Record<RowFilter, number>;
  filter: RowFilter;
  onFilter: (filter: RowFilter) => void;
  search: string;
  onSearch: (search: string) => void;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  return (
    <Card className="max-h-[60vh] w-full gap-0 overflow-hidden py-0 lg:max-h-none lg:max-w-sm">
      <div className="space-y-2 border-b p-3">
        <Input
          placeholder="Search name or ID"
          aria-label="Search rows by student name or ID"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className="h-8"
        />
        <ToggleGroup
          type="single"
          size="sm"
          spacing={1}
          aria-label="Filter rows"
          className="flex-wrap"
          value={filter}
          // Radix sends "" when the pressed chip is pressed again; one filter
          // always applies, so that press is ignored.
          onValueChange={(value) => value && onFilter(value as RowFilter)}
        >
          {(Object.keys(FILTER_LABELS) as RowFilter[]).map((key) => (
            <ToggleGroupItem
              key={key}
              value={key}
              className="h-6 min-w-0 rounded bg-muted px-2 text-xs font-normal text-muted-foreground hover:bg-accent data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary/90 data-[state=on]:hover:text-primary-foreground"
            >
              {FILTER_LABELS[key]} {counts[key]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
        {rows.map((row) => {
          const key = rowKey(row);
          return (
            <li key={key}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onSelect(key)}
                aria-current={selectedKey === key}
                // The list clips what overflows it, so the focus ring is
                // drawn inside the row.
                className={cn(
                  "h-auto w-full flex-col items-stretch gap-0 rounded-none px-3 py-2 text-left font-normal whitespace-normal focus-visible:ring-inset",
                  selectedKey === key && "bg-primary/10 hover:bg-primary/10",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm">
                    {rowName(row) || "(no name)"}
                  </span>
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${OUTCOME[row.outcome].dot}`}
                    aria-hidden="true"
                  />
                </div>
                <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-mono">{row.studentNumber || "—"}</span>
                  <span className="shrink-0">
                    {row.sheet} · row {row.excelRow}
                    {row.warnings.length > 0 && (
                      <span className="ml-1 text-tone-caution-foreground">
                        ⚑{row.warnings.length}
                      </span>
                    )}
                  </span>
                </div>
              </Button>
            </li>
          );
        })}
        {rows.length === 0 && (
          <li className="p-6 text-center text-sm text-muted-foreground">
            No rows match this search or filter.
          </li>
        )}
      </ul>
    </Card>
  );
}

/**
 * What the importer will do with a row, and its tone. The row list's dot is
 * too small for the tone's soft fill, so it takes the tone's text colour.
 */
const OUTCOME: Record<
  PreviewRow["outcome"],
  { tone: Tone; label: string; dot: string }
> = {
  insert: { tone: "success", label: "New", dot: "bg-tone-success-foreground" },
  update: {
    tone: "caution",
    label: "Update",
    dot: "bg-tone-caution-foreground",
  },
  reject: {
    tone: "danger",
    label: "Rejected",
    dot: "bg-tone-danger-foreground",
  },
};

/**
 * The inspector — three columns per field: the SIS field, the sheet header it
 * came from, and the value. The header column is what makes a wrong mapping
 * findable without opening the file side by side.
 */
function Inspector({ row }: { row: PreviewRow }) {
  const outcome = OUTCOME[row.outcome];
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            {rowName(row) || "(no name)"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {row.sheet} · Excel row {row.excelRow} ·{" "}
            {row.studentNumber || "no ID"}
          </p>
        </div>
        <Badge variant={outcome.tone}>{outcome.label}</Badge>
      </div>

      {row.errors.length > 0 && (
        <div className="mt-4 rounded border border-tone-danger bg-tone-danger/30 p-3 text-sm text-tone-danger-foreground">
          <p className="font-medium">This row will not be written</p>
          <ul className="mt-1 space-y-0.5">
            {row.errors.map((error) => (
              <li key={`${error.column}:${error.reason}`}>
                {error.column} — “{error.value}” — {error.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {row.warnings.length > 0 && (
        <ul className="mt-4 space-y-1 rounded border border-tone-caution bg-tone-caution/30 p-3 text-sm text-tone-caution-foreground">
          {row.warnings.map((warning) => (
            <li key={warning.text}>⚑ {warning.text}</li>
          ))}
        </ul>
      )}

      <Table className="mt-5 text-sm">
        <TableHeader className="sr-only">
          <TableRow>
            <TableHead>Field</TableHead>
            <TableHead>Sheet header</TableHead>
            <TableHead>Value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {row.fields.map((field) => (
            <TableRow
              key={field.key}
              className={
                field.previous !== undefined ? "bg-school-yellow/5" : ""
              }
            >
              <TableCell className="w-32 py-1.5 pr-2 align-top whitespace-normal text-muted-foreground sm:w-52">
                {fieldLabel(field.key)}
                {/* Narrow screens have no room for a third column, but the
                    header is the point of the inspector — so it stacks under
                    the field name rather than being dropped. */}
                <span className="block text-xs text-muted-foreground sm:hidden">
                  {field.header}
                </span>
              </TableCell>
              <TableCell className="hidden w-40 py-1.5 pr-2 align-top whitespace-normal text-xs text-muted-foreground sm:table-cell">
                {field.header}
              </TableCell>
              <TableCell className="py-1.5 whitespace-normal">
                <FieldValue field={field} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

/** `fatherPhoneNumber` → `Father phone number`. */
function fieldLabel(key: string): string {
  const spaced = key.replace(/([A-Z])/g, " $1").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function FieldValue({ field }: { field: PreviewField }) {
  const changed = field.previous !== undefined;
  // §7.2: the marker lands on the no-source fields *and* on any blank mapped
  // cell — both import unset, and the header column beside it says which is
  // which. Nothing is hidden; a column of muted rows is the honest picture of
  // how thin an imported record is.
  const unset = field.value === null;

  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {changed && (
        <>
          <s className="text-muted-foreground">{field.previous || "—"}</s>
          <span className="text-muted-foreground" aria-hidden="true">
            →
          </span>
        </>
      )}
      <span
        className={
          field.value
            ? changed
              ? "font-medium text-school-green"
              : "text-foreground"
            : "text-muted-foreground"
        }
      >
        {field.value || "—"}
      </span>
      {unset ? (
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          not in sheet
        </span>
      ) : (
        field.source === "derived" && (
          <span
            className="rounded bg-school-yellow/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-school-yellow"
            title="Computed by the importer, not typed by the school"
          >
            derived
          </span>
        )
      )}
    </span>
  );
}
