import { calculateEmi, maxPrincipalForEmi } from './emi.js';
import type { DemoUser, Product } from './types.js';
import { formatINR, formatINRCompact } from '../utils/format.js';

export interface EligibilityCheckItem {
  id: string;
  label: string;
  pass: boolean;
  detail: string;
  fix: string;
}

export interface LoanEligibilityResult {
  result: 'eligible' | 'not_eligible' | 'already_holds';
  checks: EligibilityCheckItem[];
  maxAmount: number;
  indicativeRate: number;
  estimatedEmi: number;
}

export function getIndicativeRate(baseRate: number, creditScore: number | null, coApplicantAssumed?: boolean): number {
  if (coApplicantAssumed) {
    return Number(baseRate.toFixed(2));
  }
  let adjustment = 1.0;
  if (creditScore !== null) {
    if (creditScore >= 780) adjustment = 0;
    else if (creditScore >= 720) adjustment = 0.5;
    else if (creditScore >= 680) adjustment = 1.0;
  }
  return Number((baseRate + adjustment).toFixed(2));
}

export function checkLoanEligibility(user: DemoUser, loan: Product): LoanEligibilityResult {
  const rules = loan.eligibility;
  const baseRate = loan.sortRate ?? 0;
  const indicativeRate = getIndicativeRate(baseRate, user.creditScore, rules?.coApplicantAssumed);

  if (!rules) {
    return {
      result: user.holdings[loan.id] ? 'already_holds' : 'eligible',
      checks: [],
      maxAmount: loan.maxLoanAmount ?? loan.sortLimit ?? 0,
      indicativeRate,
      estimatedEmi: 0,
    };
  }

  const checks: EligibilityCheckItem[] = [];

  // 1. KYC verified
  const kycPass = user.kyc === 'Verified';
  checks.push({
    id: 'kyc',
    label: 'KYC verification',
    pass: kycPass,
    detail: kycPass ? 'KYC Verified' : 'KYC is Pending',
    fix: kycPass ? '' : 'Complete your KYC verification to apply for loans.',
  });

  // 2. Minimum age
  const minAgePass = user.age >= rules.minAge;
  checks.push({
    id: 'min_age',
    label: 'Minimum age',
    pass: minAgePass,
    detail: `Age ${user.age} (minimum ${rules.minAge} years)`,
    fix: minAgePass ? '' : 'Not available for this age',
  });

  // 3. Age at loan maturity
  const ageAtMaturity = user.age + rules.tenureMonths / 12;
  const maxAgePass = ageAtMaturity <= rules.maxAgeAtMaturity;
  checks.push({
    id: 'age_at_maturity',
    label: 'Age at loan maturity',
    pass: maxAgePass,
    detail: `Age ${ageAtMaturity.toFixed(0)} at end of ${rules.tenureMonths}-month term (max ${rules.maxAgeAtMaturity})`,
    fix: maxAgePass ? '' : 'Not available for this age',
  });

  const productMax = loan.maxLoanAmount ?? loan.sortLimit ?? 0;
  let maxAmount = productMax;

  if (!rules.coApplicantAssumed) {
    // 4. Monthly income
    const incomePass = user.monthlyIncome >= rules.minMonthlyIncome;
    checks.push({
      id: 'income',
      label: 'Monthly income',
      pass: incomePass,
      detail: `Monthly income ${formatINR(user.monthlyIncome)} (min ${formatINR(rules.minMonthlyIncome)})`,
      fix: incomePass ? '' : `Monthly income must be at least ${formatINR(rules.minMonthlyIncome)}`,
    });

    // 5. Credit score
    const scorePass = user.creditScore !== null && user.creditScore >= rules.minCreditScore;
    let scoreDetail = `Credit score ${user.creditScore ?? 'N/A'} (min ${rules.minCreditScore})`;
    let scoreFix = '';
    if (user.creditScore === null) {
      scoreDetail = 'No credit history';
      scoreFix = 'Build credit history with an entry credit product before applying.';
    } else if (!scorePass) {
      scoreFix = `Raise your score by ${rules.minCreditScore - user.creditScore} points`;
    }
    checks.push({
      id: 'credit_score',
      label: 'Credit score',
      pass: scorePass,
      detail: scoreDetail,
      fix: scoreFix,
    });

    // 6. Repayment burden (50% rule)
    const maxTotalEmi = user.monthlyIncome * 0.5;
    const remainingEmiCapacity = Math.max(0, maxTotalEmi - user.existingEmi);
    const capacityPrincipal = maxPrincipalForEmi(remainingEmiCapacity, indicativeRate, rules.tenureMonths);
    const burdenPass =
      user.monthlyIncome > 0 && remainingEmiCapacity > 0 && capacityPrincipal >= rules.minLoanAmount;

    const minLoanEmi = calculateEmi(rules.minLoanAmount, indicativeRate, rules.tenureMonths).emi;
    const neededReduction = Math.max(0, user.existingEmi + minLoanEmi - maxTotalEmi);

    let burdenDetail = `Remaining EMI capacity ${formatINR(remainingEmiCapacity)}/mo (50% limit)`;
    if (!burdenPass) {
      if (user.monthlyIncome <= 0 || remainingEmiCapacity <= 0) {
        burdenDetail = 'Existing EMIs already reach or exceed 50% of monthly income';
      } else {
        burdenDetail = `Your EMIs leave room for about ${formatINRCompact(capacityPrincipal)}, but this loan starts at ${formatINRCompact(rules.minLoanAmount)}`;
      }
    }

    checks.push({
      id: 'repayment_burden',
      label: '50% repayment burden',
      pass: burdenPass,
      detail: burdenDetail,
      fix: burdenPass
        ? ''
        : `Reduce EMIs by about ${formatINR(Math.max(1000, Math.ceil(neededReduction / 100) * 100))}/month or choose a smaller amount`,
    });

    // 7. Employment (if restricted)
    if (rules.allowedEmployment && rules.allowedEmployment.length > 0) {
      const empPass = rules.allowedEmployment.includes(user.employment);
      checks.push({
        id: 'employment',
        label: 'Employment type',
        pass: empPass,
        detail: `${user.employment} (allowed: ${rules.allowedEmployment.join(', ')})`,
        fix: empPass ? '' : `Available only for ${rules.allowedEmployment.join(', ')} applicants`,
      });
    }

    const incomeCap = rules.incomeMultiple * user.monthlyIncome;
    const rawMax = Math.min(productMax, incomeCap, capacityPrincipal);
    maxAmount = Math.max(0, Math.floor(rawMax / 100) * 100);
  }

  const holding = user.holdings[loan.id];
  if (holding === 'Active' || holding === 'Pending') {
    const estimatedEmi = calculateEmi(Math.min(maxAmount || rules.minLoanAmount, productMax), indicativeRate, rules.tenureMonths).emi;
    return {
      result: 'already_holds',
      checks,
      maxAmount,
      indicativeRate,
      estimatedEmi,
    };
  }

  const allPassed = checks.every((c) => c.pass);
  const effectiveMax = allPassed ? maxAmount : 0;
  const estimatedEmi = effectiveMax > 0 ? calculateEmi(effectiveMax, indicativeRate, rules.tenureMonths).emi : 0;

  return {
    result: allPassed ? 'eligible' : 'not_eligible',
    checks,
    maxAmount: effectiveMax,
    indicativeRate,
    estimatedEmi,
  };
}
