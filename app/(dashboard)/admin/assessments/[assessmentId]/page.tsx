"use client";

import { useMutation, useQuery } from "convex/react";
import { BookOpen, Pencil, Settings, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { toast } from "sonner";
import { PageBackLink, PageHeader } from "@/components/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useCapabilities } from "@/hooks/use-capabilities";
import { homeFor } from "@/lib/accessPolicy";
import { EditAssessmentDialog } from "./_components/EditAssessmentDialog";
import { MarkEntryGrid } from "./_components/MarkEntryGrid";
import { QuestionManager } from "./_components/QuestionManager";

export default function AssessmentDetailPage({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  const { assessmentId } = use(params);

  return (
    <RoleGate capability="enterGrades">
      <AssessmentDetailContent
        assessmentId={assessmentId as Id<"assessments">}
      />
    </RoleGate>
  );
}

const ASSESSMENTS_LIST = {
  href: "/admin/assessments",
  label: "All Assessments",
};

function AssessmentDetailContent({
  assessmentId,
}: {
  assessmentId: Id<"assessments">;
}) {
  const router = useRouter();
  // The Assessments list is its own feature; a teacher without it reached
  // this paper by a link and has no list to go back to.
  const { me, can } = useCapabilities();
  const canBrowse = can("browseAssessments");
  const [questionManagerOpen, setQuestionManagerOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const assessment = useQuery(api.assessments.getAssessmentById, {
    assessmentId,
  });
  const deleteAssessment = useMutation(api.assessments.deleteAssessment);

  // Loading state
  if (assessment === undefined) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
    );
  }

  // Assessment not found
  if (assessment === null) {
    return (
      <div className="space-y-6">
        {canBrowse && <PageBackLink {...ASSESSMENTS_LIST} />}
        <Card className="items-center gap-0 px-6 py-20 text-center">
          <BookOpen className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground font-medium">
            Assessment not found
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            This assessment may have been deleted.
          </p>
        </Card>
      </div>
    );
  }

  const hasQuestions = assessment.questions.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        back={canBrowse ? ASSESSMENTS_LIST : undefined}
        title={assessment.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">CA-{assessment.assessmentNumber}</Badge>
              <Badge variant="info">Semester {assessment.semester}</Badge>
              <Badge variant={assessment.isActive ? "success" : "neutral"}>
                {assessment.isActive ? "Active" : "Inactive"}
              </Badge>
            </span>
            <span>{assessment.subjectDoc?.name ?? "Unknown Subject"}</span>
            <span>
              Total marks: <strong>{assessment.totalMarks}</strong>
            </span>
            <span>
              Questions: <strong>{assessment.questions.length}</strong>
            </span>
            {assessment.passingMarks !== undefined && (
              <span>
                Passing marks: <strong>{assessment.passingMarks}</strong>
              </span>
            )}
          </span>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setEditDialogOpen(true)}
              aria-label="Edit assessment"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              onClick={() => setQuestionManagerOpen(true)}
              aria-label="Manage questions for this assessment"
            >
              <Settings className="h-4 w-4 mr-1.5" />
              Manage Questions
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setDeleteDialogOpen(true)}
              aria-label="Delete assessment"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </>
        }
      />

      {/* Conditional content */}
      {!hasQuestions ? (
        <Card className="items-center gap-0 px-6 py-20 text-center">
          <BookOpen className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground font-medium">
            Add questions before entering marks
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Define the questions and their mark allocations first.
          </p>
          <Button
            className="mt-4"
            onClick={() => setQuestionManagerOpen(true)}
            aria-label="Add questions to this assessment"
          >
            Add Questions
          </Button>
        </Card>
      ) : (
        <MarkEntryGrid
          assessmentId={assessmentId}
          assessment={{
            _id: assessment._id,
            questionTotal: assessment.questionTotal,
            standardLevelId: assessment.standardLevelId,
            academicYearId: assessment.academicYearId,
            questions: assessment.questions.map((q) => ({
              _id: q._id,
              questionNumber: q.questionNumber,
              marksAllocated: q.marksAllocated,
            })),
          }}
        />
      )}

      {/* Question Manager Dialog */}
      <QuestionManager
        open={questionManagerOpen}
        onClose={() => setQuestionManagerOpen(false)}
        assessmentId={assessmentId}
        totalMarks={assessment.totalMarks}
        existingQuestions={assessment.questions.map((q) => ({
          _id: q._id,
          questionNumber: q.questionNumber,
          marksAllocated: q.marksAllocated,
          questionText: q.questionText,
        }))}
      />

      {/* Edit Assessment Dialog */}
      <EditAssessmentDialog
        key={`${assessment._id}-${assessment.totalMarks}-${assessment.passingMarks}`}
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        assessment={{
          _id: assessment._id,
          name: assessment.name,
          totalMarks: assessment.totalMarks,
          passingMarks: assessment.passingMarks,
          assessmentDate: assessment.assessmentDate,
          allocatedMarks: assessment.questions.reduce(
            (sum, q) => sum + q.marksAllocated,
            0,
          ),
        }}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Assessment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{assessment.name}</strong>{" "}
              along with {assessment.questions.length} question
              {assessment.questions.length !== 1 ? "s" : ""} and all associated
              student answers. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={async (e) => {
                e.preventDefault();
                setIsDeleting(true);
                try {
                  const result = await deleteAssessment({
                    assessmentId: assessment._id,
                  });
                  toast.success(
                    `Deleted assessment with ${result.deletedQuestions} question${result.deletedQuestions !== 1 ? "s" : ""} and ${result.deletedAnswers} student answer${result.deletedAnswers !== 1 ? "s" : ""}`,
                  );
                  router.push(canBrowse ? "/admin/assessments" : homeFor(me));
                } catch (err: unknown) {
                  const message =
                    err instanceof Error
                      ? err.message
                      : "Failed to delete assessment";
                  toast.error(message);
                  setIsDeleting(false);
                  setDeleteDialogOpen(false);
                }
              }}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
