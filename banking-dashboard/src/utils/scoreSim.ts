import type {
  User,
  Product,
  Transaction,
  NetWorthSummary,
  ScoreSimulationResult,
  SpendingInsights,
  CategorySpend,
  MonthlyIncomeSpend,
} from "../domain/types.js";
import { checkLoanEligibility } from "./loanEligibility.js";

export const SCORE_SIMULATOR_DISCLAIMER =
  "Illustrative model only. Actual credit scores are computed by authorized credit bureaus (CIBIL, Experian, CRIF, Equifax) using multi-factor proprietary algorithms.";

/**
 * Categorize credit score into standard Indian bureau bands.
 */
export function getScoreBand(score: number | null | undefined): string {
  if (score === null || score === undefined) return "New to Credit";
  if (score >= 750) return "Excellent (750+)";
  if (score >= 700) return "Good (700–749)";
  if (score >= 650) return "Fair (650–699)";
  return "Needs Improvement (<650)";
}

/**
 * Determine credit utilization band and base credit impact points.
 */
export function getUtilisationBand(pct: number): {
  band: string;
  basePoints: number;
} {
  if (pct <= 30) {
    return { band: "0–30% (Optimal)", basePoints: 35 };
  }
  if (pct <= 50) {
    return { band: "31–50% (Manageable)", basePoints: 20 };
  }
  if (pct <= 75) {
    return { band: "51–75% (Elevated)", basePoints: 5 };
  }
  return { band: "76%+ (High Risk)", basePoints: -15 };
}

/**
 * Calculate user Net Worth:
 * Total Assets (Savings + Fixed Deposits + Investments)
 * minus Total Liabilities (Outstanding Loans + Credit Used).
 */
export function calculateNetWorth(
  user: User,
  products: Product[]
): NetWorthSummary {
  const savings = user.accounts?.availableBalance ?? 0;
  const deposits = user.accounts?.fixedDeposits ?? 0;
  const investments = user.accounts?.investments ?? 0;
  const totalAssets = savings + deposits + investments;

  // Active loans outstanding
  const activeLoans = products.filter(
    (p) => p.category === "loan" && user.holdings?.[p.id] === "Active"
  );
  const loansOutstanding = activeLoans.reduce((sum, p) => {
    return sum + (p.outstandingAmount ?? 0);
  }, 0);

  const creditUsed = user.accounts?.creditUsed ?? 0;
  const totalLiabilities = loansOutstanding + creditUsed;
  const netWorth = totalAssets - totalLiabilities;

  return {
    savings,
    deposits,
    investments,
    totalAssets,
    loansOutstanding,
    creditUsed,
    totalLiabilities,
    netWorth,
  };
}

export interface SimulateOptions {
  payDownCardAmount: number;
  payDownLoanAmount: number;
}

/**
 * Pure credit score simulator.
 * Models credit score shifts under card paydown and loan debt reduction.
 * Cap score changes at +/-60 points.
 * Unlocks newly eligible loans by evaluating checkLoanEligibility on simulated user.
 */
export function simulateCreditScore(
  user: User,
  products: Product[],
  options: SimulateOptions
): ScoreSimulationResult {
  const isNewToCredit = user.creditScore === null || user.creditScore === undefined;

  const creditLimit = user.accounts?.creditLimit ?? 0;
  const currentCreditUsed = user.accounts?.creditUsed ?? 0;

  // Clamp paydown amounts to actual debt
  const cardPaydown = Math.max(
    0,
    Math.min(currentCreditUsed, options.payDownCardAmount || 0)
  );

  const activeLoans = products.filter(
    (p) => p.category === "loan" && user.holdings?.[p.id] === "Active"
  );
  const totalLoanOutstanding = activeLoans.reduce(
    (sum, p) => sum + (p.outstandingAmount ?? 0),
    0
  );
  const loanPaydown = Math.max(
    0,
    Math.min(totalLoanOutstanding, options.payDownLoanAmount || 0)
  );

  const projectedCreditUsed = Math.max(0, currentCreditUsed - cardPaydown);

  const currentUtilisationPct =
    creditLimit > 0 ? (currentCreditUsed / creditLimit) * 100 : 0;
  const projectedUtilisationPct =
    creditLimit > 0 ? (projectedCreditUsed / creditLimit) * 100 : 0;

  if (isNewToCredit) {
    return {
      baselineScore: null,
      projectedScore: null,
      scoreDelta: 0,
      currentBand: "New to Credit",
      projectedBand: "New to Credit",
      currentUtilisationPct: 0,
      projectedUtilisationPct: 0,
      newlyEligibleLoanIds: [],
      isNewToCredit: true,
      notes: [
        "No historical credit bureau data on file.",
        "Apply for a secured credit card or education loan to start building your score.",
      ],
    };
  }

  const baselineScore = user.creditScore!;
  const currentBandInfo = getUtilisationBand(currentUtilisationPct);
  const projectedBandInfo = getUtilisationBand(projectedUtilisationPct);

  // Band transition points
  const bandShiftPoints = projectedBandInfo.basePoints - currentBandInfo.basePoints;

  // Continuous utilization improvement factor
  const utilReduction = Math.max(0, currentUtilisationPct - projectedUtilisationPct);
  const cardContinuousPoints = Math.round((utilReduction / 100) * 20);
  const cardDelta = bandShiftPoints + cardContinuousPoints;

  // Loan paydown factor (proportion of outstanding retired)
  const loanPaydownRatio =
    totalLoanOutstanding > 0 ? loanPaydown / totalLoanOutstanding : 0;
  const loanDelta = Math.round(loanPaydownRatio * 25);

  let rawDelta = cardDelta + loanDelta;
  // Cap at +/- 60 points
  const scoreDelta = Math.max(-60, Math.min(60, rawDelta));
  const projectedScore = Math.max(300, Math.min(900, baselineScore + scoreDelta));

  const currentBand = getScoreBand(baselineScore);
  const projectedBand = getScoreBand(projectedScore);

  // Check newly eligible loans
  const simulatedUser: User = {
    ...user,
    creditScore: projectedScore,
    accounts: user.accounts
      ? {
          ...user.accounts,
          creditUsed: projectedCreditUsed,
        }
      : undefined,
  };

  const newlyEligibleLoanIds: string[] = [];
  const loanProducts = products.filter(
    (p) => p.category === "loan" && user.holdings?.[p.id] !== "Active"
  );

  for (const loan of loanProducts) {
    const userHolding = user.holdings?.[loan.id];
    const baseResult = checkLoanEligibility(user, loan, userHolding);
    const projectedResult = checkLoanEligibility(simulatedUser, loan, userHolding);

    if (baseResult.result !== "eligible" && projectedResult.result === "eligible") {
      newlyEligibleLoanIds.push(loan.id);
    }
  }

  const notes: string[] = [];
  if (scoreDelta > 0) {
    notes.push(`Projected score increase of +${scoreDelta} points.`);
    if (projectedBand !== currentBand) {
      notes.push(`Score tier advances from ${currentBand} to ${projectedBand}!`);
    }
  } else {
    notes.push("Adjust sliders to model debt paydown and observe score impact.");
  }

  if (newlyEligibleLoanIds.length > 0) {
    notes.push(
      `Unlocks eligibility for ${newlyEligibleLoanIds.length} loan product(s)!`
    );
  }

  return {
    baselineScore,
    projectedScore,
    scoreDelta,
    currentBand,
    projectedBand,
    currentUtilisationPct: Math.round(currentUtilisationPct),
    projectedUtilisationPct: Math.round(projectedUtilisationPct),
    newlyEligibleLoanIds,
    isNewToCredit: false,
    notes,
  };
}

const CATEGORY_COLORS: Record<string, string> = {
  Food: "#00D4B2", // Teal
  Groceries: "#00875A", // Emerald
  Transport: "#38BDF8", // Sky blue
  Bills: "#F59E0B", // Amber
  Shopping: "#A78BFA", // Violet
  Health: "#EC4899", // Rose
  Travel: "#6366F1", // Indigo
  EMI: "#DC2626", // Crimson
  Transfer: "#6B7280", // Slate
};

/**
 * Pure spending insights engine:
 * - This month vs last month comparison
 * - Category spending breakdown with percentages
 * - 6-month historical income vs spend aggregation
 */
export function calculateSpendingInsights(
  transactions: Transaction[],
  referenceDateStr: string = "2026-11-15"
): SpendingInsights {
  const debits = transactions.filter((t) => t.type === "debit");

  // Determine current and previous month from reference date (default 2026-11)
  const [refYearStr, refMonthStr] = referenceDateStr.split("-");
  const refYear = parseInt(refYearStr || "2026", 10);
  const refMonth = parseInt(refMonthStr || "11", 10);

  const thisMonthPrefix = `${refYear}-${String(refMonth).padStart(2, "0")}`;

  const lastMonthYear = refMonth === 1 ? refYear - 1 : refYear;
  const lastMonthNum = refMonth === 1 ? 12 : refMonth - 1;
  const lastMonthPrefix = `${lastMonthYear}-${String(lastMonthNum).padStart(2, "0")}`;

  const thisMonthDebits = debits.filter((t) => t.date.startsWith(thisMonthPrefix));
  const lastMonthDebits = debits.filter((t) => t.date.startsWith(lastMonthPrefix));

  const thisMonthTotal = thisMonthDebits.reduce((sum, t) => sum + t.amount, 0);
  const lastMonthTotal = lastMonthDebits.reduce((sum, t) => sum + t.amount, 0);

  const difference = thisMonthTotal - lastMonthTotal;
  const pctChange =
    lastMonthTotal > 0
      ? Math.round(((thisMonthTotal - lastMonthTotal) / lastMonthTotal) * 100 * 10) / 10
      : 0;

  const direction: "increased" | "decreased" | "flat" =
    difference > 0 ? "increased" : difference < 0 ? "decreased" : "flat";

  // Category spending breakdown across debits
  const categoryMap = new Map<string, number>();
  let totalSpendPeriod = 0;

  for (const t of debits) {
    const cat = t.category || "Other";
    categoryMap.set(cat, (categoryMap.get(cat) || 0) + t.amount);
    totalSpendPeriod += t.amount;
  }

  const categorySpends: CategorySpend[] = [];
  for (const [cat, amt] of categoryMap.entries()) {
    const percentage =
      totalSpendPeriod > 0
        ? Math.round((amt / totalSpendPeriod) * 100 * 10) / 10
        : 0;
    categorySpends.push({
      category: cat,
      amount: amt,
      percentage,
      color: CATEGORY_COLORS[cat] || "#94A3B8",
    });
  }

  categorySpends.sort((a, b) => b.amount - a.amount);

  // 6-Month Income vs Spend aggregation
  const monthLabels = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
  const sixMonthHistory: MonthlyIncomeSpend[] = [];

  for (let i = 5; i >= 0; i--) {
    let m = refMonth - i;
    let y = refYear;
    if (m <= 0) {
      m += 12;
      y -= 1;
    }
    const ym = `${y}-${String(m).padStart(2, "0")}`;
    const labelIdx = (m - 6 + 12) % 12;
    const label = monthLabels[labelIdx] || ym;

    const monthTxs = transactions.filter((t) => t.date.startsWith(ym));
    const income = monthTxs
      .filter((t) => t.type === "credit")
      .reduce((sum, t) => sum + t.amount, 0);
    const spend = monthTxs
      .filter((t) => t.type === "debit")
      .reduce((sum, t) => sum + t.amount, 0);

    sixMonthHistory.push({
      month: ym,
      monthLabel: label,
      income,
      spend,
    });
  }

  return {
    comparison: {
      thisMonthTotal,
      lastMonthTotal,
      difference,
      pctChange,
      direction,
    },
    categorySpends,
    sixMonthHistory,
    totalSpendPeriod,
  };
}
