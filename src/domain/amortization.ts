import { calculateEmi } from './emi.js';

export interface AmortizationRow {
  month: number;
  openingBalance: number;
  emiPaid: number;
  principalPaid: number;
  interestPaid: number;
  extraPaid: number;
  closingBalance: number;
}

export interface AmortizationSummary {
  schedule: AmortizationRow[];
  baseTotalInterest: number;
  totalInterest: number;
  interestSaved: number;
  monthsSaved: number;
  payoffMonths: number;
}

export function buildAmortizationSchedule(
  principal: number,
  annualRatePct: number,
  months: number,
  extraMonthly = 0,
  lumpSum = 0,
  lumpSumMonth = 12
): AmortizationSummary {
  if (principal <= 0 || months <= 0) {
    return {
      schedule: [],
      baseTotalInterest: 0,
      totalInterest: 0,
      interestSaved: 0,
      monthsSaved: 0,
      payoffMonths: 0,
    };
  }

  const base = calculateEmi(principal, annualRatePct, months);
  const r = annualRatePct / 12 / 100;
  const schedule: AmortizationRow[] = [];

  let balance = Math.round(principal);
  let totalInterest = 0;

  for (let month = 1; month <= months && balance > 0; month += 1) {
    const openingBalance = balance;
    const interestPaid = annualRatePct > 0 ? Math.round(openingBalance * r) : 0;
    const scheduledPrincipal = Math.min(openingBalance, Math.max(0, base.emi - interestPaid));
    let extraPaid = Math.max(0, Math.round(extraMonthly));
    if (lumpSum > 0 && month === lumpSumMonth) {
      extraPaid += Math.round(lumpSum);
    }

    let principalPaid = scheduledPrincipal + extraPaid;
    if (principalPaid > openingBalance) {
      principalPaid = openingBalance;
      extraPaid = Math.max(0, principalPaid - scheduledPrincipal);
    }

    // Ensure final scheduled month closes exactly to 0
    if (month === months && openingBalance - principalPaid !== 0) {
      principalPaid = openingBalance;
    }

    const closingBalance = Math.max(0, openingBalance - principalPaid);
    const emiPaid = interestPaid + principalPaid;

    totalInterest += interestPaid;
    schedule.push({
      month,
      openingBalance,
      emiPaid,
      principalPaid,
      interestPaid,
      extraPaid,
      closingBalance,
    });

    balance = closingBalance;
  }

  const payoffMonths = schedule.length;
  const baseTotalInterest = Math.max(totalInterest, base.totalInterest);
  const interestSaved = Math.max(0, baseTotalInterest - totalInterest);
  const monthsSaved = Math.max(0, months - payoffMonths);

  return {
    schedule,
    baseTotalInterest,
    totalInterest,
    interestSaved,
    monthsSaved,
    payoffMonths,
  };
}
