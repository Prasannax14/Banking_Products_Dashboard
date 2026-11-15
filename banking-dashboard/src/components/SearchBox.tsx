import type { JSX } from "react";

interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
}

export default function SearchBox({ value, onChange }: SearchBoxProps): JSX.Element {
  return (
    <div className="search">
      <label htmlFor="search" className="visually-hidden">Search products</label>
      <input
        id="search"
        type="search"
        placeholder="Search by name, category or status"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
