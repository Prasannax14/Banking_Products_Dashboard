import { useState, useMemo, type JSX } from "react";
import type { User, Product } from "../domain/types.js";
import { checkLoanEligibility } from "../utils/loanEligibility.js";
import { formatINR } from "../utils/format.js";

export interface StaffViewProps {
  customers: User[];
  loans: Product[];
  onSelectCustomer: (customer: User) => void;
  onExitStaffView?: () => void;
}

export function getCreditTier(score: number | null): {
  label: string;
  className: string;
} {
  if (score === null) return { label: "New to Credit", className: "tier-new" };
  if (score >= 750) return { label: "Excellent", className: "tier-excellent" };
  if (score >= 700) return { label: "Good", className: "tier-good" };
  if (score >= 600) return { label: "Fair", className: "tier-fair" };
  return { label: "Needs Attention", className: "tier-poor" };
}

export function getRiskAssessment(customer: User): {
  grade: "Low Risk" | "Moderate Risk" | "High Risk";
  className: string;
  dtiPct: number;
  notes: string;
} {
  const dtiPct =
    customer.monthlyIncome > 0
      ? Math.round((customer.existingEmi / customer.monthlyIncome) * 100)
      : 0;

  if (customer.kyc === "Pending") {
    return {
      grade: "High Risk",
      className: "risk-high",
      dtiPct,
      notes:
        "KYC documentation pending verification. Address proof not validated. Freeze unsecured loan approvals until in-person verification is completed.",
    };
  }

  if (customer.creditScore && customer.creditScore < 650) {
    return {
      grade: "High Risk",
      className: "risk-high",
      dtiPct,
      notes:
        "Credit score below prime threshold (640). High debt-to-income ratio. Recommend debt consolidation before disbursing additional lines.",
    };
  }

  if (customer.creditScore === null) {
    return {
      grade: "Moderate Risk",
      className: "risk-moderate",
      dtiPct,
      notes:
        "Student customer with no prior credit history. Eligible for student loans with co-applicant guarantee. Low credit limit recommended.",
    };
  }

  if (customer.creditScore >= 750 && dtiPct < 35) {
    return {
      grade: "Low Risk",
      className: "risk-low",
      dtiPct,
      notes:
        "Prime borrower with exceptional credit track and low leverage. Eligible for preferred interest rate tiers and pre-approved offers.",
    };
  }

  return {
    grade: "Moderate Risk",
    className: "risk-moderate",
    dtiPct,
    notes:
      "Satisfactory repayment history. Moderate leverage. Standard underwriting checks applicable.",
  };
}

export default function StaffView({
  customers,
  loans,
  onSelectCustomer,
  onExitStaffView,
}: StaffViewProps): JSX.Element {
  const [search, setSearch] = useState("");
  const [kycFilter, setKycFilter] = useState<string>("all");
  const [creditFilter, setCreditFilter] = useState<string>("all");
  const [selectedDrawerCustomer, setSelectedDrawerCustomer] = useState<User | null>(
    null
  );

  // Portfolio aggregates
  const portfolioStats = useMemo(() => {
    let totalBalances = 0;
    let verifiedCount = 0;
    let activeLoanBorrowers = 0;

    for (const c of customers) {
      totalBalances += (c.accounts?.availableBalance ?? 0) + (c.accounts?.fixedDeposits ?? 0);
      if (c.kyc === "Verified") verifiedCount++;
      if (c.existingEmi > 0 || Object.values(c.holdings || {}).includes("Active")) {
        activeLoanBorrowers++;
      }
    }

    return {
      totalCustomers: customers.length,
      totalBalances,
      verifiedCount,
      activeLoanBorrowers,
    };
  }, [customers]);

  // Filter customers
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesName = c.name.toLowerCase().includes(q);
        const matchesCity = c.city.toLowerCase().includes(q);
        const matchesEmp = c.employment.toLowerCase().includes(q);
        if (!matchesName && !matchesCity && !matchesEmp) return false;
      }
      if (kycFilter !== "all" && c.kyc !== kycFilter) return false;
      if (creditFilter !== "all") {
        const tier = getCreditTier(c.creditScore).label;
        if (creditFilter === "excellent" && tier !== "Excellent") return false;
        if (creditFilter === "good" && tier !== "Good") return false;
        if (creditFilter === "fair" && tier !== "Fair") return false;
        if (creditFilter === "new" && tier !== "New to Credit") return false;
      }
      return true;
    });
  }, [customers, search, kycFilter, creditFilter]);

  // Loan columns to show in the matrix
  const matrixLoans = useMemo(() => {
    return loans.filter((l) => l.category === "loan").slice(0, 6);
  }, [loans]);

  return (
    <section className="staff-view-container" aria-label="Staff Relationship Manager Portal">
      {/* Masthead Banner */}
      <div className="staff-banner">
        <div className="staff-banner-info">
          <div className="staff-badge-row">
            <span className="staff-role-badge">RELATIONSHIP MANAGER VIEW</span>
            <span className="staff-demo-pill">Staff (demo)</span>
          </div>
          <h2 className="staff-title">Customer Portfolio & Underwriting Matrix</h2>
          <p className="staff-subtitle">
            Holistic underwriting overview of all active customer profiles, creditworthiness, and automated loan eligibility.
          </p>
        </div>
        {onExitStaffView && (
          <button
            type="button"
            className="btn-staff-exit"
            onClick={onExitStaffView}
            aria-label="Switch back to Customer View"
          >
            ← Switch to Customer View
          </button>
        )}
      </div>

      {/* Portfolio Telemetry Cards */}
      <div className="staff-stats-grid">
        <div className="staff-stat-card">
          <span className="staff-stat-label">Active Portfolio</span>
          <span className="staff-stat-value">{portfolioStats.totalCustomers} Customers</span>
          <span className="staff-stat-hint">7 seeded profiles</span>
        </div>
        <div className="staff-stat-card">
          <span className="staff-stat-label">Total Deposits Managed</span>
          <span className="staff-stat-value">{formatINR(portfolioStats.totalBalances)}</span>
          <span className="staff-stat-hint">Savings + Fixed Deposits</span>
        </div>
        <div className="staff-stat-card">
          <span className="staff-stat-label">KYC Verified Rate</span>
          <span className="staff-stat-value">
            {portfolioStats.verifiedCount} / {portfolioStats.totalCustomers}
          </span>
          <span className="staff-stat-hint">
            {Math.round((portfolioStats.verifiedCount / portfolioStats.totalCustomers) * 100)}% compliance
          </span>
        </div>
        <div className="staff-stat-card">
          <span className="staff-stat-label">Active Borrowers</span>
          <span className="staff-stat-value">{portfolioStats.activeLoanBorrowers} Accounts</span>
          <span className="staff-stat-hint">Current EMI obligations</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="staff-controls-bar">
        <div className="staff-search-wrap">
          <label htmlFor="staff-search-input" className="visually-hidden">
            Search customers by name, city or employment
          </label>
          <input
            id="staff-search-input"
            type="search"
            className="staff-search-input"
            placeholder="Search customers by name, city or employment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="staff-filters-wrap">
          <div className="staff-filter-item">
            <label htmlFor="staff-kyc-select" className="staff-filter-label">
              KYC:
            </label>
            <select
              id="staff-kyc-select"
              className="staff-select"
              value={kycFilter}
              onChange={(e) => setKycFilter(e.target.value)}
            >
              <option value="all">All KYC</option>
              <option value="Verified">Verified Only</option>
              <option value="Pending">Pending Only</option>
            </select>
          </div>

          <div className="staff-filter-item">
            <label htmlFor="staff-credit-select" className="staff-filter-label">
              Credit:
            </label>
            <select
              id="staff-credit-select"
              className="staff-select"
              value={creditFilter}
              onChange={(e) => setCreditFilter(e.target.value)}
            >
              <option value="all">All Tiers</option>
              <option value="excellent">Excellent (750+)</option>
              <option value="good">Good (700-749)</option>
              <option value="fair">Fair (600-699)</option>
              <option value="new">New to Credit</option>
            </select>
          </div>
        </div>
      </div>

      {/* Portfolio Table */}
      <div className="staff-table-scroll-container">
        <table className="staff-portfolio-table" aria-label="Customer Portfolio and Loan Eligibility Matrix">
          <thead>
            <tr>
              <th scope="col" className="col-sticky-customer">Customer</th>
              <th scope="col">KYC</th>
              <th scope="col">Monthly Income</th>
              <th scope="col">Deposits</th>
              <th scope="col">Credit Score</th>
              {matrixLoans.map((loan) => (
                <th key={loan.id} scope="col" className="matrix-loan-header" title={loan.name}>
                  {loan.name.replace(" Loan", "")}
                </th>
              ))}
              <th scope="col" className="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredCustomers.length === 0 ? (
              <tr>
                <td colSpan={6 + matrixLoans.length} className="staff-empty-cell">
                  No customers match the active filters.
                </td>
              </tr>
            ) : (
              filteredCustomers.map((cust) => {
                const tier = getCreditTier(cust.creditScore);
                const totalBalance =
                  (cust.accounts?.availableBalance ?? 0) + (cust.accounts?.fixedDeposits ?? 0);

                return (
                  <tr key={cust.id} className="staff-customer-row">
                    <td className="col-sticky-customer">
                      <div className="cust-info-cell">
                        <span className="cust-avatar-pill">
                          {cust.name.charAt(0)}
                        </span>
                        <div>
                          <div className="cust-name-text">{cust.name}</div>
                          <div className="cust-sub-text">
                            {cust.city} • {cust.employment} ({cust.age}y)
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className={`staff-kyc-badge ${cust.kyc.toLowerCase()}`}>
                        {cust.kyc}
                      </span>
                    </td>

                    <td>
                      <div className="income-cell">
                        <span className="val-text">{formatINR(cust.monthlyIncome)}</span>
                        {cust.existingEmi > 0 && (
                          <span className="emi-hint">EMI: {formatINR(cust.existingEmi)}</span>
                        )}
                      </div>
                    </td>

                    <td>
                      <span className="balance-text">{formatINR(totalBalance)}</span>
                    </td>

                    <td>
                      <div className="credit-cell">
                        <span className="credit-val">
                          {cust.creditScore !== null ? cust.creditScore : "—"}
                        </span>
                        <span className={`credit-tier-badge ${tier.className}`}>
                          {tier.label}
                        </span>
                      </div>
                    </td>

                    {/* Eligibility Matrix Cells */}
                    {matrixLoans.map((loan) => {
                      const holdingStatus = cust.holdings?.[loan.id];
                      const result = checkLoanEligibility(cust, loan, holdingStatus);

                      let cellContent: JSX.Element;
                      if (result.result === "already_holds") {
                        cellContent = (
                          <span
                            className="matrix-badge held"
                            title={`Active loan held: ${loan.name}`}
                          >
                            Held
                          </span>
                        );
                      } else if (result.result === "eligible") {
                        cellContent = (
                          <span
                            className="matrix-badge eligible"
                            title={`Eligible for up to ${formatINR(result.maxAmount ?? 0)} at ${result.indicativeRate}%`}
                            aria-label={`Eligible for ${loan.name}`}
                          >
                            ✓
                          </span>
                        );
                      } else {
                        const failedCheck = result.checks.find((c) => !c.pass);
                        cellContent = (
                          <span
                            className="matrix-badge not-eligible"
                            title={failedCheck?.detail || failedCheck?.fix || "Not eligible"}
                            aria-label={`Not eligible for ${loan.name}`}
                          >
                            ✗
                          </span>
                        );
                      }

                      return (
                        <td key={loan.id} className="matrix-cell">
                          {cellContent}
                        </td>
                      );
                    })}

                    <td className="col-actions">
                      <div className="staff-action-buttons">
                        <button
                          type="button"
                          className="btn-view-customer"
                          onClick={() => onSelectCustomer(cust)}
                          title={`Switch to ${cust.name}'s customer view`}
                          aria-label={`View as ${cust.name}`}
                        >
                          View as Customer
                        </button>
                        <button
                          type="button"
                          className="btn-underwriting-notes"
                          onClick={() => setSelectedDrawerCustomer(cust)}
                          aria-label={`Open underwriting notes for ${cust.name}`}
                        >
                          Notes
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Underwriting Notes Drawer */}
      {selectedDrawerCustomer && (
        <div className="drawer-container">
          <div
            className="drawer-backdrop"
            onClick={() => setSelectedDrawerCustomer(null)}
            aria-hidden="true"
          />
          <div
            className="underwriting-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
          >
            <div className="drawer-header">
              <div>
                <span className="drawer-kicker">CREDIT UNDERWRITING DOSSIER</span>
                <h3 id="drawer-title" className="drawer-title">
                  {selectedDrawerCustomer.name}
                </h3>
              </div>
              <button
                type="button"
                className="drawer-close-btn"
                onClick={() => setSelectedDrawerCustomer(null)}
                aria-label="Close dossier"
              >
                ✕
              </button>
            </div>

            <div className="drawer-body">
              {(() => {
                const assessment = getRiskAssessment(selectedDrawerCustomer);
                const tier = getCreditTier(selectedDrawerCustomer.creditScore);

                return (
                  <>
                    <div className="drawer-section">
                      <h4 className="drawer-section-title">Risk Assessment</h4>
                      <div className="risk-scorecard">
                        <div className="risk-metric">
                          <span className="risk-metric-label">Assigned Risk Grade</span>
                          <span className={`risk-grade-badge ${assessment.className}`}>
                            {assessment.grade}
                          </span>
                        </div>
                        <div className="risk-metric">
                          <span className="risk-metric-label">Debt-to-Income (DTI)</span>
                          <span className="risk-metric-val">{assessment.dtiPct}%</span>
                        </div>
                        <div className="risk-metric">
                          <span className="risk-metric-label">CIBIL Tier</span>
                          <span className="risk-metric-val">{tier.label}</span>
                        </div>
                        <div className="risk-metric">
                          <span className="risk-metric-label">Relationship Age</span>
                          <span className="risk-metric-val">
                            {selectedDrawerCustomer.customerSinceYears} Years
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="drawer-section">
                      <h4 className="drawer-section-title">Senior Underwriter Commentary</h4>
                      <div className="underwriting-comment-box">
                        <p>{assessment.notes}</p>
                      </div>
                    </div>

                    <div className="drawer-section">
                      <h4 className="drawer-section-title">Mandatory Verification Checklist</h4>
                      <ul className="verification-checklist">
                        <li className={selectedDrawerCustomer.kyc === "Verified" ? "pass" : "fail"}>
                          <span className="check-icon">
                            {selectedDrawerCustomer.kyc === "Verified" ? "✓" : "✗"}
                          </span>
                          <span>Government ID & Biometrics (KYC)</span>
                        </li>
                        <li className="pass">
                          <span className="check-icon">✓</span>
                          <span>PAN Verification ({selectedDrawerCustomer.maskedPan})</span>
                        </li>
                        <li className={selectedDrawerCustomer.monthlyIncome >= 25000 ? "pass" : "warn"}>
                          <span className="check-icon">
                            {selectedDrawerCustomer.monthlyIncome >= 25000 ? "✓" : "!"}
                          </span>
                          <span>
                            Income Documentation (₹{selectedDrawerCustomer.monthlyIncome.toLocaleString("en-IN")}/mo)
                          </span>
                        </li>
                        <li className={selectedDrawerCustomer.creditScore !== null ? "pass" : "info"}>
                          <span className="check-icon">
                            {selectedDrawerCustomer.creditScore !== null ? "✓" : "ℹ"}
                          </span>
                          <span>
                            Credit Bureau Record (
                            {selectedDrawerCustomer.creditScore !== null
                              ? `${selectedDrawerCustomer.creditScore} points`
                              : "New to Credit"}
                            )
                          </span>
                        </li>
                      </ul>
                    </div>

                    <div className="drawer-actions">
                      <button
                        type="button"
                        className="btn-switch-now"
                        onClick={() => {
                          onSelectCustomer(selectedDrawerCustomer);
                          setSelectedDrawerCustomer(null);
                        }}
                      >
                        Launch Customer Dashboard Session
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
