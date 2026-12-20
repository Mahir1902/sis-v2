import { ReceiptDocument } from "@/components/receipts/ReceiptDocument";
import type { Doc, Id } from "@/convex/_generated/dataModel";

const receipt: Doc<"receipts"> = {
  _id: "fixture-receipt" as Id<"receipts">,
  _creationTime: Date.UTC(2026, 0, 12),
  studentId: "fixture-student" as Id<"students">,
  sessionId: "fixture-session" as Id<"feeCollectionSessions">,
  collectedBy: "fixture-user" as Id<"users">,
  receiptNumber: "RCP-2026-00042",
  status: "issued",
  totalAmount: 13500,
  paymentMethod: "Cash",
  paymentDate: Date.UTC(2026, 0, 12),
  issuedAt: Date.UTC(2026, 0, 12),
  payerName: "Rahim Uddin",
  payerRole: "father",
  studentNameSnapshot: "Ayesha Rahim",
  studentNumberSnapshot: "STU-2026-0117",
  issuerName: "Front Office",
  lineItems: [
    {
      feeStructureName: "Tuition Fee",
      billingPeriod: "January 2026",
      originalAmount: 12000,
      discountAmount: 500,
      paidAmount: 11500,
    },
    {
      feeStructureName: "Exam Fee",
      originalAmount: 2000,
      discountAmount: 0,
      paidAmount: 2000,
    },
  ],
};

/** The receipt page's layout: a toolbar hidden in print, then the receipt. */
export default function ShellFixtureReceiptPage() {
  return (
    <div className="space-y-6 pb-12">
      <div className="print:hidden">Receipt toolbar</div>
      <ReceiptDocument receipt={receipt} />
    </div>
  );
}
