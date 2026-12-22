import { describe, expect, it } from "vitest";
import {
  FEE_STATUS_TONE,
  PAYMENT_MODE_TONE,
  RECEIPT_STATUS_TONE,
  SESSION_STATUS_TONE,
} from "./tones";

// Intent: paid and unpaid, issued and voided, and completed and voided stay
// distinct through the picked tones (fees and receipts move to theme tokens).
describe("fee, receipt and session status tones", () => {
  it("draws a paid fee as success and an unpaid fee as danger", () => {
    expect(FEE_STATUS_TONE).toEqual({ paid: "success", unpaid: "danger" });
  });

  it("draws an issued receipt as success and a voided receipt as neutral", () => {
    expect(RECEIPT_STATUS_TONE).toEqual({
      issued: "success",
      voided: "neutral",
    });
  });

  it("draws a completed session as success and a voided session as danger", () => {
    expect(SESSION_STATUS_TONE).toEqual({
      completed: "success",
      voided: "danger",
    });
  });
});

describe("payment mode tones", () => {
  it("gives every payment mode its own tone", () => {
    const tones = Object.values(PAYMENT_MODE_TONE);
    expect(new Set(tones).size).toBe(tones.length);
  });
});
