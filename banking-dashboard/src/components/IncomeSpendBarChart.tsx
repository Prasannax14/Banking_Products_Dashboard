import { useState, type JSX } from "react";
import type { MonthlyIncomeSpend } from "../domain/types.js";
import { formatINR } from "../utils/format.js";

export interface IncomeSpendBarChartProps {
  data: MonthlyIncomeSpend[];
}

export default function IncomeSpendBarChart({
  data,
}: IncomeSpendBarChartProps): JSX.Element {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  // Layout parameters
  const svgWidth = 520;
  const svgHeight = 220;
  const padLeft = 60;
  const padRight = 20;
  const padTop = 30;
  const padBottom = 35;

  const chartW = svgWidth - padLeft - padRight;
  const chartH = svgHeight - padTop - padBottom;

  // Max value calculation for scaling
  const maxRecorded = Math.max(
    ...data.flatMap((d) => [d.income, d.spend]),
    10000
  );
  // Round up to clean step ceiling
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxRecorded)));
  const maxCeil = Math.ceil(maxRecorded / magnitude) * magnitude;

  const groupWidth = chartW / (data.length || 1);
  const barWidth = Math.min(22, groupWidth * 0.35);

  const hoveredItem = data.find((d) => d.month === hoveredMonth);

  return (
    <div className="income-spend-chart-container">
      <div className="chart-top-bar">
        <div className="chart-legend-row">
          <div className="chart-legend-badge">
            <span
              className="legend-color-dot"
              style={{ backgroundColor: "var(--emerald)" }}
              aria-hidden="true"
            />
            <span>Inflows (Salary / Credits)</span>
          </div>
          <div className="chart-legend-badge">
            <span
              className="legend-color-dot"
              style={{ backgroundColor: "var(--crimson)" }}
              aria-hidden="true"
            />
            <span>Outflows (Debits / Expenses)</span>
          </div>
        </div>

        {hoveredItem && (
          <div className="chart-live-tooltip" role="status" aria-live="polite">
            <strong>{hoveredItem.monthLabel} {hoveredItem.month.slice(0, 4)}:</strong> In:{" "}
            <span style={{ color: "var(--emerald)", fontWeight: 600 }}>
              {formatINR(hoveredItem.income)}
            </span>{" "}
            • Out:{" "}
            <span style={{ color: "var(--crimson)", fontWeight: 600 }}>
              {formatINR(hoveredItem.spend)}
            </span>{" "}
            • Net:{" "}
            <span style={{ fontWeight: 600 }}>
              {formatINR(hoveredItem.income - hoveredItem.spend)}
            </span>
          </div>
        )}
      </div>

      <div className="svg-responsive-wrap">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="income-spend-svg"
          role="img"
          aria-label="6-Month Income versus Spending Bar Chart"
        >
          {/* Horizontal Grid Lines */}
          {[0, 0.5, 1].map((pct) => {
            const y = padTop + chartH - pct * chartH;
            const val = Math.round(pct * maxCeil);
            return (
              <g key={pct} className="chart-grid-line">
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="rgba(10, 37, 64, 0.08)"
                  strokeDasharray={pct === 0 ? "none" : "4 4"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="var(--slate)"
                >
                  {val >= 100000 ? `₹${val / 100000}L` : `₹${val / 1000}k`}
                </text>
              </g>
            );
          })}

          {/* Bars grouped by month */}
          {data.map((item, idx) => {
            const groupCenterX = padLeft + (idx + 0.5) * groupWidth;
            const incomeH = maxCeil > 0 ? (item.income / maxCeil) * chartH : 0;
            const spendH = maxCeil > 0 ? (item.spend / maxCeil) * chartH : 0;

            const incomeX = groupCenterX - barWidth - 2;
            const incomeY = padTop + chartH - incomeH;

            const spendX = groupCenterX + 2;
            const spendY = padTop + chartH - spendH;

            const isHovered = hoveredMonth === item.month;

            return (
              <g
                key={item.month}
                className={`chart-bar-group ${isHovered ? "active" : ""}`}
                onMouseEnter={() => setHoveredMonth(item.month)}
                onMouseLeave={() => setHoveredMonth(null)}
                tabIndex={0}
                onFocus={() => setHoveredMonth(item.month)}
                onBlur={() => setHoveredMonth(null)}
                aria-label={`${item.monthLabel}: Income ${formatINR(item.income)}, Spend ${formatINR(item.spend)}`}
              >
                {/* Income Bar */}
                <rect
                  x={incomeX}
                  y={incomeY}
                  width={barWidth}
                  height={Math.max(2, incomeH)}
                  rx="3"
                  fill="var(--emerald)"
                  opacity={isHovered || !hoveredMonth ? 1 : 0.5}
                />

                {/* Spend Bar */}
                <rect
                  x={spendX}
                  y={spendY}
                  width={barWidth}
                  height={Math.max(2, spendH)}
                  rx="3"
                  fill="var(--crimson)"
                  opacity={isHovered || !hoveredMonth ? 1 : 0.5}
                />

                {/* Month label on X-axis */}
                <text
                  x={groupCenterX}
                  y={svgHeight - 12}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight={isHovered ? "700" : "500"}
                  fill={isHovered ? "var(--navy)" : "var(--slate)"}
                >
                  {item.monthLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Screen Reader Table Equivalent */}
      <table className="visually-hidden">
        <caption>6-Month Inflows and Outflows Breakdown</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Inflows (Income)</th>
            <th scope="col">Outflows (Spend)</th>
            <th scope="col">Net Savings</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <td>{d.monthLabel}</td>
              <td>{formatINR(d.income)}</td>
              <td>{formatINR(d.spend)}</td>
              <td>{formatINR(d.income - d.spend)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

