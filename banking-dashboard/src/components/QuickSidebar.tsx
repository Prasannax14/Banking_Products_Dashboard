import type { JSX } from "react";
import type { DueItem } from "../domain/types.js";
import { formatINR } from "../utils/format.js";
import {
  IconSend,
  IconHome,
  IconFileText,
  IconClock,
  IconCheckCircle,
  IconArrowRight,
} from "./icons.js";

export interface QuickSidebarProps {
  dues: DueItem[];
  onPayNow?: (due: DueItem) => void;
  onOpenTransfer: () => void;
  onApplyLoan: () => void;
  onViewStatement: () => void;
}

export default function QuickSidebar({
  dues,
  onPayNow,
  onOpenTransfer,
  onApplyLoan,
  onViewStatement,
}: QuickSidebarProps): JSX.Element {
  const totalDuesAmount = dues.reduce((sum, d) => sum + d.amount, 0);

  return (
    <aside className="dashboard-sidebar" aria-label="Quick banking actions and dues">
      {/* 1. Quick Actions Widget */}
      <div className="sidebar-widget quick-actions-widget">
        <div className="widget-header">
          <h2 className="widget-title">Quick actions</h2>
          <span className="widget-subtitle">Instant services</span>
        </div>

        <div className="quick-actions-grid">
          {/* Action 1: Transfer */}
          <button
            type="button"
            className="quick-action-tile"
            onClick={onOpenTransfer}
            aria-label="Transfer money"
          >
            <div className="action-tile-icon-circle circle-teal">
              <IconSend size={18} />
            </div>
            <div className="action-tile-text">
              <span className="action-tile-title">Transfer</span>
              <span className="action-tile-desc">UPI & NEFT</span>
            </div>
            <IconArrowRight size={14} className="action-tile-arrow" />
          </button>

          {/* Action 2: Apply */}
          <button
            type="button"
            className="quick-action-tile"
            onClick={onApplyLoan}
            aria-label="Apply for a loan"
          >
            <div className="action-tile-icon-circle circle-emerald">
              <IconHome size={18} />
            </div>
            <div className="action-tile-text">
              <span className="action-tile-title">Apply</span>
              <span className="action-tile-desc">Personal & Home</span>
            </div>
            <IconArrowRight size={14} className="action-tile-arrow" />
          </button>

          {/* Action 3: Statement */}
          <button
            type="button"
            className="quick-action-tile"
            onClick={onViewStatement}
            aria-label="View account statement"
          >
            <div className="action-tile-icon-circle circle-navy">
              <IconFileText size={18} />
            </div>
            <div className="action-tile-text">
              <span className="action-tile-title">Statement</span>
              <span className="action-tile-desc">Passbook & Ledger</span>
            </div>
            <IconArrowRight size={14} className="action-tile-arrow" />
          </button>
        </div>
      </div>

      {/* 2. Upcoming Dues Widget */}
      <div className="sidebar-widget dues-widget">
        <div className="widget-header">
          <div className="widget-header-title-row">
            <IconClock size={16} className="dues-header-icon" />
            <h2 className="widget-title">Upcoming dues</h2>
          </div>
          <span className="dues-badge-pill" aria-label={`${dues.length} upcoming dues`}>
            {dues.length}
          </span>
        </div>

        {dues.length > 0 ? (
          <div className="dues-widget-body">
            <div className="dues-total-callout">
              <span className="dues-callout-label">Total payable</span>
              <span className="dues-callout-amount">{formatINR(totalDuesAmount)}</span>
            </div>

            <ul className="dues-items-list" aria-label="List of upcoming obligations">
              {dues.slice(0, 3).map((due) => (
                <li key={due.id} className="due-item-row">
                  <div className="due-item-info">
                    <span className="due-item-name">
                      {due.category === "card"
                        ? "Credit Card Bill"
                        : due.category === "loan"
                        ? "Loan EMI Payment"
                        : "Account Due"}
                    </span>
                    <span className="due-item-date">Due {due.formattedDueDate}</span>
                  </div>
                  <div className="due-item-action-col">
                    <span className="due-item-amount">{formatINR(due.amount)}</span>
                    {onPayNow && (
                      <button
                        type="button"
                        className="btn-pay-sm"
                        onClick={() => onPayNow(due)}
                        aria-label={`Pay ${formatINR(due.amount)} for ${due.productName}`}
                      >
                        Pay
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="dues-empty-card">
            <IconCheckCircle size={24} className="dues-check-icon" />
            <div className="dues-empty-text">
              <span className="dues-empty-title">All accounts clear</span>
              <span className="dues-empty-sub">No pending payments due in the next 30 days.</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
