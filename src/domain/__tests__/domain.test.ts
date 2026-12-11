import { describe, expect, it } from 'vitest';
import { formatINR, formatINRCompact } from '../../utils/format.js';
import { addDays, formatDueRelative, formatISODate, getToday } from '../../utils/date.js';
import { calculateEmi } from '../emi.js';
import { checkLoanEligibility } from '../eligibility.js';
import { PRODUCTS, getProductById } from '../products.js';
import { DEMO_USERS, getDemoUserById } from '../users.js';
import { getProductMetrics, getUserSummary } from '../summary.js';
import { buildAmortizationSchedule } from '../amortization.js';
import { getDues } from '../dues.js';
import { simulateCreditScore } from '../scoreSim.js';
import { getRecommendations } from '../recommend.js';
import { parseUrlState, serializeUrlState } from '../urlState.js';

function mustUser(id: string) {
  const u = getDemoUserById(id);
  if (!u) throw new Error(`Missing user ${id}`);
  return u;
}

function mustProduct(id: string) {
  const p = getProductById(id);
  if (!p) throw new Error(`Missing product ${id}`);
  return p;
}

describe('formatINR', () => {
  it('formats Indian grouping and uses U+2212 for negatives', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(1248000)).toBe('₹12,48,000');
    expect(formatINR(15000000)).toBe('₹1,50,00,000');
    expect(formatINR(-2899430)).toBe('\u2212₹28,99,430');
    expect(formatINR(-2899430).startsWith('\u2212')).toBe(true);
    expect(formatINRCompact(690000)).toBe('₹6.9 lakh');
  });
});

describe('date helpers', () => {
  it('supports deterministic today override and relative due labels', () => {
    const t = getToday('2026-06-15');
    expect(formatISODate(t)).toBe('2026-06-15');
    expect(formatISODate(addDays(t, 5))).toBe('2026-06-20');
    expect(formatDueRelative(5)).toBe('in 5 days');
    expect(formatDueRelative(0)).toBe('Due today');
    expect(formatDueRelative(-6)).toBe('Overdue by 6 days');
  });
});

describe('calculateEmi', () => {
  it('computes standard EMI and handles 0% rate', () => {
    const res = calculateEmi(1000000, 8.4, 120);
    expect(res.emi).toBe(12345);
    expect(res.totalPayable).toBe(res.emi * 120);
    expect(res.totalInterest).toBe(res.totalPayable - 1000000);

    const zero = calculateEmi(120000, 0, 12);
    expect(zero.emi).toBe(10000);
    expect(zero.totalInterest).toBe(0);
  });
});

describe('checkLoanEligibility expected outcomes', () => {
  it('Gowtham: ln-001/ln-003 already_holds, ln-002 (~2.4-2.5L) & ln-005 eligible, ln-004 not_eligible', () => {
    const gowtham = mustUser('u-001');
    expect(checkLoanEligibility(gowtham, mustProduct('ln-001')).result).toBe('already_holds');
    expect(checkLoanEligibility(gowtham, mustProduct('ln-003')).result).toBe('already_holds');

    const ln002 = checkLoanEligibility(gowtham, mustProduct('ln-002'));
    expect(ln002.result).toBe('eligible');
    expect(ln002.maxAmount).toBeGreaterThanOrEqual(240000);
    expect(ln002.maxAmount).toBeLessThanOrEqual(250000);

    const ln005 = checkLoanEligibility(gowtham, mustProduct('ln-005'));
    expect(ln005.result).toBe('eligible');

    const ln004 = checkLoanEligibility(gowtham, mustProduct('ln-004'));
    expect(ln004.result).toBe('not_eligible');
    const burdenCheck = ln004.checks.find((c) => c.id === 'repayment_burden');
    expect(burdenCheck?.pass).toBe(false);
    expect(burdenCheck?.detail).toContain('6.9 lakh');
  });

  it('Imran: not eligible for any loan due to pending KYC', () => {
    const imran = mustUser('u-007');
    for (const loan of PRODUCTS.filter((p) => p.category === 'loans')) {
      const res = checkLoanEligibility(imran, loan);
      expect(res.result).toBe('not_eligible');
      expect(res.checks.find((c) => c.id === 'kyc')?.pass).toBe(false);
    }
  });

  it('Kavya: eligible only for ln-005 Education Loan', () => {
    const kavya = mustUser('u-004');
    for (const loan of PRODUCTS.filter((p) => p.category === 'loans')) {
      const res = checkLoanEligibility(kavya, loan);
      if (loan.id === 'ln-005') {
        expect(res.result).toBe('eligible');
      } else {
        expect(res.result).toBe('not_eligible');
      }
    }
  });

  it('Karthik: ln-001 already_holds, ln-004 not_eligible (repayment burden)', () => {
    const karthik = mustUser('u-005');
    expect(checkLoanEligibility(karthik, mustProduct('ln-001')).result).toBe('already_holds');
    const ln004 = checkLoanEligibility(karthik, mustProduct('ln-004'));
    expect(ln004.result).toBe('not_eligible');
    expect(ln004.checks.find((c) => c.id === 'repayment_burden')?.pass).toBe(false);
  });

  it('Lakshmi: ln-001 & ln-004 not_eligible (age at maturity), ln-002 eligible', () => {
    const lakshmi = mustUser('u-006');
    const ln001 = checkLoanEligibility(lakshmi, mustProduct('ln-001'));
    expect(ln001.result).toBe('not_eligible');
    expect(ln001.checks.find((c) => c.id === 'age_at_maturity')?.pass).toBe(false);

    const ln004 = checkLoanEligibility(lakshmi, mustProduct('ln-004'));
    expect(ln004.result).toBe('not_eligible');
    expect(ln004.checks.find((c) => c.id === 'age_at_maturity')?.pass).toBe(false);

    expect(checkLoanEligibility(lakshmi, mustProduct('ln-002')).result).toBe('eligible');
  });

  it('Suresh: not eligible for any loan', () => {
    const suresh = mustUser('u-003');
    for (const loan of PRODUCTS.filter((p) => p.category === 'loans')) {
      expect(checkLoanEligibility(suresh, loan).result).toBe('not_eligible');
    }
  });

  it('Divya: eligible for ln-001, ln-002, ln-003', () => {
    const divya = mustUser('u-002');
    expect(checkLoanEligibility(divya, mustProduct('ln-001')).result).toBe('eligible');
    expect(checkLoanEligibility(divya, mustProduct('ln-002')).result).toBe('eligible');
    expect(checkLoanEligibility(divya, mustProduct('ln-003')).result).toBe('eligible');
  });
});

describe('getUserSummary and getProductMetrics', () => {
  it('computes exact summaries for Gowtham, Karthik, Divya, Lakshmi', () => {
    const gowtham = getUserSummary(mustUser('u-001'), PRODUCTS);
    expect(gowtham.availableBalance).toBe(485000);
    expect(gowtham.bankBalance).toBe(835000);
    expect(gowtham.activeLoanCount).toBe(2);
    expect(gowtham.loanOutstanding).toBe(3563000);
    expect(gowtham.credit?.available).toBe(680000);

    const karthik = getUserSummary(mustUser('u-005'), PRODUCTS);
    expect(karthik.activeLoanCount).toBe(1);
    expect(karthik.loanOutstanding).toBe(7420000);

    const divya = getUserSummary(mustUser('u-002'), PRODUCTS);
    expect(divya.credit?.available).toBe(155000);

    const lakshmi = getUserSummary(mustUser('u-006'), PRODUCTS);
    expect(lakshmi.bankBalance).toBe(1542900);
    expect(lakshmi.credit?.available).toBe(282000);
  });

  it('returns real user figures in getProductMetrics for held products', () => {
    const gowtham = mustUser('u-001');
    expect(getProductMetrics(mustProduct('sav-001'), gowtham, 'Active')[0]?.value).toBe('₹4,85,000');
    expect(getProductMetrics(mustProduct('sav-003'), gowtham, 'Active')[0]?.value).toBe('₹2,00,000');
    expect(getProductMetrics(mustProduct('wl-002'), gowtham, 'Active')[0]?.value).toBe('₹1,50,000');
    expect(getProductMetrics(mustProduct('cc-001'), gowtham, 'Active')[0]?.value).toBe('₹6,80,000');
    const lnMetrics = getProductMetrics(mustProduct('ln-001'), gowtham, 'Active', '2026-06-15');
    expect(lnMetrics[0]?.value).toBe('₹21,43,000');
    expect(lnMetrics[1]?.value).toContain('in 5 days');
  });
});

describe('amortization, dues, scoreSim, recommend, urlState', () => {
  it('amortization closes at 0 and computes savings with prepayment', () => {
    const base = buildAmortizationSchedule(1000000, 7.5, 60);
    expect(base.schedule.length).toBe(60);
    expect(base.schedule[base.schedule.length - 1]?.closingBalance).toBe(0);

    const prepay = buildAmortizationSchedule(1000000, 7.5, 60, 5000, 100000, 6);
    expect(prepay.schedule[prepay.schedule.length - 1]?.closingBalance).toBe(0);
    expect(prepay.interestSaved).toBeGreaterThan(0);
    expect(prepay.monthsSaved).toBeGreaterThan(0);
  });

  it('dues classify overdue, urgent, soon, upcoming', () => {
    const karthikDues = getDues(mustUser('u-005'), PRODUCTS, '2026-06-15');
    expect(karthikDues[0]?.severity).toBe('overdue');
    expect(karthikDues[0]?.relativeLabel).toBe('Overdue by 6 days');

    const gowthamDues = getDues(mustUser('u-001'), PRODUCTS, '2026-06-15');
    expect(gowthamDues.find((d) => d.id === 'due-card')?.severity).toBe('urgent');
    expect(gowthamDues.find((d) => d.id === 'due-ln-001')?.severity).toBe('soon');
  });

  it('scoreSim stays within +/-60 and re-runs eligibility', () => {
    const divya = mustUser('u-002');
    const sim = simulateCreditScore(divya, PRODUCTS, {
      cardPaydownAmount: 45000,
      emiReductionAmount: 10000,
      missedPayment: false,
      hardInquiries: 0,
    });
    expect(sim.delta).toBeLessThanOrEqual(60);
    expect(sim.delta).toBeGreaterThanOrEqual(-60);
    expect(sim.simulatedScore).toBeGreaterThanOrEqual(divya.creditScore ?? 0);
    expect(sim.loanEligibility.length).toBe(5);
  });

  it('recommend returns up to 3 items and KYC notice for Imran', () => {
    const imranRecs = getRecommendations(mustUser('u-007'), PRODUCTS);
    expect(imranRecs.kycNotice).toContain('KYC');
    expect(imranRecs.items).toHaveLength(0);

    const kavyaRecs = getRecommendations(mustUser('u-004'), PRODUCTS);
    expect(kavyaRecs.items.some((i) => i.product.id === 'ln-005')).toBe(true);

    const gowthamRecs = getRecommendations(mustUser('u-001'), PRODUCTS);
    expect(gowthamRecs.items.length).toBeLessThanOrEqual(3);
    expect(gowthamRecs.items.some((i) => i.product.id === 'ln-005')).toBe(false);
  });

  it('urlState round-trips and ignores invalid values', () => {
    const parsed = parseUrlState('?tab=loans&q=home&interest=fixed&eligible=1&sort=rate_asc&compare=ln-001,ln-002&lang=ta&today=2026-06-15');
    expect(parsed.tab).toBe('loans');
    expect(parsed.interest).toBe('fixed');
    expect(parsed.eligible).toBe(true);
    expect(parsed.compare).toEqual(['ln-001', 'ln-002']);
    expect(parsed.lang).toBe('ta');
    expect(serializeUrlState(parsed)).toContain('tab=loans');

    const invalid = parseUrlState('?tab=bogus&interest=nope&sort=bad&lang=fr&today=not-a-date&user=hacker');
    expect(invalid.tab).toBe('all');
    expect(invalid.interest).toBe('all');
    expect(invalid.sort).toBe('recommended');
    expect(invalid.lang).toBeUndefined();
    expect(invalid.today).toBeUndefined();
    expect(invalid.user).toBeUndefined();
  });

  it('has 14 products and 7 demo users', () => {
    expect(PRODUCTS).toHaveLength(14);
    expect(DEMO_USERS).toHaveLength(7);
  });
});
