import { checkLoanEligibility, type LoanEligibilityResult } from './eligibility.js';
import type { DemoUser, Product } from './types.js';

export interface ScoreSimInputs {
  cardPaydownAmount: number;
  emiReductionAmount: number;
  missedPayment: boolean;
  hardInquiries: number;
}

export interface ScoreSimResult {
  baseScore: number;
  simulatedScore: number;
  delta: number;
  utilisationBefore: number;
  utilisationAfter: number;
  utilisationBandBefore: '0-30%' | '31-50%' | '51-75%' | '76%+';
  utilisationBandAfter: '0-30%' | '31-50%' | '51-75%' | '76%+';
  simulatedUser: DemoUser;
  loanEligibility: Array<{ loan: Product; before: LoanEligibilityResult; after: LoanEligibilityResult }>;
}

export function getUtilisationBand(pct: number): '0-30%' | '31-50%' | '51-75%' | '76%+' {
  if (pct <= 30) return '0-30%';
  if (pct <= 50) return '31-50%';
  if (pct <= 75) return '51-75%';
  return '76%+';
}

function bandPoints(band: '0-30%' | '31-50%' | '51-75%' | '76%+'): number {
  switch (band) {
    case '0-30%':
      return 20;
    case '31-50%':
      return 5;
    case '51-75%':
      return -15;
    case '76%+':
      return -35;
  }
}

export function simulateCreditScore(
  user: DemoUser,
  products: Product[],
  inputs: ScoreSimInputs
): ScoreSimResult {
  const baseScore = user.creditScore ?? 650;
  const limit = user.accounts.creditLimit ?? 0;
  const usedBefore = user.accounts.creditUsed ?? 0;
  const usedAfter = Math.max(0, usedBefore - Math.max(0, inputs.cardPaydownAmount));

  const utilisationBefore = limit > 0 ? Math.round((usedBefore / limit) * 100) : 0;
  const utilisationAfter = limit > 0 ? Math.round((usedAfter / limit) * 100) : 0;

  const bandBefore = getUtilisationBand(utilisationBefore);
  const bandAfter = getUtilisationBand(utilisationAfter);

  let rawDelta = 0;
  if (limit > 0) {
    rawDelta += bandPoints(bandAfter) - bandPoints(bandBefore);
    if (inputs.cardPaydownAmount > 0 && bandAfter === bandBefore) {
      rawDelta += Math.min(10, Math.round(inputs.cardPaydownAmount / 25000));
    }
  }

  if (inputs.emiReductionAmount > 0) {
    rawDelta += Math.min(18, Math.round(inputs.emiReductionAmount / 5000) * 3);
  }

  if (inputs.missedPayment) {
    rawDelta -= 45;
  }

  if (inputs.hardInquiries > 0) {
    rawDelta -= Math.min(24, inputs.hardInquiries * 6);
  }

  // Bounded +/-60
  const boundedDelta = Math.max(-60, Math.min(60, rawDelta));
  const simulatedScore = Math.max(300, Math.min(900, baseScore + boundedDelta));
  const delta = simulatedScore - baseScore;

  const simulatedUser: DemoUser = {
    ...user,
    creditScore: simulatedScore,
    existingEmi: Math.max(0, user.existingEmi - Math.max(0, inputs.emiReductionAmount)),
    accounts: {
      ...user.accounts,
      creditUsed: limit > 0 ? usedAfter : user.accounts.creditUsed,
    },
  };

  const loans = products.filter((p) => p.category === 'loans');
  const loanEligibility = loans.map((loan) => ({
    loan,
    before: checkLoanEligibility(user, loan),
    after: checkLoanEligibility(simulatedUser, loan),
  }));

  return {
    baseScore,
    simulatedScore,
    delta,
    utilisationBefore,
    utilisationAfter,
    utilisationBandBefore: bandBefore,
    utilisationBandAfter: bandAfter,
    simulatedUser,
    loanEligibility,
  };
}
