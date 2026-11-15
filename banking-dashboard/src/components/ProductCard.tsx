import type { JSX, ReactNode } from "react";
import { formatINR } from "../utils/format.js";
import type { Product, InterestType, EligibilityResult } from "../domain/types.js";
import {
  IconPiggyBank,
  IconCreditCard,
  IconHome,
  IconChart,
  IconCheckCircle,
  IconXCircle,
  IconInfoCircle,
} from "./icons.js";

export interface ProductCardProps {
  product: Product;
  categoryLabel?: string;
  interestType?: InterestType | null;
  onAction: (product: Product) => void;
  eligibility?: EligibilityResult | null;
  isCompared?: boolean;
  canCompareMore?: boolean;
  onToggleCompare?: (id: string) => void;
  isFrozen?: boolean;
}

export default function ProductCard({
  product,
  categoryLabel,
  interestType,
  onAction,
  eligibility,
  isCompared = false,
  canCompareMore = true,
  onToggleCompare,
  isFrozen = false,
}: ProductCardProps): JSX.Element {
  const isLoan = product.category === "loan";
  const { name, metrics, ctaLabel } = product;
  const status = product.status;
  const isApply = ctaLabel === "Apply";
  const isActiveHeld = status === "Active";
  const isPending = status === "Pending";

  // Category Icon & Tints
  function renderCategoryIcon() {
    switch (product.category) {
      case "savings":
        return <IconPiggyBank size={20} />;
      case "cards":
        return <IconCreditCard size={20} />;
      case "loan":
        return <IconHome size={20} />;
      case "wealth":
      default:
        return <IconChart size={20} />;
    }
  }

  // Loan eligibility display
  let eligSummary: ReactNode = null;
  let ctaDisabled = false;
  let ctaDescId: string | null = null;

  if (isLoan && eligibility) {
    const { result, maxAmount, indicativeRate, estimatedEmi, checks } = eligibility;

    if (result === "already_holds") {
      eligSummary = (
        <div className="card-elig-line elig-holds">
          <IconInfoCircle size={15} className="elig-icon-slate" />
          <span>{status === "Pending" ? "Application under review" : "Currently held loan product"}</span>
        </div>
      );
    } else if (result === "eligible") {
      eligSummary = (
        <div className="card-elig-line elig-ok">
          <IconCheckCircle size={15} className="elig-icon-emerald" />
          <span>
            {maxAmount != null && estimatedEmi != null && indicativeRate != null
              ? `Up to ${formatINR(maxAmount)}, EMI about ${formatINR(estimatedEmi)}/mo at ${indicativeRate.toFixed(2)}% (indicative)`
              : "Eligible for pre-approved application"}
          </span>
        </div>
      );
    } else {
      // not_eligible
      const firstFail = checks && checks.find((c) => !c.pass);
      const reasonId = "elig-reason-" + product.id;
      ctaDisabled = true;
      ctaDescId = reasonId;
      eligSummary = (
        <div id={reasonId} className="card-elig-line elig-no">
          <IconXCircle size={15} className="elig-icon-crimson" />
          <span>{firstFail ? (firstFail.fix || firstFail.detail) : "Does not meet baseline criteria."}</span>
        </div>
      );
    }
  }

  const primaryMetric = metrics[0];
  const secondaryMetric = metrics[1];

  return (
    <article
      className={
        "card modern-product-card" +
        (isActiveHeld ? " card-held" : "") +
        (isPending ? " card-pending" : "")
      }
    >
      {/* Top Strip: Category Icon Tile + Status Pill */}
      <header className="card-head modern-card-header">
        <div className="category-tile-group">
          <div className={`category-icon-tile tile-${product.category}`}>
            {renderCategoryIcon()}
          </div>
          <span className="category-caps-caption">
            {categoryLabel || product.category}
          </span>
        </div>

        <div className="card-status-cluster">
          {isActiveHeld && <span className="yours-badge">Yours</span>}
          {isFrozen && <span className="badge badge-crimson card-frozen-badge">Frozen</span>}
          <span className={`status-pill status-${status.toLowerCase()}`}>
            <span className="status-dot" aria-hidden="true" />
            {status}
          </span>
        </div>
      </header>

      {/* Product Title (h3 navy) */}
      <div className="card-title-block">
        <h3 className="card-title modern-card-title">{name}</h3>
        {interestType && (
          <span className={`interest-badge interest-${product.interestType}`}>
            {interestType.label}
          </span>
        )}
      </div>

      {/* Primary & Secondary Metrics Hierarchy */}
      <div className="modern-card-metrics">
        {primaryMetric && (
          <div className="metric-primary-display">
            <span className="metric-large-val">{primaryMetric.value}</span>
            <span className="metric-label-sub">{primaryMetric.label}</span>
          </div>
        )}
        {secondaryMetric && (
          <div className="metric-secondary-display">
            <span className="metric-secondary-label">{secondaryMetric.label}:</span>{" "}
            <span className="metric-secondary-val">{secondaryMetric.value}</span>
          </div>
        )}
      </div>

      {/* Hidden DL for full accessibility / testing compatibility */}
      <dl className="visually-hidden metrics">
        {metrics.map((m) => (
          <div key={m.label} className="metric">
            <dt>{m.label}</dt>
            <dd>{m.value}</dd>
          </div>
        ))}
      </dl>

      {/* Loan Eligibility Line with Icon + Plain Text */}
      {eligSummary}

      {/* Bottom CTA Row: Full-width Primary CTA + Quiet Compare Text Link */}
      <footer className="card-footer-cta-row">
        <button
          type="button"
          className={isApply ? "cta cta-primary card-main-cta" : "cta cta-secondary card-main-cta"}
          onClick={() => onAction(product)}
          aria-label={ctaLabel + ": " + name}
          disabled={ctaDisabled}
          aria-describedby={ctaDescId || undefined}
        >
          {ctaLabel}
        </button>

        {onToggleCompare && (
          <div className="card-compare-row">
            <label className={"card-compare-quiet" + (!canCompareMore && !isCompared ? " disabled" : "")}>
              <input
                type="checkbox"
                checked={isCompared}
                disabled={!canCompareMore && !isCompared}
                onChange={() => onToggleCompare(product.id)}
                aria-label={
                  !canCompareMore && !isCompared
                    ? `Compare ${name} (Maximum 3 products reached)`
                    : `Compare ${name}`
                }
                title={
                  !canCompareMore && !isCompared
                    ? "You can compare up to 3 products at a time"
                    : undefined
                }
              />
              <span>Compare</span>
            </label>
          </div>
        )}
      </footer>
    </article>
  );
}
