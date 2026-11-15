import type { JSX } from "react";
import type { NetWorthSummary } from "../domain/types.js";
import { formatINR } from "../utils/format.js";

export interface NetWorthCardProps {
  summary: NetWorthSummary;
  onOpenScoreSim?: () => void;
}

export default function NetWorthCard({
  summary,
  onOpenScoreSim,
}: NetWorthCardProps): JSX.Element {
  const {
    savings,
    deposits,
    investments,
    totalAssets,
    loansOutstanding,
    creditUsed,
    totalLiabilities,
    netWorth,
  } = summary;

  // Breakdown bar proportions
  const denominator = Math.max(1, totalAssets + totalLiabilities);
  const assetsPct = Math.round((totalAssets / denominator) * 100);
  const liabilitiesPct = 100 - assetsPct;

  const isPositive = netWorth >= 0;

  return (
    <div className="telemetry-card net-worth-card">
      <div className="telemetry-header">
        <div>
          <span className="telemetry-sub">Total Financial Health</span>
          <div className="telemetry-title-row">
            <h3 className="telemetry-title">Estimated Net Worth</h3>
            <span
              className={`badge ${isPositive ? "badge-emerald" : "badge-crimson"}`}
              style={{ marginLeft: 8 }}
            >
              {isPositive ? "Positive Equity" : "Leveraged Profile"}
            </span>
          </div>
        </div>

        {onOpenScoreSim && (
          <button
            type="button"
            className="cta cta-secondary cta-compact"
            onClick={onOpenScoreSim}
            aria-label="Open Credit Score Simulator"
          >
            Simulate Score ⚡
          </button>
        )}
      </div>

      <div className="net-worth-amount-row">
        <span
          className="net-worth-headline"
          style={{
            color: isPositive ? "var(--navy)" : "var(--crimson)",
          }}
        >
          {formatINR(netWorth)}
        </span>
        <span className="net-worth-formula-tag">
          {formatINR(totalAssets)} Assets − {formatINR(totalLiabilities)} Debt
        </span>
      </div>

      {/* Visual Breakdown Ratio Bar */}
      <div
        className="net-worth-ratio-bar"
        role="progressbar"
        aria-label={`Assets vs Liabilities ratio: ${assetsPct}% assets, ${liabilitiesPct}% liabilities`}
        aria-valuenow={assetsPct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="ratio-segment assets-seg"
          style={{ width: `${assetsPct}%` }}
          title={`Total Assets: ${formatINR(totalAssets)} (${assetsPct}%)`}
        />
        <div
          className="ratio-segment liabilities-seg"
          style={{ width: `${liabilitiesPct}%` }}
          title={`Total Liabilities: ${formatINR(totalLiabilities)} (${liabilitiesPct}%)`}
        />
      </div>

      {/* Detailed Dual Breakdown Columns */}
      <div className="net-worth-columns">
        {/* Assets Column */}
        <div className="net-worth-col assets-col">
          <div className="col-header">
            <span className="col-dot dot-assets" aria-hidden="true" />
            <span className="col-name">Total Assets</span>
            <span className="col-total">{formatINR(totalAssets)}</span>
          </div>
          <ul className="col-list">
            <li>
              <span>Available Savings</span>
              <span>{formatINR(savings)}</span>
            </li>
            <li>
              <span>Fixed Deposits</span>
              <span>{formatINR(deposits)}</span>
            </li>
            <li>
              <span>Mutual Funds & Wealth</span>
              <span>{formatINR(investments)}</span>
            </li>
          </ul>
        </div>

        {/* Liabilities Column */}
        <div className="net-worth-col liabilities-col">
          <div className="col-header">
            <span className="col-dot dot-liabilities" aria-hidden="true" />
            <span className="col-name">Total Liabilities</span>
            <span className="col-total">{formatINR(totalLiabilities)}</span>
          </div>
          <ul className="col-list">
            <li>
              <span>Active Loan Balances</span>
              <span>{formatINR(loansOutstanding)}</span>
            </li>
            <li>
              <span>Credit Card Balance Used</span>
              <span>{formatINR(creditUsed)}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

