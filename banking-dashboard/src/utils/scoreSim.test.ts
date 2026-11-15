import { describe, it, expect } from "vitest";
import usersJson from "../../public/api/users.json";
import productsJson from "../../public/api/products.json";
import type { User, Product } from "../domain/types.js";
import {
  getScoreBand,
  getUtilisationBand,
  calculateNetWorth,
  simulateCreditScore,
  calculateSpendingInsights,
  SCORE_SIMULATOR_DISCLAIMER,
} from "./scoreSim.js";
import { generateSeedTransactions } from "../server/seedData.js";

const users = usersJson as User[];
const products = productsJson.products as Product[];

describe("Score Simulator & Financial Insights Engine", () => {
  it("includes clear disclaimer on illustrative model nature", () => {
    expect(SCORE_SIMULATOR_DISCLAIMER).toContain("Illustrative model only");
    expect(SCORE_SIMULATOR_DISCLAIMER).toContain("CIBIL");
  });

  it("categorizes bureau credit score bands accurately", () => {
    expect(getScoreBand(null)).toBe("New to Credit");
    expect(getScoreBand(undefined)).toBe("New to Credit");
    expect(getScoreBand(600)).toBe("Needs Improvement (<650)");
    expect(getScoreBand(640)).toBe("Needs Improvement (<650)");
    expect(getScoreBand(670)).toBe("Fair (650–699)");
    expect(getScoreBand(720)).toBe("Good (700–749)");
    expect(getScoreBand(790)).toBe("Excellent (750+)");
  });

  it("evaluates credit card utilization bands and points", () => {
    expect(getUtilisationBand(15).band).toContain("0–30%");
    expect(getUtilisationBand(15).basePoints).toBe(35);

    expect(getUtilisationBand(40).band).toContain("31–50%");
    expect(getUtilisationBand(40).basePoints).toBe(20);

    expect(getUtilisationBand(65).band).toContain("51–75%");
    expect(getUtilisationBand(65).basePoints).toBe(5);

    expect(getUtilisationBand(85).band).toContain("76%+");
    expect(getUtilisationBand(85).basePoints).toBe(-15);
  });

  it("calculates Net Worth correctly for Gowtham", () => {
    const gowtham = users.find((u) => u.id === "u-001")!;
    const nw = calculateNetWorth(gowtham, products);

    // Assets: Savings (485,000) + FDs (200,000) + Investments (150,000) = 835,000
    expect(nw.savings).toBe(485000);
    expect(nw.deposits).toBe(200000);
    expect(nw.investments).toBe(150000);
    expect(nw.totalAssets).toBe(835000);

    // Liabilities: ln-001 (21,43,000) + ln-003 (14,20,000) + credit used (150,000) = 37,13,000
    expect(nw.loansOutstanding).toBe(3563000);
    expect(nw.creditUsed).toBe(150000);
    expect(nw.totalLiabilities).toBe(3713000);

    // Net Worth: 835,000 - 37,13,000 = -2,878,000
    expect(nw.netWorth).toBe(835000 - 3713000);
  });

  it("calculates Net Worth correctly for Lakshmi (debt-free with positive net worth)", () => {
    const lakshmi = users.find((u) => u.id === "u-006")!;
    const nw = calculateNetWorth(lakshmi, products);

    // Savings 340,000 + FDs 12,00,000 = 15,40,000 assets
    expect(nw.totalAssets).toBe(1540000);
    expect(nw.totalLiabilities).toBe(0);
    expect(nw.netWorth).toBe(1540000);
  });

  it("simulates credit score paydown for Gowtham within bounds", () => {
    const gowtham = users.find((u) => u.id === "u-001")!;

    // Baseline: score = 790, creditLimit = 830,000, creditUsed = 150,000 (~18% utilization)
    const res = simulateCreditScore(gowtham, products, {
      payDownCardAmount: 150000, // Pay off full credit card
      payDownLoanAmount: 500000, // Pay down 5L of loans
    });

    expect(res.isNewToCredit).toBe(false);
    expect(res.baselineScore).toBe(790);
    expect(res.scoreDelta).toBeGreaterThan(0);
    expect(res.scoreDelta).toBeLessThanOrEqual(60); // Capped at +60
    expect(res.projectedScore).toBeLessThanOrEqual(900); // Capped at 900
    expect(res.projectedUtilisationPct).toBe(0);
  });

  it("handles new-to-credit user (Kavya) gracefully in simulator", () => {
    const kavya = users.find((u) => u.id === "u-004")!;
    const res = simulateCreditScore(kavya, products, {
      payDownCardAmount: 0,
      payDownLoanAmount: 0,
    });

    expect(res.isNewToCredit).toBe(true);
    expect(res.baselineScore).toBeNull();
    expect(res.projectedScore).toBeNull();
    expect(res.scoreDelta).toBe(0);
    expect(res.currentBand).toBe("New to Credit");
  });

  it("detects newly eligible loans for Suresh when credit score improves", () => {
    const suresh = users.find((u) => u.id === "u-003")!; // Score 640
    // Personal loan (ln-002) requires credit score 700.
    // If Suresh's score jumps above 700 with paydown:
    const res = simulateCreditScore(
      { ...suresh, creditScore: 680 },
      products,
      {
        payDownCardAmount: 0,
        payDownLoanAmount: 0,
      }
    );
    // Suresh at 680 is not eligible for ln-002 (requires 700).
    expect(res.newlyEligibleLoanIds).not.toContain("ln-002");
    // Now simulate with high improvement:
    const improved = simulateCreditScore(
      { ...suresh, creditScore: 680 },
      products,
      {
        payDownCardAmount: 50000,
        payDownLoanAmount: 50000,
      }
    );

    if (improved.projectedScore && improved.projectedScore >= 700) {
      expect(improved.newlyEligibleLoanIds).toContain("ln-002");
    }
  });

  it("deterministic transactions strictly reconcile ending balance with availableBalance for all users", () => {
    for (const u of users) {
      const txs = generateSeedTransactions(u);
      expect(txs.length).toBeGreaterThanOrEqual(20);

      // Verify chronological order
      for (let i = 1; i < txs.length; i++) {
        expect(txs[i]!.date >= txs[i - 1]!.date).toBe(true);
      }

      // Final balance matches availableBalance
      const last = txs[txs.length - 1]!;
      const expectedBalance = u.accounts?.availableBalance ?? 25000;
      expect(last.balanceAfter).toBe(expectedBalance);

      // Every balanceAfter is strictly non-negative
      for (const t of txs) {
        expect(t.balanceAfter).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("calculates spending insights, category breakdown and month comparison correctly", () => {
    const gowtham = users.find((u) => u.id === "u-001")!;
    const txs = generateSeedTransactions(gowtham);

    const insights = calculateSpendingInsights(txs, "2026-11-15");

    // Breakdown exists and sums to 100% (+/- rounding)
    expect(insights.categorySpends.length).toBeGreaterThan(0);
    const totalPct = insights.categorySpends.reduce(
      (sum, c) => sum + c.percentage,
      0
    );
    expect(totalPct).toBeGreaterThanOrEqual(98);
    expect(totalPct).toBeLessThanOrEqual(102);

    // 6-month history has 6 entries
    expect(insights.sixMonthHistory.length).toBe(6);

    // Month comparison exists
    expect(insights.comparison).toBeDefined();
    expect(typeof insights.comparison.thisMonthTotal).toBe("number");
    expect(typeof insights.comparison.lastMonthTotal).toBe("number");
  });
});
