export interface EmiResult {
  emi: number;
  totalPayable: number;
  totalInterest: number;
}

export function calculateEmi(principal: number, annualRatePct: number, months: number): EmiResult {
  if (principal <= 0 || months <= 0) {
    return { emi: 0, totalPayable: 0, totalInterest: 0 };
  }
  if (annualRatePct <= 0) {
    const emi = Math.round(principal / months);
    const totalPayable = emi * months;
    return {
      emi,
      totalPayable,
      totalInterest: Math.max(0, totalPayable - Math.round(principal)),
    };
  }
  const r = annualRatePct / 12 / 100;
  const factor = Math.pow(1 + r, months);
  const rawEmi = (principal * r * factor) / (factor - 1);
  const emi = Math.round(rawEmi);
  const totalPayable = emi * months;
  const totalInterest = Math.max(0, totalPayable - Math.round(principal));
  return { emi, totalPayable, totalInterest };
}

export function maxPrincipalForEmi(maxMonthlyEmi: number, annualRatePct: number, months: number): number {
  if (maxMonthlyEmi <= 0 || months <= 0) {
    return 0;
  }
  if (annualRatePct <= 0) {
    return maxMonthlyEmi * months;
  }
  const r = annualRatePct / 12 / 100;
  const factor = Math.pow(1 + r, months);
  return (maxMonthlyEmi * (factor - 1)) / (r * factor);
}
