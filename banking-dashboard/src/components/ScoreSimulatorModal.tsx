import { useState, useId, useEffect, useRef, type JSX } from "react";
import type { User, Product } from "../domain/types.js";
import { formatINR } from "../utils/format.js";
import {
  simulateCreditScore,
  SCORE_SIMULATOR_DISCLAIMER,
} from "../utils/scoreSim.js";

export interface ScoreSimulatorModalProps {
  user: User;
  products: Product[];
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct?: (product: Product) => void;
}

export default function ScoreSimulatorModal({
  user,
  products,
  isOpen,
  onClose,
  onSelectProduct,
}: ScoreSimulatorModalProps): JSX.Element | null {
  const titleId = useId();
  const descId = useId();
  const modalRef = useRef<HTMLDivElement | null>(null);

  const creditUsed = user.accounts?.creditUsed ?? 0;
  const activeLoans = products.filter(
    (p) => p.category === "loan" && user.holdings?.[p.id] === "Active"
  );
  const totalLoanOutstanding = activeLoans.reduce(
    (sum, p) => sum + (p.outstandingAmount ?? 0),
    0
  );

  const [cardPaydown, setCardPaydown] = useState<number>(0);
  const [loanPaydown, setLoanPaydown] = useState<number>(0);

  // Reset sliders when modal opens or user changes
  useEffect(() => {
    if (isOpen) {
      setCardPaydown(0);
      setLoanPaydown(0);
    }
  }, [isOpen, user.id]);

  // Trap focus and handle Escape
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const simResult = simulateCreditScore(user, products, {
    payDownCardAmount: cardPaydown,
    payDownLoanAmount: loanPaydown,
  });

  const newlyEligibleProducts = products.filter((p) =>
    simResult.newlyEligibleLoanIds.includes(p.id)
  );

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        ref={modalRef}
        className="modal-card score-sim-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
      >
        <div className="modal-header">
          <div>
            <div className="badge badge-teal" style={{ marginBottom: 6 }}>
              Interactive Sandbox
            </div>
            <h2 id={titleId} className="modal-title">
              Credit Score Simulator
            </h2>
            <p id={descId} className="modal-subtitle">
              Simulate how paying down credit card balances or loan principal
              can impact your credit score and pre-qualifications.
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close credit score simulator"
          >
            ✕
          </button>
        </div>

        {/* Bureau Disclaimer */}
        <div className="score-sim-disclaimer" role="note">
          <span className="info-icon" aria-hidden="true">
            ℹ️
          </span>
          <span>{SCORE_SIMULATOR_DISCLAIMER}</span>
        </div>

        {simResult.isNewToCredit ? (
          <div className="score-sim-new-user">
            <div className="empty-title">New to Credit Bureau Records</div>
            <p className="empty-sub">
              {user.name} currently has no bureau credit score on file. Score
              simulation models debt paydown on active bureau tradelines.
            </p>
            <div className="score-sim-tips">
              <strong>Recommended next steps:</strong>
              <ul>
                <li>Apply for an Education Loan or Secured Fixed Deposit Card</li>
                <li>Maintain 100% on-time repayment history</li>
                <li>Check back after 6 months of continuous tradeline reporting</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="score-sim-body">
            {/* Projected Score Scoreboard */}
            <div className="score-scoreboard">
              <div className="score-tile current">
                <span className="score-label">Current Score</span>
                <span className="score-value">{simResult.baselineScore}</span>
                <span className="score-band-tag">{simResult.currentBand}</span>
                <span className="score-util-detail">
                  Utilisation: {simResult.currentUtilisationPct}%
                </span>
              </div>

              <div className="score-arrow-indicator" aria-hidden="true">
                ➜
              </div>

              <div className="score-tile projected">
                <span className="score-label">Projected Score</span>
                <span className="score-value projected-val">
                  {simResult.projectedScore}
                </span>
                <span className="score-band-tag projected-tag">
                  {simResult.projectedBand}
                </span>
                <span className="score-delta-tag">
                  {simResult.scoreDelta > 0
                    ? `+${simResult.scoreDelta} pts`
                    : simResult.scoreDelta < 0
                      ? `${simResult.scoreDelta} pts`
                      : "No change"}
                </span>
                <span className="score-util-detail">
                  Utilisation: {simResult.projectedUtilisationPct}%
                </span>
              </div>
            </div>

            {/* Simulation Sliders */}
            <div className="score-sim-controls">
              {/* Slider 1: Credit Card Paydown */}
              <div className="sim-slider-group">
                <div className="sim-slider-header">
                  <label htmlFor="card-paydown-range" className="sim-label">
                    Pay down credit card debt by:
                  </label>
                  <span className="sim-value-pill">
                    {formatINR(cardPaydown)}
                  </span>
                </div>
                <input
                  id="card-paydown-range"
                  type="range"
                  min={0}
                  max={Math.max(0, creditUsed)}
                  step={Math.max(1000, Math.round(creditUsed / 20))}
                  value={cardPaydown}
                  disabled={creditUsed <= 0}
                  onChange={(e) => setCardPaydown(Number(e.target.value))}
                  aria-valuemin={0}
                  aria-valuemax={creditUsed}
                  aria-valuenow={cardPaydown}
                  aria-valuetext={formatINR(cardPaydown)}
                  className="calc-range"
                />
                <div className="slider-limits">
                  <span>₹0</span>
                  <span>
                    Current Card Balance: {formatINR(creditUsed)}
                  </span>
                </div>
              </div>

              {/* Slider 2: Loan Principal Paydown */}
              <div className="sim-slider-group">
                <div className="sim-slider-header">
                  <label htmlFor="loan-paydown-range" className="sim-label">
                    Pay down active loans by:
                  </label>
                  <span className="sim-value-pill">
                    {formatINR(loanPaydown)}
                  </span>
                </div>
                <input
                  id="loan-paydown-range"
                  type="range"
                  min={0}
                  max={Math.max(0, totalLoanOutstanding)}
                  step={Math.max(5000, Math.round(totalLoanOutstanding / 20))}
                  value={loanPaydown}
                  disabled={totalLoanOutstanding <= 0}
                  onChange={(e) => setLoanPaydown(Number(e.target.value))}
                  aria-valuemin={0}
                  aria-valuemax={totalLoanOutstanding}
                  aria-valuenow={loanPaydown}
                  aria-valuetext={formatINR(loanPaydown)}
                  className="calc-range"
                />
                <div className="slider-limits">
                  <span>₹0</span>
                  <span>
                    Active Loan Debt: {formatINR(totalLoanOutstanding)}
                  </span>
                </div>
              </div>
            </div>

            {/* Newly Unlocked Products */}
            <div className="score-sim-unlocks">
              <h3 className="sim-unlocks-title">
                Loan Eligibility at Projected Score
              </h3>
              {newlyEligibleProducts.length > 0 ? (
                <div className="unlocked-products-list">
                  <p className="unlock-success-msg">
                    🎉 Reaching a score of <strong>{simResult.projectedScore}</strong> unlocks pre-qualification for the following product(s):
                  </p>
                  {newlyEligibleProducts.map((p) => (
                    <div key={p.id} className="unlocked-product-card">
                      <div>
                        <div className="unlocked-name">{p.name}</div>
                        <div className="unlocked-rate">
                          Indicative Rate: {p.sortRate}% p.a. • Max:{" "}
                          {p.sortLimit ? formatINR(p.sortLimit) : "Based on income"}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="cta cta-primary cta-compact"
                        onClick={() => {
                          onClose();
                          onSelectProduct?.(p);
                        }}
                      >
                        View Product
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="no-unlocks-text">
                  {simResult.scoreDelta > 0
                    ? "Your projected score is improved! No new loans require this score threshold that you do not already qualify for."
                    : "Move the debt paydown sliders above to explore score advancement and unlock loan products."}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="modal-actions" style={{ marginTop: 24 }}>
          <button
            type="button"
            className="cta cta-secondary"
            onClick={() => {
              setCardPaydown(0);
              setLoanPaydown(0);
            }}
          >
            Reset Sliders
          </button>
          <button
            type="button"
            className="cta cta-primary"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

