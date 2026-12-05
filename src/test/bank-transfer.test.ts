import { describe, expect, it } from "vitest";
import { bankTransferFee, isBankAccountNumber } from "@/lib/bank-transfer";

describe("bank transfer fee", () => {
  it("charges nothing up to 50,000 and 2% above it", () => {
    expect(bankTransferFee(0)).toBe(0);
    expect(bankTransferFee(50_000)).toBe(0);
    expect(bankTransferFee(50_001)).toBe(1_000);
    expect(bankTransferFee(60_000)).toBe(1_200);
    expect(bankTransferFee(100_000)).toBe(2_000);
  });

  it("accepts only 10-digit account numbers", () => {
    expect(isBankAccountNumber("1000000001")).toBe(true);
    expect(isBankAccountNumber("200000000")).toBe(false);
    expect(isBankAccountNumber("20000000012")).toBe(false);
    expect(isBankAccountNumber("20000abcde")).toBe(false);
  });
});
