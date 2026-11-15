import { useState, type JSX } from "react";
import type { CategorySpend } from "../domain/types.js";
import { formatINR } from "../utils/format.js";

export interface SpendingDonutChartProps {
  categorySpends: CategorySpend[];
  totalSpend: number;
}

export default function SpendingDonutChart({
  categorySpends,
  totalSpend,
}: SpendingDonutChartProps): JSX.Element {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  // SVG ring geometry
  const radius = 80;
  const strokeWidth = 32;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  // Active hover info
  const activeSpend = categorySpends.find((c) => c.category === activeCategory);

  return (
    <div className="spending-donut-container">
      <div className="donut-visual-wrap">
        <svg
          className="spending-donut-svg"
          viewBox="0 0 240 240"
          role="img"
          aria-label={`Spending by Category Donut Chart. Total spend ${formatINR(totalSpend)}`}
        >
          {/* Background track circle */}
          <circle
            cx="120"
            cy="120"
            r={radius}
            fill="none"
            stroke="rgba(10, 37, 64, 0.08)"
            strokeWidth={strokeWidth}
          />

          {/* Donut Segments */}
          <g transform="rotate(-90 120 120)">
            {categorySpends.map((item) => {
              const segmentLength = (item.percentage / 100) * circumference;
              const dashoffset = -cumulativeOffset;
              cumulativeOffset += segmentLength;

              const isHighlighted =
                activeCategory === item.category || activeCategory === null;

              return (
                <circle
                  key={item.category}
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={
                    activeCategory === item.category
                      ? strokeWidth + 4
                      : strokeWidth
                  }
                  strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
                  strokeDashoffset={dashoffset}
                  strokeLinecap="butt"
                  opacity={isHighlighted ? 1 : 0.35}
                  style={{
                    transition:
                      "stroke-width 0.2s ease, opacity 0.2s ease",
                    cursor: "pointer",
                  }}
                  onMouseEnter={() => setActiveCategory(item.category)}
                  onMouseLeave={() => setActiveCategory(null)}
                  onFocus={() => setActiveCategory(item.category)}
                  onBlur={() => setActiveCategory(null)}
                  tabIndex={0}
                  aria-label={`${item.category}: ${formatINR(item.amount)} (${item.percentage}%)`}
                />
              );
            })}
          </g>

          {/* Central Donut Information */}
          <text
            x="120"
            y="112"
            textAnchor="middle"
            className="donut-center-sub"
            fill="var(--slate)"
          >
            {activeSpend ? activeSpend.category : "Total Spend"}
          </text>
          <text
            x="120"
            y="136"
            textAnchor="middle"
            className="donut-center-val"
            fill="var(--navy)"
          >
            {activeSpend ? formatINR(activeSpend.amount) : formatINR(totalSpend)}
          </text>
          {activeSpend && (
            <text
              x="120"
              y="154"
              textAnchor="middle"
              className="donut-center-pct"
              fill="var(--teal)"
              fontWeight="600"
              fontSize="12"
            >
              {activeSpend.percentage}% of debits
            </text>
          )}
        </svg>
      </div>

      {/* Accessible Interactive Legend */}
      <div className="donut-legend">
        <div className="legend-title">Categories</div>
        <ul className="legend-list" role="list">
          {categorySpends.map((item) => {
            const isHovered = activeCategory === item.category;
            return (
              <li
                key={item.category}
                className={`legend-item ${isHovered ? "active" : ""}`}
                onMouseEnter={() => setActiveCategory(item.category)}
                onMouseLeave={() => setActiveCategory(null)}
                tabIndex={0}
                onFocus={() => setActiveCategory(item.category)}
                onBlur={() => setActiveCategory(null)}
              >
                <div className="legend-item-left">
                  <span
                    className="legend-color-dot"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="legend-name">{item.category}</span>
                </div>
                <div className="legend-item-right">
                  <span className="legend-amt">{formatINR(item.amount)}</span>
                  <span className="legend-pct">{item.percentage}%</span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Screen Reader Table Equivalent */}
      <table className="visually-hidden">
        <caption>Category Spending Breakdown</caption>
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col">Amount</th>
            <th scope="col">Percentage</th>
          </tr>
        </thead>
        <tbody>
          {categorySpends.map((c) => (
            <tr key={c.category}>
              <td>{c.category}</td>
              <td>{formatINR(c.amount)}</td>
              <td>{c.percentage}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

