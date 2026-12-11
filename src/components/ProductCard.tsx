import type { LoanEligibilityResult } from '../domain/eligibility';
import { getProductMetrics } from '../domain/summary';
import type { DemoUser, HoldingStatus, Product } from '../domain/types';
import type { LangCode } from '../domain/urlState';
import { t } from '../i18n/translations';
import { formatINR, formatINRCompact } from '../utils/format';
import { CategoryIcon, CheckCircleIcon, XCircleIcon } from './Icons';

interface ProductCardProps {
  product: Product;
  user: DemoUser;
  status: HoldingStatus;
  eligibility?: LoanEligibilityResult;
  hideAmounts: boolean;
  compared: boolean;
  offline: boolean;
  lang: LangCode;
  todayOverride?: string;
  onToggleCompare: (productId: string) => void;
  onViewDetails: (product: Product) => void;
  onApply: (product: Product) => void;
}

const CATEGORY_LABELS: Record<Product['category'], string> = {
  savings: 'Savings',
  credit_cards: 'Credit card',
  loans: 'Loan',
  wealth: 'Wealth',
};

export function ProductCard({
  product,
  user,
  status,
  eligibility,
  hideAmounts,
  compared,
  offline,
  lang,
  todayOverride,
  onToggleCompare,
  onViewDetails,
  onApply,
}: ProductCardProps) {
  const mask = (val: string) => (hideAmounts ? '••••' : val);
  const metrics = getProductMetrics(product, user, status, todayOverride);
  const primaryMetric = metrics[0] ?? product.metrics[0];
  const secondaryLine =
    metrics[1]
      ? `${metrics[1].label}: ${metrics[1].value}`
      : product.details[0]
      ? `${product.details[0].label}: ${product.details[0].value}`
      : '';

  const isLoan = product.category === 'loans';
  const isHeld = status === 'Active' || status === 'Pending';
  const notEligible = isLoan && eligibility?.result === 'not_eligible';
  const firstFail = eligibility?.checks.find((c) => !c.pass);
  const failId = `fail-${product.id}`;

  const pillClass =
    status === 'Active' ? 'pill-success' : status === 'Pending' ? 'pill-neutral' : 'pill-neutral';

  return (
    <article
      className={`product-card ${isHeld ? 'product-card-held' : ''} ${
        status === 'Pending' ? 'product-card-pending' : ''
      }`}
      data-testid={`product-card-${product.id}`}
    >
      <div className="card-head">
        <div className="card-head-left">
          <span className="card-icon-tile">
            <CategoryIcon category={product.category} size={18} />
          </span>
          <span className="card-cat-label">{CATEGORY_LABELS[product.category]}</span>
        </div>
        <span className={`status-pill ${pillClass}`}>{status}</span>
      </div>

      <h3 className="card-name">{product.name}</h3>

      <div className="card-loan-row">
        {isLoan ? (
          <>
            <span>{product.interestType === 'fixed' ? 'Fixed' : 'Floating'}</span>
            {eligibility ? (
              <span className="card-elig-line">
                {eligibility.result === 'eligible' ? (
                  <>
                    <CheckCircleIcon size={14} />
                    <span>Up to {mask(formatINRCompact(eligibility.maxAmount))}</span>
                  </>
                ) : eligibility.result === 'already_holds' ? (
                  <>
                    <CheckCircleIcon size={14} />
                    <span>{status}</span>
                  </>
                ) : (
                  <>
                    <XCircleIcon size={14} />
                    <span id={failId}>{firstFail?.label ?? 'Not eligible'}</span>
                  </>
                )}
              </span>
            ) : null}
          </>
        ) : (
          <span aria-hidden="true">&nbsp;</span>
        )}
      </div>

      <div className="card-metric-block">
        <span className="card-metric-value">
          {hideAmounts && primaryMetric?.value.includes('₹') ? '••••' : primaryMetric?.value ?? '—'}
        </span>
        <span className="card-metric-label">{primaryMetric?.label ?? ''}</span>
      </div>

      <div className="card-secondary">
        {isLoan && eligibility?.result === 'eligible'
          ? `EMI ~${mask(formatINR(eligibility.estimatedEmi))}/mo at ${eligibility.indicativeRate.toFixed(2)}% (indicative)`
          : isLoan && eligibility?.result === 'not_eligible' && firstFail
          ? firstFail.detail
          : secondaryLine}
      </div>

      <div className="card-actions">
        <label className="compare-label">
          <input
            type="checkbox"
            checked={compared}
            onChange={() => onToggleCompare(product.id)}
          />
          <span>{t(lang, 'compare')}</span>
        </label>

        <div className="card-cta-wrap">
          {isHeld ? (
            <button type="button" className="btn btn-outline" onClick={() => onViewDetails(product)}>
              {t(lang, 'viewDetails')}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-accent"
              disabled={notEligible || offline}
              aria-describedby={notEligible ? failId : undefined}
              onClick={() => (isLoan ? onApply(product) : onViewDetails(product))}
            >
              {t(lang, 'apply')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
