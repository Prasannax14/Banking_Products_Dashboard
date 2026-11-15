import { useState, useMemo, type JSX } from "react";
import type { Transaction, User } from "../domain/types.js";
import { formatINR } from "../utils/format.js";
import { calculateSpendingInsights } from "../utils/scoreSim.js";
import SpendingDonutChart from "./SpendingDonutChart.js";
import IncomeSpendBarChart from "./IncomeSpendBarChart.js";

export interface TransactionsSectionProps {
  transactions: Transaction[];
  user: User;
  onOpenScoreSim?: () => void;
}

export default function TransactionsSection({
  transactions,
  user,
  onOpenScoreSim,
}: TransactionsSectionProps): JSX.Element {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedType, setSelectedType] = useState<"all" | "credit" | "debit">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Calculate pure spending insights from transactions
  const insights = useMemo(
    () => calculateSpendingInsights(transactions, "2026-11-15"),
    [transactions]
  );

  // Available unique categories
  const categories = [
    "all",
    "Food",
    "Groceries",
    "Transport",
    "Bills",
    "Shopping",
    "Health",
    "Travel",
    "Salary",
    "EMI",
    "Transfer",
  ];

  // Filtered transactions
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (selectedCategory !== "all" && t.category !== selectedCategory) {
        return false;
      }
      if (selectedType !== "all" && t.type !== selectedType) {
        return false;
      }
      if (!q) return true;
      return (
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.amount.toString().includes(q) ||
        t.date.includes(q)
      );
    });
  }, [transactions, searchQuery, selectedCategory, selectedType]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const activePage = Math.min(currentPage, totalPages);

  const paginatedList = useMemo(() => {
    const start = (activePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, activePage, pageSize]);

  // Group paginated transactions by Date
  const groupedByDate = useMemo(() => {
    const groups: Record<string, Transaction[]> = {};
    for (const t of paginatedList) {
      if (!groups[t.date]) {
        groups[t.date] = [];
      }
      groups[t.date]!.push(t);
    }
    return groups;
  }, [paginatedList]);

  // Format date helper: "2026-11-01" -> "01 Nov 2026"
  function formatDateHeader(dateStr: string): string {
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const year = parts[0];
    const monthNum = parseInt(parts[1] || "1", 10);
    const day = parts[2];
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const monthName = months[monthNum - 1] || parts[1];
    return `${day} ${monthName} ${year}`;
  }

  // RFC-4180 CSV Export
  function handleExportCsv() {
    const headers = [
      "Transaction ID",
      "Date",
      "Description",
      "Category",
      "Type",
      "Amount (INR)",
      "Balance After (INR)",
    ];

    const rows = filtered.map((t) => [
      `"${t.id}"`,
      `"${t.date}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      `"${t.category}"`,
      `"${t.type}"`,
      t.amount,
      t.balanceAfter,
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join(
      "\r\n"
    );

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `prasanna-transactions-${user.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <section
      id="transactions-and-insights"
      className="dashboard-section transactions-section"
      aria-labelledby="transactions-section-heading"
    >
      <div className="section-header-row">
        <div>
          <span className="badge badge-teal" style={{ marginBottom: 6 }}>
            Financial Insights & Ledger
          </span>
          <h2 id="transactions-section-heading" className="section-title">
            Spending Insights & Transactions
          </h2>
          <p className="section-subtitle">
            Categorized debit analysis, historical cash flow patterns, and
            reconciled transaction ledger for {user.name}.
          </p>
        </div>

        <div className="section-header-actions">
          {onOpenScoreSim && (
            <button
              type="button"
              className="cta cta-secondary"
              onClick={onOpenScoreSim}
            >
              Credit Simulator ⚡
            </button>
          )}
          <button
            type="button"
            className="cta cta-primary"
            onClick={handleExportCsv}
            aria-label={`Export ${filtered.length} transactions as CSV file`}
          >
            Export CSV 📥
          </button>
        </div>
      </div>

      {/* Spending Insights Grid */}
      <div className="spending-insights-grid">
        {/* Metric Card: This Month vs Last Month */}
        <div className="telemetry-card spend-comparison-card">
          <div className="telemetry-sub">Monthly Spend Trajectory</div>
          <h3 className="telemetry-title">This Month vs Last Month</h3>

          <div className="month-compare-row">
            <div>
              <span className="month-label">November (Current)</span>
              <div className="month-val">
                {formatINR(insights.comparison.thisMonthTotal)}
              </div>
            </div>
            <div className="compare-divider" aria-hidden="true" />
            <div>
              <span className="month-label">October (Previous)</span>
              <div className="month-val">
                {formatINR(insights.comparison.lastMonthTotal)}
              </div>
            </div>
          </div>

          <div className="month-delta-badge-row">
            <span
              className={`badge ${
                insights.comparison.direction === "decreased"
                  ? "badge-emerald"
                  : "badge-crimson"
              }`}
            >
              {insights.comparison.direction === "decreased" ? "▼ " : "▲ "}
              {Math.abs(insights.comparison.pctChange)}% (
              {formatINR(Math.abs(insights.comparison.difference))})
            </span>
            <span className="compare-hint">
              {insights.comparison.direction === "decreased"
                ? "Lower spending than previous month"
                : "Higher spending than previous month"}
            </span>
          </div>
        </div>

        {/* Donut Chart: Spend by Category */}
        <div className="telemetry-card spend-donut-card">
          <div className="telemetry-sub">Category Breakdown</div>
          <h3 className="telemetry-title">Debits by Category</h3>
          <SpendingDonutChart
            categorySpends={insights.categorySpends}
            totalSpend={insights.totalSpendPeriod}
          />
        </div>

        {/* 6-Month Income vs Spend Bar Chart */}
        <div className="telemetry-card income-spend-bar-card">
          <div className="telemetry-sub">Historical Cash Flow</div>
          <h3 className="telemetry-title">6-Month Inflows vs Outflows</h3>
          <IncomeSpendBarChart data={insights.sixMonthHistory} />
        </div>
      </div>

      {/* Transactions Ledger Container */}
      <div className="transactions-ledger-box">
        <div className="ledger-toolbar">
          <div className="ledger-search-wrap">
            <label htmlFor="tx-search-input" className="visually-hidden">
              Search transactions
            </label>
            <input
              id="tx-search-input"
              type="search"
              role="searchbox"
              placeholder="Search description, merchant, amount…"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="search-input"
            />
          </div>

          <div className="ledger-filters-wrap">
            {/* Category Filter */}
            <div className="filter-select-group">
              <label htmlFor="tx-category-select" className="visually-hidden">
                Filter by Category
              </label>
              <select
                id="tx-category-select"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                className="sort-select"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === "all" ? "All Categories" : c}
                  </option>
                ))}
              </select>
            </div>

            {/* Type Filter */}
            <div className="filter-select-group">
              <label htmlFor="tx-type-select" className="visually-hidden">
                Filter by Type
              </label>
              <select
                id="tx-type-select"
                value={selectedType}
                onChange={(e) => {
                  setSelectedType(e.target.value as "all" | "credit" | "debit");
                  setCurrentPage(1);
                }}
                className="sort-select"
              >
                <option value="all">All Types</option>
                <option value="credit">Credits (+)</option>
                <option value="debit">Debits (−)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Ledger Content */}
        {filtered.length === 0 ? (
          <div className="empty-state" role="status">
            <div className="empty-title">No transactions match your search</div>
            <p className="empty-sub">
              Try adjusting your search query or reset the category/type filter.
            </p>
          </div>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th scope="col">Date / Details</th>
                  <th scope="col">Category</th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    Amount
                  </th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    Balance After
                  </th>
                </tr>
              </thead>
              <tbody>
                {Object.keys(groupedByDate).map((dateStr) => (
                  <tr key={`group-${dateStr}`} className="date-group-header-row">
                    <td colSpan={4} className="date-group-header-cell">
                      <span className="date-group-pill">
                        {formatDateHeader(dateStr)}
                      </span>
                    </td>
                  </tr>
                ))}
                {paginatedList.map((t) => (
                  <tr key={t.id} className="tx-row">
                    <td className="tx-desc-cell">
                      <div className="tx-desc-main">{t.description}</div>
                      <div className="tx-id-sub">
                        {t.id} • {t.date}
                      </div>
                    </td>
                    <td className="tx-cat-cell">
                      <span className="tx-category-badge">{t.category}</span>
                    </td>
                    <td
                      className={`tx-amount-cell ${t.type === "credit" ? "credit-amt" : "debit-amt"}`}
                      style={{ textAlign: "right" }}
                    >
                      {t.type === "credit" ? "+" : "−"} {formatINR(t.amount)}
                    </td>
                    <td
                      className="tx-balance-cell"
                      style={{ textAlign: "right" }}
                    >
                      {formatINR(t.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="ledger-pagination-bar">
            <span className="pagination-info">
              Showing {(activePage - 1) * pageSize + 1}–
              {Math.min(activePage * pageSize, filtered.length)} of{" "}
              {filtered.length} transactions
            </span>

            <div className="pagination-actions">
              <button
                type="button"
                className="cta cta-secondary cta-compact"
                disabled={activePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                Previous
              </button>
              <span className="page-indicator">
                Page {activePage} of {totalPages}
              </span>
              <button
                type="button"
                className="cta cta-secondary cta-compact"
                disabled={activePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
