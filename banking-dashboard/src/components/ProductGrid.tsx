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
      <div className="empty">
        <p className="empty-title">No products match your filters.</p>
        <p>Try a different search term or choose another category.</p>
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

    const groups = [
      { id: "active", title: "Your active loans", items: sortProducts(activeLoans, sortMode) },
      { id: "eligible", title: "You can apply for", items: sortProducts(eligibleLoans, sortMode) },
      { id: "not-eligible", title: "Not available right now", items: sortProducts(notEligibleLoans, sortMode) },
    ].filter((g) => g.items.length > 0);

    return (
      <div className="loan-groups">
        {groups.map((group) => (
          <section key={group.id} className="loan-group" aria-labelledby={"heading-" + group.id}>
            <h2 id={"heading-" + group.id} className="loan-group-title">
              {group.title} <span className="loan-group-count">({group.items.length})</span>
            </h2>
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

  // Flat grid for "All", "Savings", "Credit cards", "Wealth"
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
