import { useState, useMemo, useId, type JSX } from "react";
import type { Product, EligibilityResult } from "../domain/types.js";
import {
  generateAmortizationSchedule,
  generateAmortizationCsv,
  type LumpSum,
} from "../utils/amortization.js";
import { formatINR } from "../utils/format.js";

export interface AmortizationScheduleProps {
  product: Product;
  eligibility?: EligibilityResult | null;
}

export default function AmortizationSchedule({
  product,
  eligibility,
}: AmortizationScheduleProps): JSX.Element {
  const componentId = useId();

  // Derived or default loan parameters
  const initialPrincipal = useMemo(() => {
    if (eligibility?.maxAmount) return eligibility.maxAmount;
    if (product.sortLimit) return product.sortLimit;
    return 1000000;
  }, [eligibility, product]);

  const annualRate = useMemo(() => {
    if (eligibility?.indicativeRate) return eligibility.indicativeRate;
    if (product.sortRate) return product.sortRate;
    return 8.0;
  }, [eligibility, product]);

  const initialTenure = useMemo(() => {
    if (eligibility?.tenureMonths) return eligibility.tenureMonths;
    if (product.eligibility?.tenureMonths) return product.eligibility.tenureMonths;
    return 120;
  }, [eligibility, product]);

  // Simulation State
  const principal = initialPrincipal;
  const tenureMonths = initialTenure;
  const [extraMonthly, setExtraMonthly] = useState<number>(0);
  const [lumpSums, setLumpSums] = useState<LumpSum[]>([]);
  const [newLumpMonth, setNewLumpMonth] = useState<number>(12);
  const [newLumpAmount, setNewLumpAmount] = useState<number>(50000);
  const [showLumpForm, setShowLumpForm] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"yearly" | "monthly">("yearly");
  const [monthlyPage, setMonthlyPage] = useState<number>(1);
  const [activeTooltipIndex, setActiveTooltipIndex] = useState<number | null>(null);

  // Compute Amortization Schedule
  const result = useMemo(() => {
    return generateAmortizationSchedule(principal, annualRate, tenureMonths, {
      extraMonthly,
      lumpSums,
    });
  }, [principal, annualRate, tenureMonths, extraMonthly, lumpSums]);

  const handleAddLumpSum = (e: React.FormEvent) => {
    e.preventDefault();
    if (newLumpAmount <= 0) return;
    setLumpSums((prev) => [
      ...prev,
      { month: Math.min(tenureMonths, Math.max(1, newLumpMonth)), amount: newLumpAmount },
    ]);
    setShowLumpForm(false);
  };

  const handleRemoveLumpSum = (index: number) => {
    setLumpSums((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDownloadCsv = () => {
    const csvContent = generateAmortizationCsv(result, product.name);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `prasanna-${product.id}-amortization.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Aggregate yearly rows
  const yearlySchedule = useMemo(() => {
    const years: Array<{
      year: number;
      payment: number;
      principal: number;
      interest: number;
      endingBalance: number;
    }> = [];

    let curYear = 1;
    let yPayment = 0;
    let yPrincipal = 0;
    let yInterest = 0;
    let endingBalance = principal;

    for (const row of result.schedule) {
      yPayment += row.payment;
      yPrincipal += row.principalPaid;
      yInterest += row.interestPaid;
      endingBalance = row.remainingBalance;

      if (row.month % 12 === 0 || row.remainingBalance === 0) {
        years.push({
          year: curYear,
          payment: yPayment,
          principal: yPrincipal,
          interest: yInterest,
          endingBalance,
        });
        curYear += 1;
        yPayment = 0;
        yPrincipal = 0;
        yInterest = 0;
      }
    }

    if (yPayment > 0 && endingBalance > 0) {
      years.push({
        year: curYear,
        payment: yPayment,
        principal: yPrincipal,
        interest: yInterest,
        endingBalance,
      });
    }

    return years;
  }, [result.schedule, principal]);

  // Paginated monthly rows
  const pageSize = 12;
  const totalMonthlyPages = Math.ceil(result.schedule.length / pageSize) || 1;
  const paginatedMonthly = useMemo(() => {
    const start = (monthlyPage - 1) * pageSize;
    return result.schedule.slice(start, start + pageSize);
  }, [result.schedule, monthlyPage]);

  // Format Time Saved string
  const formatTimeSaved = (months: number) => {
    if (months === 0) return "No time saved";
    const yrs = Math.floor(months / 12);
    const mos = months % 12;
    if (yrs > 0 && mos > 0) return `${yrs} yr ${mos} mo earlier`;
    if (yrs > 0) return `${yrs} year${yrs > 1 ? "s" : ""} earlier`;
    return `${mos} month${mos > 1 ? "s" : ""} earlier`;
  };

  // Chart dimensions & scaling
  const chartW = 540;
  const chartH = 180;
  const padL = 60;
  const padR = 20;
  const padT = 20;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const maxMonths = Math.max(result.baselineSchedule.length, result.schedule.length, 1);
  const maxBal = principal || 1000000;

  // Chart coordinate helpers
  const getX = (m: number) => padL + (m / maxMonths) * innerW;
  const getY = (bal: number) => padT + innerH - (bal / maxBal) * innerH;

  // Generate SVG path for Baseline curve
  const baselinePath = useMemo(() => {
    if (result.baselineSchedule.length === 0) return "";
    let d = `M ${getX(0)} ${getY(principal)}`;
    for (const r of result.baselineSchedule) {
      d += ` L ${getX(r.month)} ${getY(r.remainingBalance)}`;
    }
    return d;
  }, [result.baselineSchedule, principal, maxMonths, maxBal]);

  // Generate SVG path for Accelerated curve & Area fill
  const { accelPath, accelArea } = useMemo(() => {
    if (result.schedule.length === 0) return { accelPath: "", accelArea: "" };
    let path = `M ${getX(0)} ${getY(principal)}`;
    let area = `M ${getX(0)} ${getY(0)} L ${getX(0)} ${getY(principal)}`;

    for (const r of result.schedule) {
      const x = getX(r.month);
      const y = getY(r.remainingBalance);
      path += ` L ${x} ${y}`;
      area += ` L ${x} ${y}`;
    }

    const lastX = getX(result.schedule[result.schedule.length - 1]?.month ?? maxMonths);
    area += ` L ${lastX} ${getY(0)} Z`;

    return { accelPath: path, accelArea: area };
  }, [result.schedule, principal, maxMonths, maxBal]);

  const activeHoverRow = activeTooltipIndex !== null && result.schedule[activeTooltipIndex]
    ? result.schedule[activeTooltipIndex]
    : null;

  const baselineHoverRow = activeTooltipIndex !== null && result.baselineSchedule[activeTooltipIndex]
    ? result.baselineSchedule[activeTooltipIndex]
    : null;

  return (
    <div className="amortization-container" aria-labelledby={`${componentId}-heading`}>
      <div className="amortization-header">
        <div>
          <h3 id={`${componentId}-heading`} className="amortization-title">
            Amortization & Prepayment Simulator
          </h3>
          <p className="amortization-subtitle">
            Simulate accelerated payoffs, extra monthly contributions, and lump sum savings in real time.
          </p>
        </div>
        <button
          type="button"
          className="cta cta-secondary download-csv-btn"
          onClick={handleDownloadCsv}
          aria-label={`Download amortization schedule CSV for ${product.name}`}
        >
          <span>📥 Download schedule (CSV)</span>
        </button>
      </div>

      {/* Prepayment Controls */}
      <div className="simulator-controls">
        <div className="calc-group">
          <div className="calc-slider-header">
            <label htmlFor={`${componentId}-extra`}>Extra Monthly Payment</label>
            <output htmlFor={`${componentId}-extra`} className="calc-live-value">
              {extraMonthly > 0 ? `+${formatINR(extraMonthly)}/mo` : "₹0 (Baseline)"}
            </output>
          </div>
          <input
            id={`${componentId}-extra`}
            type="range"
            min={0}
            max={50000}
            step={1000}
            value={extraMonthly}
            aria-valuetext={formatINR(extraMonthly)}
            onChange={(e) => setExtraMonthly(Number(e.target.value))}
          />
          <div className="calc-slider-limits">
            <span>₹0</span>
            <span>+₹25,000</span>
            <span>+₹50,000/mo</span>
          </div>
        </div>

        {/* Lump Sum Prepayments Section */}
        <div className="lump-sum-box">
          <div className="lump-sum-header">
            <span className="lump-sum-title">One-Time Lump Sum Payments</span>
            {!showLumpForm && (
              <button
                type="button"
                className="cta cta-secondary add-lump-btn"
                onClick={() => setShowLumpForm(true)}
              >
                + Add lump sum
              </button>
            )}
          </div>

          {showLumpForm && (
            <form onSubmit={handleAddLumpSum} className="lump-sum-form">
              <div className="lump-field">
                <label htmlFor={`${componentId}-lump-month`}>In Month</label>
                <input
                  id={`${componentId}-lump-month`}
                  type="number"
                  min={1}
                  max={tenureMonths}
                  value={newLumpMonth}
                  onChange={(e) => setNewLumpMonth(Number(e.target.value))}
                  className="form-input"
                />
              </div>
              <div className="lump-field">
                <label htmlFor={`${componentId}-lump-amount`}>Amount (₹)</label>
                <input
                  id={`${componentId}-lump-amount`}
                  type="number"
                  min={5000}
                  step={5000}
                  value={newLumpAmount}
                  onChange={(e) => setNewLumpAmount(Number(e.target.value))}
                  className="form-input"
                />
              </div>
              <div className="lump-form-actions">
                <button type="submit" className="cta cta-primary">Add</button>
                <button
                  type="button"
                  className="cta cta-secondary"
                  onClick={() => setShowLumpForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {lumpSums.length > 0 && (
            <div className="lump-tags">
              {lumpSums.map((l, idx) => (
                <span key={idx} className="lump-tag">
                  Month {l.month}: <strong>{formatINR(l.amount)}</strong>
                  <button
                    type="button"
                    className="remove-lump-btn"
                    onClick={() => handleRemoveLumpSum(idx)}
                    aria-label={`Remove lump sum for month ${l.month}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Simulation Key Metrics */}
      <div className="savings-summary-grid">
        <div className="savings-card highlight-green">
          <span className="savings-label">Interest Saved</span>
          <span className="savings-val">{formatINR(result.interestSaved)}</span>
          <span className="savings-hint">
            {result.baselineTotalInterest > 0
              ? `${Math.round((result.interestSaved / result.baselineTotalInterest) * 100)}% savings`
              : "0%"}
          </span>
        </div>
        <div className="savings-card highlight-teal">
          <span className="savings-label">Time Saved</span>
          <span className="savings-val">{formatTimeSaved(result.monthsSaved)}</span>
          <span className="savings-hint">
            {result.monthsSaved > 0
              ? `Done in ${result.effectiveTenureMonths} mos (vs ${result.baselineSchedule.length} mos)`
              : "Full term"}
          </span>
        </div>
        <div className="savings-card">
          <span className="savings-label">Total Outflow</span>
          <span className="savings-val">{formatINR(principal + result.actualTotalInterest)}</span>
          <span className="savings-hint">Principal + Net Interest</span>
        </div>
      </div>

      {/* Interactive Payoff Curve Comparison Chart */}
      <div className="amortization-chart-container">
        <div className="chart-masthead">
          <span className="chart-title">Balance Payoff Trajectory</span>
          <div className="chart-legend">
            <span className="legend-item legend-baseline">
              <span className="legend-line" /> Baseline ({result.baselineSchedule.length}m)
            </span>
            <span className="legend-item legend-accel">
              <span className="legend-line" /> Accelerated ({result.effectiveTenureMonths}m)
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="payoff-svg"
          role="img"
          aria-label="Amortization comparison chart illustrating baseline loan payoff vs accelerated payoff"
          onMouseLeave={() => setActiveTooltipIndex(null)}
        >
          <defs>
            <linearGradient id={`${componentId}-accelGrad`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--teal)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--emerald)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid Lines */}
          <line x1={padL} y1={getY(0)} x2={chartW - padR} y2={getY(0)} stroke="var(--line)" strokeWidth="1" />
          <line x1={padL} y1={getY(maxBal / 2)} x2={chartW - padR} y2={getY(maxBal / 2)} stroke="var(--line)" strokeDasharray="3 3" />
          <line x1={padL} y1={getY(maxBal)} x2={chartW - padR} y2={getY(maxBal)} stroke="var(--line)" strokeDasharray="3 3" />

          {/* Axis Labels */}
          <text x={padL - 8} y={getY(maxBal) + 4} textAnchor="end" className="svg-axis-label">
            {formatINR(maxBal)}
          </text>
          <text x={padL - 8} y={getY(maxBal / 2) + 4} textAnchor="end" className="svg-axis-label">
            {formatINR(maxBal / 2)}
          </text>
          <text x={padL - 8} y={getY(0)} textAnchor="end" className="svg-axis-label">
            ₹0
          </text>

          <text x={getX(0)} y={chartH - 8} textAnchor="start" className="svg-axis-label">
            Month 0
          </text>
          <text x={getX(maxMonths)} y={chartH - 8} textAnchor="end" className="svg-axis-label">
            {maxMonths}m
          </text>

          {/* Area Fill */}
          <path d={accelArea} fill={`url(#${componentId}-accelGrad)`} />

          {/* Baseline Curve */}
          <path
            d={baselinePath}
            fill="none"
            stroke="var(--slate)"
            strokeWidth="2"
            strokeDasharray="4 4"
            className="chart-baseline-curve"
          />

          {/* Accelerated Curve */}
          <path
            d={accelPath}
            fill="none"
            stroke="var(--teal)"
            strokeWidth="2.5"
            className="chart-accel-curve"
          />

          {/* Interactive Mouse Hover Overlay Columns */}
          {result.schedule.map((r, idx) => {
            const x = getX(r.month);
            const stepW = Math.max(6, innerW / maxMonths);
            return (
              <rect
                key={r.month}
                x={x - stepW / 2}
                y={padT}
                width={stepW}
                height={innerH}
                fill="transparent"
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setActiveTooltipIndex(idx)}
                onFocus={() => setActiveTooltipIndex(idx)}
                tabIndex={0}
                aria-label={`Month ${r.month}: Balance ${formatINR(r.remainingBalance)}`}
              />
            );
          })}

          {/* Active Hover Marker Line and Points */}
          {activeHoverRow && (
            <g className="chart-active-marker">
              <line
                x1={getX(activeHoverRow.month)}
                y1={padT}
                x2={getX(activeHoverRow.month)}
                y2={getY(0)}
                stroke="var(--navy)"
                strokeWidth="1.5"
                strokeDasharray="2 2"
              />
              <circle
                cx={getX(activeHoverRow.month)}
                cy={getY(activeHoverRow.remainingBalance)}
                r="4.5"
                fill="var(--teal)"
                stroke="#ffffff"
                strokeWidth="2"
              />
              {baselineHoverRow && (
                <circle
                  cx={getX(baselineHoverRow.month)}
                  cy={getY(baselineHoverRow.remainingBalance)}
                  r="4"
                  fill="var(--slate)"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              )}
            </g>
          )}
        </svg>

        {/* Live Hover Tooltip */}
        {activeHoverRow && (
          <div className="chart-tooltip" role="status">
            <strong>Month {activeHoverRow.month}</strong> (Year {Math.ceil(activeHoverRow.month / 12)})
            <div className="tooltip-row">
              <span>Accelerated Balance:</span>
              <strong>{formatINR(activeHoverRow.remainingBalance)}</strong>
            </div>
            {baselineHoverRow && (
              <div className="tooltip-row">
                <span>Baseline Balance:</span>
                <span>{formatINR(baselineHoverRow.remainingBalance)}</span>
              </div>
            )}
            <div className="tooltip-row">
              <span>Interest paid to date:</span>
              <span>{formatINR(activeHoverRow.totalInterestSoFar)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Schedule Table (Yearly vs Monthly Toggle) */}
      <div className="schedule-table-card">
        <div className="table-controls-bar">
          <div className="view-mode-toggle" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "yearly"}
              className={`mode-btn ${viewMode === "yearly" ? "active" : ""}`}
              onClick={() => setViewMode("yearly")}
            >
              Yearly Summary ({yearlySchedule.length} years)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "monthly"}
              className={`mode-btn ${viewMode === "monthly" ? "active" : ""}`}
              onClick={() => {
                setViewMode("monthly");
                setMonthlyPage(1);
              }}
            >
              Monthly Breakdown ({result.schedule.length} months)
            </button>
          </div>
        </div>

        <div className="table-scroll-wrap">
          {viewMode === "yearly" ? (
            <table className="schedule-table" aria-label="Yearly amortization schedule summary">
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Total Paid</th>
                  <th scope="col">Principal</th>
                  <th scope="col">Interest</th>
                  <th scope="col">Ending Balance</th>
                </tr>
              </thead>
              <tbody>
                {yearlySchedule.map((row) => (
                  <tr key={row.year}>
                    <td className="col-period">Year {row.year}</td>
                    <td>{formatINR(row.payment)}</td>
                    <td className="col-principal">{formatINR(row.principal)}</td>
                    <td className="col-interest">{formatINR(row.interest)}</td>
                    <td className="col-balance">{formatINR(row.endingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="schedule-table" aria-label="Monthly amortization schedule table">
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Payment</th>
                  <th scope="col">Principal</th>
                  <th scope="col">Interest</th>
                  <th scope="col">Remaining Balance</th>
                </tr>
              </thead>
              <tbody>
                {paginatedMonthly.map((row) => (
                  <tr key={row.month}>
                    <td className="col-period">Month {row.month}</td>
                    <td>{formatINR(row.payment)}</td>
                    <td className="col-principal">{formatINR(row.principalPaid)}</td>
                    <td className="col-interest">{formatINR(row.interestPaid)}</td>
                    <td className="col-balance">{formatINR(row.remainingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {viewMode === "monthly" && totalMonthlyPages > 1 && (
          <div className="table-pagination">
            <button
              type="button"
              className="cta cta-secondary page-btn"
              disabled={monthlyPage === 1}
              onClick={() => setMonthlyPage((p) => Math.max(1, p - 1))}
            >
              Previous 12 months
            </button>
            <span className="page-indicator">
              Page {monthlyPage} of {totalMonthlyPages}
            </span>
            <button
              type="button"
              className="cta cta-secondary page-btn"
              disabled={monthlyPage === totalMonthlyPages}
              onClick={() => setMonthlyPage((p) => Math.min(totalMonthlyPages, p + 1))}
            >
              Next 12 months
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
