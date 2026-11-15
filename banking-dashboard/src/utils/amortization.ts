/**
 * Pure loan amortization and prepayment simulation logic.
 * Zero external dependencies. Money values stored as integers.
 */

export interface LumpSum {
  month: number;
  amount: number;
}

export interface AmortizationOptions {
  extraMonthly?: number;
  lumpSums?: LumpSum[];
}

export interface AmortizationRow {
  month: number;
  payment: number;
  principalPaid: number;
  interestPaid: number;
  remainingBalance: number;
  totalInterestSoFar: number;
}

export interface AmortizationResult {
  schedule: AmortizationRow[];
  baselineSchedule: AmortizationRow[];
  baselineTotalInterest: number;
  actualTotalInterest: number;
  interestSaved: number;
  monthsSaved: number;
  effectiveTenureMonths: number;
}

/**
 * Generate full reducing-balance amortization schedules for both
 * baseline terms and accelerated prepayment scenarios.
 */
export function generateAmortizationSchedule(
  principal: number,
  annualRatePct: number,
  months: number,
  options: AmortizationOptions = {}
): AmortizationResult {
  const p = Math.max(0, Math.round(principal));
  const n = Math.max(1, Math.round(months));
  const ratePct = Math.max(0, annualRatePct);
  const extraMonthly = Math.max(0, Math.round(options.extraMonthly ?? 0));
  const lumpSums = options.lumpSums ?? [];

  if (p === 0) {
    return {
      schedule: [],
      baselineSchedule: [],
      baselineTotalInterest: 0,
      actualTotalInterest: 0,
      interestSaved: 0,
      monthsSaved: 0,
      effectiveTenureMonths: 0,
    };
  }

  const monthlyRate = ratePct / 12 / 100;

  // 1. Compute baseline monthly EMI
  let baselineEmi = 0;
  if (monthlyRate === 0) {
    baselineEmi = Math.round(p / n);
  } else {
    const factor = Math.pow(1 + monthlyRate, n);
    baselineEmi = Math.round((p * monthlyRate * factor) / (factor - 1));
  }

  // 2. Generate baseline schedule
  const baselineSchedule: AmortizationRow[] = [];
  let baseBalance = p;
  let baseTotalInterest = 0;

  for (let m = 1; m <= n && baseBalance > 0; m++) {
    const interest = monthlyRate === 0 ? 0 : Math.round(baseBalance * monthlyRate);
    let principalPaid = baselineEmi - interest;

    if (principalPaid >= baseBalance || m === n) {
      principalPaid = baseBalance;
      const payment = principalPaid + interest;
      baseTotalInterest += interest;
      baseBalance = 0;
      baselineSchedule.push({
        month: m,
        payment,
        principalPaid,
        interestPaid: interest,
        remainingBalance: 0,
        totalInterestSoFar: baseTotalInterest,
      });
      break;
    }

    baseBalance -= principalPaid;
    baseTotalInterest += interest;
    baselineSchedule.push({
      month: m,
      payment: baselineEmi,
      principalPaid,
      interestPaid: interest,
      remainingBalance: baseBalance,
      totalInterestSoFar: baseTotalInterest,
    });
  }

  // 3. Generate accelerated schedule with extra payments
  const schedule: AmortizationRow[] = [];
  let accelBalance = p;
  let accelTotalInterest = 0;

  for (let m = 1; m <= n && accelBalance > 0; m++) {
    const interest = monthlyRate === 0 ? 0 : Math.round(accelBalance * monthlyRate);
    const standardPrincipal = Math.max(0, baselineEmi - interest);

    // Sum any lump sums falling in month m
    const lumpSumAmount = lumpSums
      .filter((l) => l.month === m)
      .reduce((sum, l) => sum + Math.max(0, Math.round(l.amount)), 0);

    const totalPrincipalTarget = standardPrincipal + extraMonthly + lumpSumAmount;

    if (totalPrincipalTarget >= accelBalance || m === n) {
      const finalPrincipal = accelBalance;
      const finalPayment = finalPrincipal + interest;
      accelTotalInterest += interest;
      accelBalance = 0;
      schedule.push({
        month: m,
        payment: finalPayment,
        principalPaid: finalPrincipal,
        interestPaid: interest,
        remainingBalance: 0,
        totalInterestSoFar: accelTotalInterest,
      });
      break;
    }

    accelBalance -= totalPrincipalTarget;
    accelTotalInterest += interest;
    schedule.push({
      month: m,
      payment: totalPrincipalTarget + interest,
      principalPaid: totalPrincipalTarget,
      interestPaid: interest,
      remainingBalance: accelBalance,
      totalInterestSoFar: accelTotalInterest,
    });
  }

  const interestSaved = Math.max(0, baseTotalInterest - accelTotalInterest);
  const monthsSaved = Math.max(0, baselineSchedule.length - schedule.length);

  return {
    schedule,
    baselineSchedule,
    baselineTotalInterest: baseTotalInterest,
    actualTotalInterest: accelTotalInterest,
    interestSaved,
    monthsSaved,
    effectiveTenureMonths: schedule.length,
  };
}

/**
 * Client-side CSV generator for loan amortization schedule.
 * Properly handles quotation escaping and headers.
 */
export function generateAmortizationCsv(
  result: AmortizationResult,
  productName: string = "Loan"
): string {
  const cleanTitle = productName.replace(/"/g, '""');
  const lines: string[] = [
    `"Prasanna Bank - Amortization Schedule for ${cleanTitle}"`,
    `"Total Principal","${result.schedule[0]?.payment ? result.schedule[0].remainingBalance + result.schedule[0].principalPaid : 0}"`,
    `"Baseline Total Interest","${result.baselineTotalInterest}"`,
    `"Accelerated Total Interest","${result.actualTotalInterest}"`,
    `"Total Interest Saved","${result.interestSaved}"`,
    `"Months Saved","${result.monthsSaved}"`,
    "",
    '"Month","Payment (INR)","Principal (INR)","Interest (INR)","Remaining Balance (INR)","Cumulative Interest (INR)"',
  ];

  for (const row of result.schedule) {
    lines.push(
      `${row.month},${row.payment},${row.principalPaid},${row.interestPaid},${row.remainingBalance},${row.totalInterestSoFar}`
    );
  }

  return lines.join("\r\n");
}
