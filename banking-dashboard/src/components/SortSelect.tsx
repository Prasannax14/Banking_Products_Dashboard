import type { JSX } from "react";

interface SortSelectProps {
  value: string;
  onChange: (value: string) => void;
}

export default function SortSelect({ value, onChange }: SortSelectProps): JSX.Element {
  return (
    <div className="sort-control modern-sort-wrap">
      <label htmlFor="sort-select" className="sort-label">
        Sort by:
      </label>
      <div className="sort-select-shell">
        <select
          id="sort-select"
          className="sort-select modern-sort-select"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Sort products"
        >
          <option value="recommended">Recommended (default)</option>
          <option value="name">Name A-Z</option>
          <option value="rate">Lowest rate</option>
          <option value="limit">Highest limit</option>
        </select>
        <span className="sort-select-arrow" aria-hidden="true">▾</span>
      </div>
    </div>
  );
}
