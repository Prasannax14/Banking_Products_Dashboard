import { useState, useRef, useEffect, type JSX } from "react";
import type { DueItem } from "../domain/types.js";
import { formatINR } from "../utils/format.js";

interface MastheadAlertBellProps {
  dues: DueItem[];
  onPayNow: (due: DueItem) => void;
  currentDateStr: string;
}

export default function MastheadAlertBell({
  dues,
  onPayNow,
  currentDateStr,
}: MastheadAlertBellProps): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Critical count = overdue + urgent
  const criticalCount = dues.filter(
    (d) => d.severity === "overdue" || d.severity === "urgent"
  ).length;

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="masthead-bell-wrapper">
      <button
        type="button"
        className={`masthead-bell-btn ${criticalCount > 0 ? "has-urgent" : ""}`}
        aria-label={`View alerts and dues. ${criticalCount} urgent or overdue items.`}
        aria-expanded={isOpen}
        aria-haspopup="true"
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13.73 21a2 2 0 0 1-3.46 0"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {criticalCount > 0 && (
          <span className="bell-badge" aria-hidden="true">
            {criticalCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="bell-popover" role="dialog" aria-label="Upcoming financial dues">
          <div className="bell-popover-header">
            <div>
              <h4 className="popover-title">Upcoming & Overdue Dues</h4>
              <p className="popover-subtitle">
                Simulated as of: <strong>{currentDateStr}</strong>
              </p>
            </div>
            <button
              type="button"
              className="popover-close-btn"
              aria-label="Close dues list"
              onClick={() => setIsOpen(false)}
            >
              ✕
            </button>
          </div>

          <div className="popover-body">
            {dues.length === 0 ? (
              <p className="popover-empty">All accounts are current. No pending dues.</p>
            ) : (
              <ul className="popover-dues-list" role="list">
                {dues.map((due) => (
                  <li key={due.id} className={`popover-due-item due-${due.severity}`}>
                    <div className="due-item-top">
                      <span className={`status-pill pill-${due.severity}`}>
                        {due.severity.toUpperCase()}
                      </span>
                      <strong className="due-amount">{formatINR(due.amount)}</strong>
                    </div>

                    <div className="due-item-mid">
                      <span className="due-name">{due.productName}</span>
                      <span className="due-date">
                        Due: {due.formattedDueDate} ({due.daysUntilDue < 0 ? `${Math.abs(due.daysUntilDue)}d overdue` : due.daysUntilDue === 0 ? "Today" : `${due.daysUntilDue}d remaining`})
                      </span>
                    </div>

                    <div className="due-item-bottom">
                      <button
                        type="button"
                        className="cta cta-primary quick-pay-trigger-btn"
                        onClick={() => {
                          setIsOpen(false);
                          onPayNow(due);
                        }}
                      >
                        Pay now
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bell-popover-footer">
            <span className="url-hint">
              💡 Tip: append <code>?today=YYYY-MM-DD</code> to URL to test simulated dates.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
