import { DEMO_USERS } from '../../src/domain/users.js';
import type { Beneficiary, CardSettings, DemoUser, LedgerTransaction } from '../../src/domain/types.js';
import { addDays, formatISODate, getToday } from '../../src/utils/date.js';

export function buildSeedBeneficiaries(user: DemoUser): Beneficiary[] {
  return [
    {
      id: `ben-${user.id}-1`,
      userId: user.id,
      name: 'Ananya Sharma',
      accountNumber: '104928374651',
      ifsc: 'HDFC0000240',
      bankName: 'HDFC Bank',
    },
    {
      id: `ben-${user.id}-2`,
      userId: user.id,
      name: 'Vikram Nair',
      accountNumber: '392019283746',
      ifsc: 'ICIC0000018',
      bankName: 'ICICI Bank',
    },
  ];
}

export function buildSeedCardSettings(user: DemoUser): CardSettings {
  return {
    userId: user.id,
    frozen: false,
    internationalEnabled: true,
    perTransactionLimit: 50000,
  };
}

/**
 * Generates ~90 days of deterministic transactions per user that reconcile
 * backward from user.accounts.availableBalance so the latest transaction's
 * balanceAfter equals accounts.availableBalance.
 */
export function buildSeedTransactions(user: DemoUser, todayOverride?: string | null): LedgerTransaction[] {
  const today = getToday(todayOverride);
  const hasCard = Object.entries(user.holdings).some(
    ([pid, status]) => pid.startsWith('cc-') && status === 'Active'
  );
  const loans = Object.entries(user.loans);

  interface RawEvent {
    daysAgo: number;
    description: string;
    category: LedgerTransaction['category'];
    type: 'credit' | 'debit';
    amount: number;
    reference: string;
  }

  const events: RawEvent[] = [];

  // 3 monthly cycles (~90 days)
  for (let m = 0; m < 3; m += 1) {
    const baseAgo = m * 30;
    if (user.monthlyIncome > 0) {
      events.push({
        daysAgo: baseAgo + 28,
        description: user.employment === 'Salaried' ? 'Monthly Salary Credit' : 'Client Retainer Receipt',
        category: 'Salary',
        type: 'credit',
        amount: user.monthlyIncome,
        reference: `SAL-${user.id}-${3 - m}`,
      });
    } else {
      // Student allowance
      events.push({
        daysAgo: baseAgo + 28,
        description: 'Family Allowance Credit',
        category: 'Transfer',
        type: 'credit',
        amount: 15000,
        reference: `ALW-${user.id}-${3 - m}`,
      });
    }

    // Utilities & Groceries
    events.push({
      daysAgo: baseAgo + 22,
      description: 'BESCOM / Metro Utilities',
      category: 'Utilities',
      type: 'debit',
      amount: user.monthlyIncome > 0 ? 3200 : 850,
      reference: `UTL-${user.id}-${3 - m}`,
    });

    events.push({
      daysAgo: baseAgo + 16,
      description: 'FreshBasket Groceries',
      category: 'Groceries',
      type: 'debit',
      amount: user.monthlyIncome > 0 ? 4800 : 2100,
      reference: `GRC-${user.id}-${3 - m}`,
    });

    // Loan EMIs
    loans.forEach(([loanId, loan], idx) => {
      events.push({
        daysAgo: baseAgo + 12 + idx,
        description: `Auto-Debit EMI (${loanId.toUpperCase()})`,
        category: 'EMI',
        type: 'debit',
        amount: loan.emi,
        reference: `EMI-${loanId}-${3 - m}`,
      });
    });

    // Card spend only for card holders
    if (hasCard) {
      events.push({
        daysAgo: baseAgo + 8,
        description: 'Card Bill / Merchant Spend',
        category: 'Card',
        type: 'debit',
        amount: 6500,
        reference: `CRD-${user.id}-${3 - m}`,
      });
      events.push({
        daysAgo: baseAgo + 4,
        description: 'Dining & Coffee',
        category: 'Dining',
        type: 'debit',
        amount: 1850,
        reference: `DIN-${user.id}-${3 - m}`,
      });
    }
  }

  // Sort chronological (oldest first: largest daysAgo first)
  events.sort((a, b) => b.daysAgo - a.daysAgo);

  // Compute net delta so startingBalance + netDelta === user.accounts.availableBalance
  const netDelta = events.reduce((acc, ev) => acc + (ev.type === 'credit' ? ev.amount : -ev.amount), 0);
  let runningBalance = user.accounts.availableBalance - netDelta;

  const txs: LedgerTransaction[] = events.map((ev, index) => {
    runningBalance += ev.type === 'credit' ? ev.amount : -ev.amount;
    const dateStr = formatISODate(addDays(today, -ev.daysAgo));
    return {
      id: `tx-${user.id}-${String(index + 1).padStart(3, '0')}`,
      userId: user.id,
      date: dateStr,
      description: ev.description,
      category: ev.category,
      type: ev.type,
      amount: ev.amount,
      balanceAfter: runningBalance,
      reference: ev.reference,
    };
  });

  // Return newest first
  return txs.reverse();
}

export function cloneDemoUsers(): DemoUser[] {
  return structuredClone(DEMO_USERS);
}
