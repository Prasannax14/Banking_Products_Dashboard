import { useEffect, useRef, useState, type JSX } from "react";
import { formatINR } from "../utils/format.js";
import LoanCalculator from "./LoanCalculator.js";
import AmortizationSchedule from "./AmortizationSchedule.js";
import CardControls from "./CardControls.js";
import { IconClose, IconCheckCircle, IconXCircle } from "./icons.js";
import type {
  Product,
  InterestType,
  EligibilityResult,
  CardSettings,
} from "../domain/types.js";

export interface ProductDetailsProps {
  product: Product | null;
  categoryLabel?: string;
  interestType?: InterestType | null;
  onClose: () => void;
  onApply?: (product: Product) => void;
  eligibility?: EligibilityResult | null;
  userName?: string;
  cardSettings?: CardSettings | null;
  onUpdateCardSettings?: (updates: Partial<CardSettings>) => void;
  creditLimit?: number;
}

// Modal using the native <dialog>: focus trap and Esc to close come built in.
export default function ProductDetails({
  product,
  categoryLabel,
  interestType,
  onClose,
  onApply,
  eligibility,
  userName,
  cardSettings,
  onUpdateCardSettings,
  creditLimit = 100000,
}: ProductDetailsProps): JSX.Element | null {
  const ref = useRef<HTMLDialogElement | null>(null);
  const [activeTab, setActiveTab] = useState<
    "overview" | "calculator" | "schedule" | "controls"
  >("overview");

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    setActiveTab("overview");
  }, [product]);

  if (!product) return null;

  const isLoan = product.category === "loan";
  const isCard = product.category === "credit-card" || product.id === "cc-001";
  const hasCardControls = isCard && Boolean(cardSettings);

  function CheckIcon({ pass }: { pass: boolean }) {
    return pass ? (
      <div className="check-icon-circle check-circle-pass" aria-hidden="true">
        <IconCheckCircle size={18} />
      </div>
    ) : (
      <div className="check-icon-circle check-circle-fail" aria-hidden="true">
        <IconXCircle size={18} />
      </div>
    );
  }

  return (
    <dialog
      ref={ref}
      className="dialog dialog-wide modern-modal-dialog"
      aria-labelledby="dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <div className="dialog-body modern-dialog-body">
        {/* Decorative Drag Handle on Mobile */}
        <div className="sheet-drag-handle" aria-hidden="true" />

        {/* Dialog Sticky Header */}
        <header className="dialog-header-sticky">
          <div className="dialog-header-titles">
            <span className="dialog-category-badge">{categoryLabel} · {product.status}</span>
            <h2 id="dialog-title" className="dialog-title">{product.name}</h2>
          </div>
          <button
            type="button"
            className="dialog-close-icon-btn"
            onClick={() => ref.current?.close()}
            aria-label="Close details"
          >
            <IconClose size={20} />
          </button>
        </header>

        {/* Loan Sub-tabs for Overview / Calculator / Schedule */}
        {isLoan && (
          <div className="dialog-nav-tabs modern-dialog-tabs" role="tablist" aria-label="Loan details views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "overview"}
              className={`dialog-tab ${activeTab === "overview" ? "active" : ""}`}
              onClick={() => setActiveTab("overview")}
            >
              Overview & Eligibility
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "calculator"}
              className={`dialog-tab ${activeTab === "calculator" ? "active" : ""}`}
              onClick={() => setActiveTab("calculator")}
            >
              EMI Calculator & Rate Shock
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "schedule"}
              className={`dialog-tab ${activeTab === "schedule" ? "active" : ""}`}
              onClick={() => setActiveTab("schedule")}
            >
              Amortization & Prepayments
            </button>
          </div>
        )}

        {/* Card Sub-tabs if card controls exist */}
        {hasCardControls && (
          <div className="dialog-nav-tabs modern-dialog-tabs" role="tablist" aria-label="Credit card views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "overview"}
              className={`dialog-tab ${activeTab === "overview" ? "active" : ""}`}
              onClick={() => setActiveTab("overview")}
            >
              Card Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "controls"}
              className={`dialog-tab ${activeTab === "controls" ? "active" : ""}`}
              onClick={() => setActiveTab("controls")}
            >
              Security Controls & Limits
            </button>
          </div>
        )}

        <div className="dialog-scroll modern-dialog-scroll">
          {cardSettings?.isFrozen && activeTab === "overview" && (
            <div className="frozen-notice" role="alert" style={{ marginBottom: 12 }}>
              <span className="notice-icon" aria-hidden="true">❄️</span>
              <div>
                <strong>This card is currently frozen</strong>
                <p>International usage and swipe transactions are disabled. Pay actions remain available.</p>
              </div>
            </div>
          )}

          {activeTab === "overview" && (
            <>
              {interestType && (
                <div className={"rate-note rate-" + product.interestType}>
                  <strong>{interestType.label}.</strong> {interestType.description}
                </div>
              )}

              <dl className="detail-list modern-detail-list">
                {[...product.metrics, ...product.details].map((row) => (
                  <div key={row.label} className="detail-row">
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>

              {/* Eligibility section for loans */}
              {isLoan && eligibility && (
                <section className="dialog-eligibility modern-elig-section" aria-labelledby="elig-heading">
                  <h3 id="elig-heading" className="elig-section-heading">
                    Eligibility Checklist for {userName}
                  </h3>

                  {eligibility.result === "already_holds" ? (
                    <p className="elig-already">You already hold this loan product in your portfolio.</p>
                  ) : (
                    <>
                      <ul className="elig-checklist modern-checklist" role="list">
                        {(eligibility.checks || []).map((c) => (
                          <li key={c.id || c.label} className={"elig-item" + (c.pass ? "" : " elig-item-fail")}>
                            <CheckIcon pass={c.pass} />
                            <span className="elig-item-text">
                              <strong className="elig-item-label">{c.label}</strong>
                              <span className="elig-item-detail">{c.detail}</span>
                            </span>
                          </li>
                        ))}
                      </ul>

                      {eligibility.result === "not_eligible" && (
                        <div className="elig-qualify modern-qualify-box" aria-labelledby="qualify-heading">
                          <h4 id="qualify-heading" className="elig-qualify-heading">How to qualify</h4>
                          <ul className="elig-qualify-list" role="list">
                            {(eligibility.checks || [])
                              .filter((c) => !c.pass && c.fix)
                              .map((c) => (
                                <li key={c.id || c.label} className="elig-qualify-item">
                                  <span className="qualify-dot" aria-hidden="true" />
                                  <span>{c.fix}</span>
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}

                      {eligibility.result === "eligible" && eligibility.maxAmount != null && (
                        <div className="elig-terms modern-terms-card">
                          <p className="elig-terms-heading">Indicative Pre-Approved Terms</p>
                          <dl className="detail-list">
                            <div className="detail-row">
                              <dt>Maximum amount</dt>
                              <dd>{formatINR(eligibility.maxAmount)}</dd>
                            </div>
                            <div className="detail-row">
                              <dt>Indicative rate</dt>
                              <dd>{eligibility.indicativeRate?.toFixed(2)}% p.a.</dd>
                            </div>
                            <div className="detail-row">
                              <dt>Estimated EMI</dt>
                              <dd>{eligibility.estimatedEmi != null ? formatINR(eligibility.estimatedEmi) + "/month" : "—"}</dd>
                            </div>
                            <div className="detail-row">
                              <dt>Rate type</dt>
                              <dd>{interestType ? interestType.label : "—"}</dd>
                            </div>
                          </dl>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}
            </>
          )}

          {isLoan && activeTab === "calculator" && (
            <LoanCalculator
              product={product}
              eligibility={eligibility}
            />
          )}

          {isLoan && activeTab === "schedule" && (
            <AmortizationSchedule
              product={product}
              eligibility={eligibility}
            />
          )}

          {hasCardControls && activeTab === "controls" && cardSettings && onUpdateCardSettings && (
            <CardControls
              settings={cardSettings}
              creditLimit={creditLimit}
              onUpdate={onUpdateCardSettings}
            />
          )}
        </div>

        {/* Dialog Sticky Footer Actions */}
        <footer className="dialog-footer modern-dialog-footer">
          <button type="button" className="cta cta-secondary" onClick={() => ref.current?.close()}>
            Close
          </button>
          {isLoan && eligibility?.result === "eligible" && onApply && (
            <button
              type="button"
              className="cta cta-primary"
              onClick={() => {
                ref.current?.close();
                onApply(product);
              }}
            >
              Apply for loan
            </button>
          )}
        </footer>
      </div>
    </dialog>
  );
}
