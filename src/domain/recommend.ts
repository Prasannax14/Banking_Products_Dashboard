import { checkLoanEligibility } from './eligibility.js';
import type { DemoUser, Product } from './types.js';

export interface RecommendationItem {
  product: Product;
  reason: string;
}

export interface RecommendationOutput {
  kycNotice: string | null;
  items: RecommendationItem[];
}

export function getRecommendations(user: DemoUser, products: Product[]): RecommendationOutput {
  if (user.kyc === 'Pending') {
    return {
      kycNotice: 'Complete your KYC verification to unlock personalised loan and card recommendations.',
      items: [],
    };
  }

  const items: RecommendationItem[] = [];
  const addedIds = new Set<string>();

  // 1. Lowest-rate eligible loan (Education Loan only for Students)
  const eligibleLoans = products
    .filter((p) => p.category === 'loans')
    .filter((p) => (p.id === 'ln-005' ? user.employment === 'Student' : true))
    .map((p) => ({ product: p, elig: checkLoanEligibility(user, p) }))
    .filter((x) => x.elig.result === 'eligible')
    .sort((a, b) => (a.elig.indicativeRate ?? 99) - (b.elig.indicativeRate ?? 99));

  const bestLoan = eligibleLoans[0];
  if (bestLoan) {
    addedIds.add(bestLoan.product.id);
    items.push({
      product: bestLoan.product,
      reason: `Lowest indicative rate at ${bestLoan.elig.indicativeRate.toFixed(2)}% p.a. for your profile`,
    });
  }

  // 2. Best not-held savings rate
  const bestSavings = products
    .filter((p) => p.category === 'savings' && !user.holdings[p.id])
    .sort((a, b) => (b.sortRate ?? 0) - (a.sortRate ?? 0))[0];

  if (bestSavings && !addedIds.has(bestSavings.id)) {
    addedIds.add(bestSavings.id);
    items.push({
      product: bestSavings,
      reason: `Earn ${bestSavings.sortRate?.toFixed(2) ?? ''}% p.a. on idle funds`,
    });
  }

  // 3. A credit card only if score >= 700 and KYC Verified
  if (user.creditScore !== null && user.creditScore >= 700 && user.kyc === 'Verified') {
    const bestCard = products.find((p) => p.category === 'credit_cards' && !user.holdings[p.id]);
    if (bestCard && !addedIds.has(bestCard.id)) {
      addedIds.add(bestCard.id);
      items.push({
        product: bestCard,
        reason: `Pre-qualified with your ${user.creditScore} credit score`,
      });
    }
  }

  // 4. First not-held wealth product if we still have < 3
  if (items.length < 3) {
    const wealth = products.find((p) => p.category === 'wealth' && !user.holdings[p.id]);
    if (wealth && !addedIds.has(wealth.id)) {
      addedIds.add(wealth.id);
      items.push({
        product: wealth,
        reason: 'Diversify long-term savings with low-fee wealth plans',
      });
    }
  }

  return {
    kycNotice: null,
    items: items.slice(0, 3),
  };
}
