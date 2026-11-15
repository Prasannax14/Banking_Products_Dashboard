import { describe, it, expect } from "vitest";
import {
  generateAmortizationSchedule,
  generateAmortizationCsv,
} from "./amortization.js";

describe("Phase 12: Pure Amortization and Prepayment Engine", () => {
  it("computes known baseline values for 10,00,000 at 8% for 120 months", () => {
    const result = generateAmortizationSchedule(1000000, 8.0, 120);

    expect(result.schedule.length).toBe(120);
    expect(result.baselineSchedule.length).toBe(120);
    expect(result.effectiveTenureMonths).toBe(120);
    expect(result.monthsSaved).toBe(0);
    expect(result.interestSaved).toBe(0);

    // Initial month check
    const m1 = result.schedule[0]!;
    expect(m1.month).toBe(1);
    expect(m1.payment).toBe(12133); // reducing balance EMI for 10L at 8%
    expect(m1.interestPaid).toBe(6667); // 10,00,000 * 0.08 / 12
    expect(m1.principalPaid).toBe(5466);
    expect(m1.remainingBalance).toBe(994534);

    // Final month terminates at 0 balance
    const m120 = result.schedule[119]!;
    expect(m120.month).toBe(120);
    expect(m120.remainingBalance).toBe(0);

    // Total baseline interest is ~4.56 lakh
    expect(result.baselineTotalInterest).toBeGreaterThan(450000);
    expect(result.baselineTotalInterest).toBeLessThan(460000);
    expect(result.actualTotalInterest).toBe(result.baselineTotalInterest);
  });

  it("reduces months and saves interest when adding 5,000 extra monthly payment", () => {
    const baseline = generateAmortizationSchedule(1000000, 8.0, 120);
    const accelerated = generateAmortizationSchedule(1000000, 8.0, 120, {
      extraMonthly: 5000,
    });

    expect(accelerated.effectiveTenureMonths).toBeLessThan(120);
    expect(accelerated.monthsSaved).toBeGreaterThan(20);
    expect(accelerated.interestSaved).toBeGreaterThan(100000);
    expect(accelerated.actualTotalInterest).toBeLessThan(baseline.baselineTotalInterest);
    expect(accelerated.schedule[accelerated.schedule.length - 1]!.remainingBalance).toBe(0);
  });

  it("reduces total interest when adding a lump sum payment in month 12", () => {
    const baseline = generateAmortizationSchedule(1000000, 8.0, 120);
    const withLumpSum = generateAmortizationSchedule(1000000, 8.0, 120, {
      lumpSums: [{ month: 12, amount: 200000 }],
    });

    expect(withLumpSum.effectiveTenureMonths).toBeLessThan(120);
    expect(withLumpSum.monthsSaved).toBeGreaterThan(25);
    expect(withLumpSum.interestSaved).toBeGreaterThan(120000);
    expect(withLumpSum.actualTotalInterest).toBeLessThan(baseline.baselineTotalInterest);

    // Check month 12 row includes the lump sum principal
    const m12 = withLumpSum.schedule[11]!;
    expect(m12.month).toBe(12);
    expect(m12.principalPaid).toBeGreaterThan(200000);
  });

  it("handles zero interest rate correctly", () => {
    const result = generateAmortizationSchedule(120000, 0, 12);
    expect(result.schedule.length).toBe(12);
    expect(result.baselineTotalInterest).toBe(0);
    expect(result.actualTotalInterest).toBe(0);
    expect(result.schedule[0]!.payment).toBe(10000);
    expect(result.schedule[0]!.interestPaid).toBe(0);
    expect(result.schedule[11]!.remainingBalance).toBe(0);
  });

  it("handles zero principal cleanly", () => {
    const result = generateAmortizationSchedule(0, 8.5, 60);
    expect(result.schedule.length).toBe(0);
    expect(result.baselineTotalInterest).toBe(0);
    expect(result.interestSaved).toBe(0);
  });

  it("caps extra payment and terminates cleanly at 0 balance when extra exceeds remaining balance", () => {
    // Huge lump sum in month 2 that exceeds balance
    const result = generateAmortizationSchedule(100000, 7.5, 36, {
      lumpSums: [{ month: 2, amount: 500000 }],
    });

    // Schedule should terminate in month 2 with balance 0
    expect(result.schedule.length).toBe(2);
    expect(result.schedule[1]!.remainingBalance).toBe(0);
    expect(result.monthsSaved).toBe(34);
    expect(result.interestSaved).toBeGreaterThan(0);
  });

  it("generates and properly formats CSV export with escaped strings", () => {
    const result = generateAmortizationSchedule(500000, 8.5, 24);
    const csv = generateAmortizationCsv(result, 'Home "Special" Loan');

    expect(csv).toContain('Prasanna Bank - Amortization Schedule for Home ""Special"" Loan');
    expect(csv).toContain('"Month","Payment (INR)","Principal (INR)","Interest (INR)","Remaining Balance (INR)","Cumulative Interest (INR)"');
    expect(csv).toContain("1,");
    expect(csv).toContain(",0,"); // ends at 0 balance in final row
  });
});
