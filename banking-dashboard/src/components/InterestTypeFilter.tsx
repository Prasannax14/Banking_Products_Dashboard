import type { JSX } from "react";
import type { InterestType } from "../domain/types.js";
import { IconLock, IconWave, IconClose } from "./icons.js";

interface InterestTypeFilterProps {
  types: InterestType[];
  counts: Record<string, number>;
  active: string;
  onChange: (id: string) => void;
  userName?: string;
  eligibleOnly: boolean;
  onToggleEligibleOnly: (checked: boolean) => void;
}

export default function InterestTypeFilter({
  types,
  counts,
  active,
  onChange,
  userName,
  eligibleOnly,
  onToggleEligibleOnly,
}: InterestTypeFilterProps): JSX.Element {
  const hasActiveFilters = active !== "all" || eligibleOnly;

  return (
    <section className="interest modern-interest-panel" aria-labelledby="interest-heading">
      <div className="interest-header-row">
        <div>
          <h2 id="interest-heading" className="interest-heading">Loan interest types</h2>
          {userName && (
            <p className="elig-for-note">
              Showing underwriting eligibility for <strong>{userName}</strong>
            </p>
          )}
        </div>

        <div className="interest-controls">
          <label className="elig-only-toggle modern-checkbox-pill">
            <input
              type="checkbox"
              checked={eligibleOnly}
              onChange={(e) => onToggleEligibleOnly(e.target.checked)}
            />
            <span className="checkbox-pill-text">Eligible only</span>
          </label>
        </div>
      </div>

      {/* Two compact selectable cards with Icon */}
      <div className="interest-options modern-interest-cards">
        {types.map((t) => {
          const on = active === t.id;
          const isFixed = t.id === "fixed";
          return (
            <button
              key={t.id}
              type="button"
              className={"interest-option modern-rate-card" + (on ? " selected" : "")}
              aria-pressed={on}
              onClick={() => onChange(on ? "all" : t.id)}
            >
              <div className="rate-card-top">
                <div className="rate-card-icon-title">
                  <div className={"rate-icon-circle " + (isFixed ? "icon-fixed" : "icon-floating")}>
                    {isFixed ? <IconLock size={18} /> : <IconWave size={18} />}
                  </div>
                  <strong className="interest-label">{t.label}</strong>
                </div>
                <span className="interest-count badge-count">{counts[t.id] ?? 0} loans</span>
              </div>
              <p className="interest-desc">{t.description}</p>
            </button>
          );
        })}
      </div>

      {/* Active filter chips with Clear all link */}
      {hasActiveFilters && (
        <div className="active-filters-strip">
          <span className="active-filters-label">Active filters:</span>
          {active !== "all" && (
            <button
              type="button"
              className="filter-chip"
              onClick={() => onChange("all")}
              aria-label={`Remove ${active} rate filter`}
            >
              <span>{active === "fixed" ? "Fixed Rate" : "Floating Rate"}</span>
              <IconClose size={14} />
            </button>
          )}
          {eligibleOnly && (
            <button
              type="button"
              className="filter-chip"
              onClick={() => onToggleEligibleOnly(false)}
              aria-label="Remove eligible only filter"
            >
              <span>Eligible only</span>
              <IconClose size={14} />
            </button>
          )}
          <button
            type="button"
            className="clear-all-filters-btn"
            onClick={() => {
              onChange("all");
              onToggleEligibleOnly(false);
            }}
          >
            Clear all
          </button>
        </div>
      )}
    </section>
  );
}
