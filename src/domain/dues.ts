import { addDays, formatDueRelative, formatShortDate, getToday } from '../utils/date.js';
import type { DemoUser, Product } from './types.js';

export type DueSeverity = 'overdue' | 'urgent' | 'soon' | 'upcoming';

export interface DueItem {
  id: string;
  productId: string;
  title: string;
  amount: number;
  dueInDays: number;
  dueDateLabel: string;
  relativeLabel: string;
  severity: DueSeverity;
}

export function getDueSeverity(dueInDays: number): DueSeverity {
  if (dueInDays < 0) return 'overdue';
  if (dueInDays <= 3) return 'urgent';
  if (dueInDays <= 7) return 'soon';
  return 'upcoming';
}

export function getDues(user: DemoUser, products: Product[], todayOverride?: string | null): DueItem[] {
  const today = getToday(todayOverride);
  const dues: DueItem[] = [];

  for (const [loanId, loan] of Object.entries(user.loans)) {
    const product = products.find((p) => p.id === loanId);
    const dueDate = addDays(today, loan.dueInDays);
    dues.push({
      id: `due-${loanId}`,
      productId: loanId,
      title: product ? `${product.name} EMI` : `${loanId} EMI`,
      amount: loan.emi,
      dueInDays: loan.dueInDays,
      dueDateLabel: formatShortDate(dueDate),
      relativeLabel: formatDueRelative(loan.dueInDays),
      severity: getDueSeverity(loan.dueInDays),
    });
  }

  if (user.cardDueInDays !== undefined && (user.accounts.creditUsed ?? 0) > 0) {
    const cardProduct = products.find((p) => p.category === 'credit_cards' && user.holdings[p.id] === 'Active');
    const dueDate = addDays(today, user.cardDueInDays);
    dues.push({
      id: 'due-card',
      productId: cardProduct?.id ?? 'cc-001',
      title: cardProduct ? `${cardProduct.name} bill` : 'Credit Card bill',
      amount: user.accounts.creditUsed ?? 0,
      dueInDays: user.cardDueInDays,
      dueDateLabel: formatShortDate(dueDate),
      relativeLabel: formatDueRelative(user.cardDueInDays),
      severity: getDueSeverity(user.cardDueInDays),
    });
  }

  return dues.sort((a, b) => a.dueInDays - b.dueInDays);
}
