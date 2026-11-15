import type { JSX } from "react";
import type { CardSettings } from "../domain/types.js";
import { formatINR } from "../utils/format.js";

export interface CardControlsProps {
  settings: CardSettings;
  creditLimit: number;
  onUpdate: (updates: Partial<CardSettings>) => void;
  isSaving?: boolean;
}

export default function CardControls({
  settings,
  creditLimit,
  onUpdate,
  isSaving = false,
}: CardControlsProps): JSX.Element {
  const { isFrozen, internationalAllowed, transactionLimit } = settings;
  const maxLimit = Math.max(10000, creditLimit || 100000);

  return (
    <div className="card-controls-panel">
      <div className="controls-panel-header">
        <div>
          <h4 className="controls-title">Card Security & Spending Controls</h4>
          <p className="controls-sub">
            Instant freeze protections, usage channels, and domestic transaction limits.
          </p>
        </div>
        {isFrozen && (
          <span className="badge badge-crimson" style={{ alignSelf: "flex-start" }}>
            Card Frozen
          </span>
        )}
      </div>

      {isFrozen && (
        <div className="frozen-notice" role="alert">
          <span className="notice-icon" aria-hidden="true">
            ❄️
          </span>
          <div>
            <strong>Card is currently frozen</strong>
            <p>
              Point-of-sale swipes, ATM withdrawals, and online purchases are blocked.
              Scheduled bill payments and account pay actions remain operational.
            </p>
          </div>
        </div>
      )}

      <div className="controls-toggles-grid">
        {/* Toggle 1: Freeze / Unfreeze */}
        <div className="control-toggle-card">
          <div className="toggle-info">
            <span className="toggle-label">Instant Card Freeze</span>
            <span className="toggle-caption">
              Temporarily lock your card if misplaced or during travel.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isFrozen}
            disabled={isSaving}
            onClick={() => onUpdate({ isFrozen: !isFrozen })}
            className={`toggle-switch-btn ${isFrozen ? "checked" : ""}`}
            aria-label="Toggle card freeze status"
          >
            <span className="switch-thumb" />
          </button>
        </div>

        {/* Toggle 2: International Transactions */}
        <div className="control-toggle-card">
          <div className="toggle-info">
            <span className="toggle-label">International Usage</span>
            <span className="toggle-caption">
              Enable or disable overseas transactions and foreign currency billing.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={internationalAllowed}
            disabled={isSaving || isFrozen}
            onClick={() =>
              onUpdate({ internationalAllowed: !internationalAllowed })
            }
            className={`toggle-switch-btn ${internationalAllowed ? "checked" : ""}`}
            aria-label="Toggle international usage"
          >
            <span className="switch-thumb" />
          </button>
        </div>
      </div>

      {/* Slider: Daily / Per-Transaction Limit */}
      <div className="limit-slider-group">
        <div className="limit-slider-head">
          <label htmlFor="tx-limit-slider" className="limit-label">
            Per-Transaction Purchase Limit
          </label>
          <span className="limit-val-pill">
            {formatINR(transactionLimit || 50000)}
          </span>
        </div>
        <input
          id="tx-limit-slider"
          type="range"
          min={1000}
          max={maxLimit}
          step={1000}
          disabled={isSaving || isFrozen}
          value={transactionLimit || 50000}
          onChange={(e) => onUpdate({ transactionLimit: Number(e.target.value) })}
          aria-valuemin={1000}
          aria-valuemax={maxLimit}
          aria-valuenow={transactionLimit || 50000}
          aria-valuetext={formatINR(transactionLimit || 50000)}
          className="calc-range"
        />
        <div className="slider-limits">
          <span>₹1,000</span>
          <span>Max Limit: {formatINR(maxLimit)}</span>
        </div>
      </div>
    </div>
  );
}

