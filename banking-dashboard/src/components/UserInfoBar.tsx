import type { JSX } from "react";
import { formatINR } from "../utils/format.js";
import type { User, Product, DueItem } from "../domain/types.js";
import { calculateNetWorth } from "../utils/scoreSim.js";
import NetWorthCard from "./NetWorthCard.js";
import { IconWallet, IconHome, IconCreditCard, IconClock } from "./icons.js";

export interface UserInfoBarProps {
  user: User | null;
  products?: Product[];
  dues?: DueItem[];
  onPayNow?: (due: DueItem) => void;
  onOpenScoreSim?: () => void;
}

export default function UserInfoBar({
  user,
  products = [],
  dues = [],
  onPayNow,
  onOpenScoreSim,
}: UserInfoBarProps): JSX.Element | null {
  if (!user) return null;

  const netWorthSummary = calculateNetWorth(user, products);

  // 1. Credit Card Calculations
  const creditLimit = user.accounts?.creditLimit || 0;
  const creditUsed = user.accounts?.creditUsed || 0;
  const creditPct =
    creditLimit > 0 ? Math.round((creditUsed / creditLimit) * 100) : 0;

  let creditColor = "var(--emerald)";
  let usageLabel = "Low usage";
  if (creditPct >= 70) {
    creditColor = "var(--crimson)";
    usageLabel = "High usage";
  } else if (creditPct >= 30) {
    creditColor = "var(--teal)";
    usageLabel = "Moderate usage";
  }

  // 2. Bank Balance Calculations
  const savings = user.accounts?.availableBalance || 0;
  const deposits = user.accounts?.fixedDeposits || 0;
  const investments = user.accounts?.investments || 0;
  const totalBalance = savings + deposits + investments;

  const segments: Array<{ label: string; amount: number; pct: number; color: string }> = [];
  if (totalBalance > 0) {
    if (savings > 0) {
      segments.push({
        label: "Savings",
        amount: savings,
        pct: (savings / totalBalance) * 100,
        color: "var(--navy)",
      });
    }
    if (deposits > 0) {
      segments.push({
        label: "Deposits",
        amount: deposits,
        pct: (deposits / totalBalance) * 100,
        color: "var(--teal)",
      });
    }
    if (investments > 0) {
      segments.push({
        label: "Investments",
        amount: investments,
        pct: (investments / totalBalance) * 100,
        color: "var(--emerald)",
      });
    }
  }

  // 3. Loans Calculations
  const activeLoans = products.filter(
    (p) => p.category === "loan" && user.holdings?.[p.id] === "Active"
  );

  const totalLoanOutstanding = activeLoans.reduce((sum, p) => {
    return sum + (typeof p.outstandingAmount === "number" ? p.outstandingAmount : 0);
  }, 0);

  let totalOriginalPrincipal = 0;
  let hasOriginalData = false;
  activeLoans.forEach((p) => {
    if (typeof p.originalAmount === "number" && p.originalAmount > 0) {
      totalOriginalPrincipal += p.originalAmount;
      hasOriginalData = true;
    }
  });

  const principalRemainingPct =
    hasOriginalData && totalOriginalPrincipal > 0
      ? Math.min(100, (totalLoanOutstanding / totalOriginalPrincipal) * 100)
      : null;

  const totalDuesAmount = dues.reduce((sum, d) => sum + d.amount, 0);

  return (
    <section
      id="user-info-bar"
      className="user-info-bar"
      aria-label={`Account overview for ${user.name}`}
    >
      <div className="wrap info-bar-inner">
        {/* Row of 4 Equal Height Modern Cards */}
        <div className="info-tiles-grid">
          {/* Tile 1: Total Balances */}
          <div className="info-stat-card border-top-emerald">
            <div className="stat-card-head">
              <div className="stat-icon-circle icon-circle-emerald">
                <IconWallet size={18} />
              </div>
              <span className="stat-caption-label">Total balances</span>
            </div>

            <div className="stat-card-body">
              <div className="stat-big-number info-tile-value">
                {formatINR(totalBalance)}
              </div>
              <div className="stat-helper-line">
                {segments.length > 0 ? (
                  <span>
                    Savings: {formatINR(savings)} • Deposits: {formatINR(deposits)}
                  </span>
                ) : (
                  <span>No active deposit accounts</span>
                )}
              </div>
            </div>

            {/* Mini Progress Bar */}
            {totalBalance > 0 && (
              <div className="stat-mini-bar" aria-hidden="true">
                <div className="mini-bar-track">
                  {segments.map((seg) => (
                    <div
                      key={seg.label}
                      className="mini-bar-fill"
                      style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                      title={`${seg.label}: ${formatINR(seg.amount)}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Screen Reader Alternative */}
            <div className="visually-hidden">
              Total balances: {formatINR(totalBalance)}. Comprising savings {formatINR(savings)}, deposits {formatINR(deposits)}, investments {formatINR(investments)}.
            </div>
          </div>

          {/* Tile 2: Active Loans */}
          <div className="info-stat-card border-top-teal">
            <div className="stat-card-head">
              <div className="stat-icon-circle icon-circle-teal">
                <IconHome size={18} />
              </div>
              <span className="stat-caption-label">Active loans</span>
              <span className="stat-badge-subtle">
                {activeLoans.length} {activeLoans.length === 1 ? "loan" : "loans"}
              </span>
            </div>

            <div className="stat-card-body">
              <div className="stat-big-number info-tile-value">
                {totalLoanOutstanding > 0 ? formatINR(totalLoanOutstanding) : "₹0"}
              </div>
              <div className="stat-helper-line">
                {user.existingEmi > 0 ? (
                  <span>Monthly EMI obligation: {formatINR(user.existingEmi)}/mo</span>
                ) : (
                  <span>No active monthly EMI commitments</span>
                )}
              </div>
            </div>

            {/* Principal payoff track if original data exists */}
            {hasOriginalData && principalRemainingPct !== null && (
              <div className="stat-mini-bar" aria-hidden="true">
                <div className="mini-bar-track">
                  <div
                    className="mini-bar-fill"
                    style={{ width: `${principalRemainingPct}%`, backgroundColor: "var(--teal)" }}
                  />
                </div>
              </div>
            )}

            <div className="visually-hidden">
              {activeLoans.length > 0
                ? `${activeLoans.length} active loans with total outstanding balance of ${formatINR(totalLoanOutstanding)} and monthly EMI of ${formatINR(user.existingEmi)}.`
                : "No active loans."}
            </div>
          </div>

          {/* Tile 3: Credit Utilisation */}
          <div className="info-stat-card border-top-accent" style={{ borderTopColor: creditColor }}>
            <div className="stat-card-head">
              <div className="stat-icon-circle" style={{ backgroundColor: `color-mix(in srgb, ${creditColor} 12%, transparent)` }}>
                <IconCreditCard size={18} style={{ color: creditColor }} />
              </div>
              <span className="stat-caption-label">Credit utilisation</span>
              <span className="stat-badge-subtle" style={{ color: creditColor }}>
                {usageLabel}
              </span>
            </div>

            <div className="stat-card-body">
              <div className="stat-big-number info-tile-value" style={{ color: creditColor }}>
                {creditLimit > 0 ? `${creditPct}%` : "0%"}
              </div>
              <div className="stat-helper-line">
                {creditLimit > 0 ? (
                  <span>
                    {formatINR(creditUsed)} used of {formatINR(creditLimit)} limit
                  </span>
                ) : (
                  <span>No active credit card limit</span>
                )}
              </div>
            </div>

            {creditLimit > 0 && (
              <div className="stat-mini-bar" aria-hidden="true">
                <div className="mini-bar-track">
                  <div
                    className="mini-bar-fill"
                    style={{ width: `${Math.min(100, creditPct)}%`, backgroundColor: creditColor }}
                  />
                </div>
              </div>
            )}

            <div className="visually-hidden">
              Credit card utilisation is {creditPct}%, {usageLabel}. {creditLimit > 0 ? `${formatINR(creditUsed)} used of ${formatINR(creditLimit)}.` : "No card."}
            </div>
          </div>

          {/* Tile 4: Upcoming Dues */}
          <div className="info-stat-card border-top-crimson">
            <div className="stat-card-head">
              <div className="stat-icon-circle icon-circle-crimson">
                <IconClock size={18} />
              </div>
              <span className="stat-caption-label">Upcoming dues</span>
              <span className="stat-badge-subtle">
                {dues.length} {dues.length === 1 ? "due" : "dues"}
              </span>
            </div>

            <div className="stat-card-body">
              <div className="stat-big-number info-tile-value">
                {dues.length > 0 ? formatINR(totalDuesAmount) : "₹0"}
              </div>
              <div className="stat-helper-line">
                {dues.length > 0 ? (
                  <span>
                    Earliest: {dues[0]?.productName} ({dues[0]?.formattedDueDate})
                  </span>
                ) : (
                  <span>All accounts are in good standing</span>
                )}
              </div>
            </div>

            {dues.length > 0 && onPayNow && (
              <div className="stat-card-action">
                <button
                  type="button"
                  className="cta-text-sm"
                  onClick={() => onPayNow(dues[0]!)}
                >
                  Pay earliest ({formatINR(dues[0]!.amount)}) →
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Net Worth Telemetry Card */}
        <div className="info-bar-net-worth-row">
          <NetWorthCard
            summary={netWorthSummary}
            onOpenScoreSim={onOpenScoreSim}
          />
        </div>
      </div>
    </section>
  );
}
