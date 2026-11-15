import type { JSX } from "react";
import ProductCard from "./ProductCard.js";
import { sortProducts, type SortMode } from "../utils/urlState.js";
import type { Product, InterestType, EligibilityResult } from "../domain/types.js";

export interface ProductGridProps {
  products: Product[];
  categoryLabels: Record<string, string>;
  interestTypes: Record<string, InterestType>;
  onAction: (product: Product) => void;
  onReset: () => void;
  eligibilityMap?: Record<string, EligibilityResult>;
  isLoanTab: boolean;
  comparedIds?: string[];
  onToggleCompare?: (id: string) => void;
  sortMode?: SortMode;
  frozenCardIds?: string[];
}

export default function ProductGrid({
  products,
  categoryLabels,
  interestTypes,
  onAction,
  onReset,
  eligibilityMap,
  isLoanTab,
  comparedIds = [],
  onToggleCompare,
  sortMode = "recommended",
  frozenCardIds = [],
}: ProductGridProps): JSX.Element {
  if (products.length === 0) {
    return (
      <div className="empty modern-empty-state">
        <svg
          width="120"
          height="120"
          viewBox="0 0 120 120"
          fill="none"
          className="empty-state-illustration"
          aria-hidden="true"
        >
          <circle cx="60" cy="60" r="50" stroke="var(--teal)" strokeWidth="2" strokeDasharray="4 4" />
          <path d="M40 68c0-11 9-20 20-20s20 9 20 20" stroke="var(--navy)" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="50" cy="50" r="3" fill="var(--navy)" />
          <circle cx="70" cy="50" r="3" fill="var(--navy)" />
          <path d="M45 80h30" stroke="var(--teal)" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <h3 className="empty-title">No products match your filters</h3>
        <p className="empty-desc">Try a different search term, choose another category, or reset active filters.</p>
        <button type="button" className="cta cta-secondary" onClick={onReset}>
          Clear filters
        </button>
      </div>
    );
  }

  // On the Loans tab only, group into three states in order:
  // 1. "Your active loans" (already_holds)
  // 2. "You can apply for" (eligible)
  // 3. "Not available right now" (not_eligible)
  // Hide empty groups.
  if (isLoanTab) {
    const activeLoans: Product[] = [];
    const eligibleLoans: Product[] = [];
    const notEligibleLoans: Product[] = [];

    products.forEach((p) => {
      const res = eligibilityMap?.[p.id]?.result;
      if (res === "already_holds") {
        activeLoans.push(p);
      } else if (res === "eligible") {
        eligibleLoans.push(p);
      } else {
        notEligibleLoans.push(p);
      }
    });

    const canCompareMore = comparedIds.length < 3;

    const descriptions: Record<string, string> = {
      active: "Loans you already hold",
      eligible: "Loans you can apply for today",
      "not-eligible": "Not available right now",
    };

    const groups = [
      { id: "active", title: "Your active loans", items: sortProducts(activeLoans, sortMode) },
      { id: "eligible", title: "You can apply for", items: sortProducts(eligibleLoans, sortMode) },
      { id: "not-eligible", title: "Not available right now", items: sortProducts(notEligibleLoans, sortMode) },
    ].filter((g) => g.items.length > 0);

    return (
      <div className="loan-groups modern-loan-groups">
        {groups.map((group) => (
          <section key={group.id} className="loan-group modern-loan-group" aria-labelledby={"heading-" + group.id}>
            <div className="loan-group-header-wrap">
              <div className="loan-group-header-text">
                <h2 id={"heading-" + group.id} className="loan-group-title">
                  {group.title} <span className="loan-group-count">({group.items.length})</span>
                </h2>
                <p className="loan-group-subtitle">{descriptions[group.id]}</p>
              </div>
              <div className="loan-group-divider-rule" aria-hidden="true" />
            </div>

            <div className="grid">
              {group.items.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  categoryLabel={categoryLabels[p.category]}
                  interestType={p.interestType ? interestTypes[p.interestType] : undefined}
                  onAction={onAction}
                  eligibility={eligibilityMap ? eligibilityMap[p.id] : undefined}
                  isCompared={comparedIds.includes(p.id)}
                  canCompareMore={canCompareMore || comparedIds.includes(p.id)}
                  onToggleCompare={onToggleCompare}
                  isFrozen={frozenCardIds.includes(p.id)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }

  const canCompareMore = comparedIds.length < 3;

  return (
    <div className="grid">
      {products.map((p) => (
        <ProductCard
          key={p.id}
          product={p}
          categoryLabel={categoryLabels[p.category]}
          interestType={p.interestType ? interestTypes[p.interestType] : undefined}
          onAction={onAction}
          eligibility={eligibilityMap ? eligibilityMap[p.id] : undefined}
          isCompared={comparedIds.includes(p.id)}
          canCompareMore={canCompareMore || comparedIds.includes(p.id)}
          onToggleCompare={onToggleCompare}
          isFrozen={frozenCardIds.includes(p.id)}
        />
      ))}
    </div>
  );
}
