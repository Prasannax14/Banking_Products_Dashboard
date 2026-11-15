import { describe, it, expect } from "vitest";
import {
  isIfscValid,
  isAccountNumberValid,
  validateBeneficiary,
  validateTransferAmount,
  calculateRemainingDailyLimit,
  DAILY_TRANSFER_LIMIT,
  DEMO_OTP,
} from "./transferValidation.js";

describe("Fund Transfer Validation Engine", () => {
  it("validates IFSC code format per RBI standards", () => {
    expect(isIfscValid("PRAS0001234")).toBe(true);
    expect(isIfscValid("HDFC0000456")).toBe(true);
    expect(isIfscValid("SBIN0001122")).toBe(true);

    // Invalid IFSCs
    expect(isIfscValid("PRAS1001234")).toBe(false); // 5th char must be 0
    expect(isIfscValid("PRA0001234")).toBe(false); // too short
    expect(isIfscValid("PRAS000123456")).toBe(false); // too long
    expect(isIfscValid("")).toBe(false);
  });

  it("validates Indian bank account numbers (9-18 digits)", () => {
    expect(isAccountNumberValid("123456789")).toBe(true); // 9 digits
    expect(isAccountNumberValid("98765432101234")).toBe(true); // 14 digits
    expect(isAccountNumberValid("112233445566778899")).toBe(true); // 18 digits

    // Invalid account numbers
    expect(isAccountNumberValid("12345678")).toBe(false); // 8 digits (too short)
    expect(isAccountNumberValid("1122334455667788990")).toBe(false); // 19 digits (too long)
    expect(isAccountNumberValid("1234ABCD5678")).toBe(false); // alphanumeric
    expect(isAccountNumberValid("")).toBe(false);
  });

  it("validates complete beneficiary form fields", () => {
    const valid = validateBeneficiary("Ramesh Sharma", "98765432101234", "PRAS0001234");
    expect(valid.isValid).toBe(true);
    expect(valid.errors).toEqual({});

    const invalid = validateBeneficiary("A", "123", "BADIFSC");
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.name).toBeDefined();
    expect(invalid.errors.accountNumber).toBeDefined();
    expect(invalid.errors.ifsc).toBeDefined();
  });

  it("validates transfer amounts against balance and remaining daily limit", () => {
    const balance = 50000;
    const remainingLimit = 40000;

    // Valid transfer within balance and daily limit
    expect(validateTransferAmount(15000, balance, remainingLimit).isValid).toBe(true);

    // Negative or 0 amount
    expect(validateTransferAmount(0, balance, remainingLimit).isValid).toBe(false);
    expect(validateTransferAmount(-500, balance, remainingLimit).isValid).toBe(false);

    // Exceeds available balance
    const overBalance = validateTransferAmount(60000, balance, remainingLimit);
    expect(overBalance.isValid).toBe(false);
    expect(overBalance.error).toMatch(/insufficient/i);

    // Exceeds remaining daily transfer limit
    const overDaily = validateTransferAmount(45000, balance, remainingLimit);
    expect(overDaily.isValid).toBe(false);
    expect(overDaily.error).toMatch(/exceeds remaining daily transfer limit/i);
  });

  it("computes remaining rolling 24-hour limit accurately", () => {
    const now = "2026-11-15T12:00:00Z";
    const pastTransfers = [
      { amount: 30000, createdAt: "2026-11-15T08:00:00Z" }, // 4h ago (within window)
      { amount: 25000, createdAt: "2026-11-14T14:00:00Z" }, // 22h ago (within window)
      { amount: 40000, createdAt: "2026-11-13T10:00:00Z" }, // 50h ago (outside window)
    ];

    // Total in window = 30,000 + 25,000 = 55,000
    // Remaining = 100,000 - 55,000 = 45,000
    const remaining = calculateRemainingDailyLimit(pastTransfers, now);
    expect(remaining).toBe(45000);
  });

  it("defines standard demo OTP as 123456 and daily limit as 1,00,000", () => {
    expect(DEMO_OTP).toBe("123456");
    expect(DAILY_TRANSFER_LIMIT).toBe(100000);
  });
});
