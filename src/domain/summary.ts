import { addDays, formatDueRelative, formatShortDate, getToday } from '../utils/date.js';
import { formatINR } from '../utils/format.js';
import type { DemoUser, HoldingStatus, LoanApplication, Product, ProductMetric } from './types.js';

export interface UserSummary {
  availableBalance: number;
  bankBalance: number;
  activeLoanCount: number;
  pendingLoanCount: number;
  loanOutstanding: number;
  credit: {
    limit: number;
    used: number;
    available: number;
  } | null;
  netWorth: number;
}

export function getUserSummary(
  user: DemoUser,
  products: Product[],
  applications: LoanApplication[] = []
): UserSummary {
  const availableBalance = user.accounts.availableBalance;
  const fixedDeposits = user.accounts.fixedDeposits ?? 0;
  const investments = user.accounts.investments ?? 0;
  const bankBalance = availableBalance + fixedDeposits + investments;

  const loanIds = new Set(products.filter((p) => p.category === 'loans').map((p) => p.id));
  let activeLoanCount = 0;
  let pendingLoanCount = 0;

  for (const [pid, status] of Object.entries(user.holdings)) {
    if (!loanIds.has(pid)) continue;
    if (status === 'Active') activeLoanCount += 1;
    else if (status === 'Pending') pendingLoanCount += 1;
  }

  for (const app of applications) {
    if (app.userId === user.id && (app.status === 'Submitted' || app.status === 'Under review')) {
      if (!user.holdings[app.productId]) {
        pendingLoanCount += 1;
      }
    }
  }

  const loanOutstanding = Object.values(user.loans).reduce((sum, l) => sum + l.outstanding, 0);

  const hasCard = Object.entries(user.holdings).some(([pid, status]) => {
    const prod = products.find((p) => p.id === pid);
    return prod?.category === 'credit_cards' && status === 'Active';
  });

  const credit =
    hasCard && user.accounts.creditLimit !== undefined
      ? {
          limit: user.accounts.creditLimit,
          used: user.accounts.creditUsed ?? 0,
          available: Math.max(0, user.accounts.creditLimit - (user.accounts.creditUsed ?? 0)),
        }
      : null;

  const cardDebt = credit ? credit.used : 0;
  const netWorth = bankBalance - loanOutstanding - cardDebt;

  return {
    availableBalance,
    bankBalance,
    activeLoanCount,
    pendingLoanCount,
    loanOutstanding,
    credit,
    netWorth,
  };
}

export function getProductMetrics(
  product: Product,
  user: DemoUser,
  status: HoldingStatus,
  todayOverride?: string | null
): ProductMetric[] {
  if (status === 'Available') {
    return product.metrics;
  }

  if (product.id === 'sav-001') {
    return [{ label: 'Balance', value: formatINR(user.accounts.availableBalance) }];
  }
  if (product.id === 'sav-003') {
    return [{ label: 'Deposit amount', value: formatINR(user.accounts.fixedDeposits ?? 0) }];
  }
  if (product.id === 'wl-002') {
    return [{ label: 'Current value', value: formatINR(user.accounts.investments ?? 0) }];
  }
  if (product.category === 'credit_cards' && status === 'Active') {
    const avail = Math.max(0, (user.accounts.creditLimit ?? 0) - (user.accounts.creditUsed ?? 0));
    return [{ label: 'Available limit', value: formatINR(avail) }];
  }
  if (product.category === 'loans') {
    const loan = user.loans[product.id];
    if (loan) {
      const dueDate = addDays(getToday(todayOverride), loan.dueInDays);
      return [
        { label: 'Outstanding balance', value: formatINR(loan.outstanding) },
        { label: 'Next due date', value: `${formatShortDate(dueDate)} · ${formatDueRelative(loan.dueInDays)}` },
      ];
    }
  }

  return product.metrics;
}
