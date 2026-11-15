import type { JSX } from "react";
import { IconSearch, IconClose } from "./icons.js";

interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
}

export default function SearchBox({ value, onChange }: SearchBoxProps): JSX.Element {
  return (
    <div className="search modern-search-wrap">
      <label htmlFor="search" className="visually-hidden">Search products</label>
      <div className="search-input-shell">
        <span className="search-leading-icon" aria-hidden="true">
          <IconSearch size={18} />
        </span>
        <input
          id="search"
          type="search"
          className="modern-search-input"
          placeholder="Search products"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {value.length > 0 && (
          <button
            type="button"
            className="search-clear-btn"
            onClick={() => onChange("")}
            aria-label="Clear search input"
          >
            <IconClose size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
