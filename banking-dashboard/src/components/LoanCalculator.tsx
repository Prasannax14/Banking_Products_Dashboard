import { useState, type JSX } from "react";
import { formatINR } from "../utils/format.js";
import { calculateEmi, emiAfterRateRise } from "../utils/emi.js";
import type { Product, EligibilityResult } from "../domain/types.js";
import { IconLock, IconWave, IconAlertTriangle } from "./icons.js";

export interface LoanCalculatorProps {
  product: Product;
  eligibility?: EligibilityResult | null;
}

export default function LoanCalculator({ product, eligibility }: LoanCalculatorProps): JSX.Element {
  const isEligible = eligibility?.result === "eligible";
  const isNotEligible = eligibility?.result === "not_eligible";
  const isFloating = product.interestType === "floating";

  const minAmount = product.eligibility?.minLoanAmount || 50000;
  const maxAmount = isEligible && eligibility?.maxAmount != null
    ? Math.max(minAmount, eligibility.maxAmount)
    : (product.sortLimit || product.eligibility?.minLoanAmount || 500000);

  const maxTenure = product.eligibility?.tenureMonths || 60;
  const minTenure = 12;

  const indicativeRate = eligibility?.indicativeRate ?? product.sortRate ?? 8.0;

  // Amount slider state
  const [amount, setAmount] = useState(() => {
    if (isEligible && eligibility?.maxAmount != null) return eligibility.maxAmount;
    return Math.min(maxAmount, Math.max(minAmount, 500000));
  });

  // Tenure slider state (months)
  const [tenure, setTenure] = useState(maxTenure);

  // Rate shock slider state (% rise)
  const [rateRise, setRateRise] = useState(0);

  // Clamp amount if bounds change
  const currentAmount = Math.min(maxAmount, Math.max(minAmount, amount));
  const currentTenure = Math.min(maxTenure, Math.max(minTenure, tenure));

  const emiData = calculateEmi(currentAmount, indicativeRate, currentTenure);
  const shockData = isFloating
    ? emiAfterRateRise(currentAmount, indicativeRate, currentTenure, rateRise)
    : null;

  const tenureYears = currentTenure / 12;
  const tenureText = `${tenureYears} ${tenureYears === 1 ? "year" : "years"} (${currentTenure} months)`;

  // Slider step for amount
  const amountStep = minAmount >= 100000 ? 50000 : 10000;

  return (
    <section className="loan-calculator modern-loan-calculator" aria-labelledby="loan-calc-heading">
      <div className="calc-header">
        <h3 id="loan-calc-heading" className="calc-title">Loan EMI Calculator</h3>
        {isNotEligible && (
          <span className="calc-badge calc-badge-indicative" role="note">
            Indicative only
          </span>
        )}
      </div>

      {isNotEligible && (
        <div className="calc-note-box" role="note">
          <IconAlertTriangle size={18} className="calc-note-icon" />
          <p className="calc-note">
            <strong>Indicative only:</strong> You do not currently meet the baseline eligibility criteria for this loan. Figures below are for illustration based on standard retail terms.
          </p>
        </div>
      )}

      {/* Modern Sliders with Pills */}
      <div className="calc-controls modern-calc-controls">
        {/* Loan Amount Slider */}
        <div className="calc-field modern-calc-field">
          <div className="calc-field-head">
            <label htmlFor="calc-amount-slider" className="calc-label">
              Loan amount
            </label>
            <span className="calc-value-pill" aria-live="polite">
              {formatINR(currentAmount)}
            </span>
          </div>
          <input
            id="calc-amount-slider"
            type="range"
            min={minAmount}
            max={maxAmount}
            step={amountStep}
            value={currentAmount}
            aria-valuemin={minAmount}
            aria-valuemax={maxAmount}
            aria-valuenow={currentAmount}
            aria-valuetext={formatINR(currentAmount)}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="calc-slider modern-range-slider"
          />
          <div className="calc-range-limits" aria-hidden="true">
            <span>Min: {formatINR(minAmount)}</span>
            <span>Max: {formatINR(maxAmount)}</span>
          </div>
        </div>

        {/* Tenure Slider */}
        <div className="calc-field modern-calc-field">
          <div className="calc-field-head">
            <label htmlFor="calc-tenure-slider" className="calc-label">
              Tenure
            </label>
            <span className="calc-value-pill" aria-live="polite">
              {tenureText}
            </span>
          </div>
          <input
            id="calc-tenure-slider"
            type="range"
            min={minTenure}
            max={maxTenure}
            step={12}
            value={currentTenure}
            aria-valuemin={minTenure}
            aria-valuemax={maxTenure}
            aria-valuenow={currentTenure}
            aria-valuetext={tenureText}
            onChange={(e) => setTenure(Number(e.target.value))}
            className="calc-slider modern-range-slider"
          />
          <div className="calc-range-limits" aria-hidden="true">
            <span>1 year</span>
            <span>{maxTenure / 12} years</span>
          </div>
        </div>

        {/* Rate Shock Slider (Floating loans only) */}
        {isFloating ? (
          <div className="calc-field calc-field-shock modern-calc-field">
            <div className="calc-field-head">
              <label htmlFor="calc-rate-shock-slider" className="calc-label">
                If the rate rises by
              </label>
              <span className="calc-value-pill calc-pill-shock" aria-live="polite">
                +{rateRise.toFixed(2)}% ({(indicativeRate + rateRise).toFixed(2)}% p.a.)
              </span>
            </div>
            <input
              id="calc-rate-shock-slider"
              type="range"
              min={0}
              max={3.0}
              step={0.25}
              value={rateRise}
              aria-valuemin={0}
              aria-valuemax={3.0}
              aria-valuenow={rateRise}
              aria-valuetext={`+${rateRise.toFixed(2)}%`}
              onChange={(e) => setRateRise(Number(e.target.value))}
              className="calc-slider modern-range-slider range-shock"
            />
            <div className="calc-range-limits" aria-hidden="true">
              <span>0% (base)</span>
              <span>+3.00% stress test</span>
            </div>
          </div>
        ) : (
          <div className="calc-fixed-note" role="note">
            <IconLock size={16} />
            <span>Rate locked for the full term. Your EMI will not change.</span>
          </div>
        )}
      </div>

      {/* Three Stat Tiles Breakdown */}
      <div className="calc-stat-tiles-row">
        <div className="calc-stat-tile tile-primary-emi">
          <span className="calc-stat-label">Monthly EMI</span>
          <span className="calc-stat-number">{formatINR(emiData.emi)}/mo</span>
          <span className="calc-stat-sub">at {indicativeRate.toFixed(2)}% p.a. (indicative)</span>
        </div>
        <div className="calc-stat-tile">
          <span className="calc-stat-label">Total interest</span>
          <span className="calc-stat-number">{formatINR(emiData.totalInterest)}</span>
          <span className="calc-stat-sub">across full loan tenure</span>
        </div>
        <div className="calc-stat-tile">
          <span className="calc-stat-label">Total payable</span>
          <span className="calc-stat-number">{formatINR(emiData.totalPayable)}</span>
          <span className="calc-stat-sub">principal + total interest</span>
        </div>
      </div>

      {/* Rate rise shock outcome */}
      {isFloating && rateRise > 0 && shockData && (
        <div className="calc-shock-result modern-shock-box" role="region" aria-label="Rate rise impact">
          <div className="shock-box-header">
            <IconWave size={18} />
            <p className="calc-shock-title">Rate Shock Stress Test (+{rateRise.toFixed(2)}%)</p>
          </div>
          <div className="shock-tiles-grid">
            <div className="shock-tile">
              <span className="shock-tile-label">EMI now</span>
              <span className="shock-tile-val">{formatINR(shockData.emi)}/mo</span>
            </div>
            <div className="shock-tile">
              <span className="shock-tile-label">EMI after rise</span>
              <span className="shock-tile-val shock-highlight">{formatINR(shockData.shockedEmi)}/mo</span>
            </div>
            <div className="shock-tile">
              <span className="shock-tile-label">Monthly difference</span>
              <span className="shock-tile-val shock-diff">+{formatINR(shockData.monthlyDifference)}/mo</span>
            </div>
            <div className="shock-tile">
              <span className="shock-tile-label">Extra total interest</span>
              <span className="shock-tile-val shock-diff">+{formatINR(shockData.extraTotalInterest)}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
