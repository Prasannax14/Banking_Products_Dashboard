import { useState, type JSX } from "react";
import type { LoanApplication } from "../domain/types.js";
import { formatInr } from "../utils/format.js";

interface ApplicationTrackerProps {
  applications: LoanApplication[];
  onAdvance: (appId: string) => Promise<void>;
}

export default function ApplicationTracker({
  applications,
  onAdvance,
}: ApplicationTrackerProps): JSX.Element | null {
  const [advancingId, setAdvancingId] = useState<string | null>(null);

  if (!applications || applications.length === 0) {
    return null;
  }

  const handleAdvanceClick = async (appId: string) => {
    setAdvancingId(appId);
    try {
      await onAdvance(appId);
    } finally {
      setAdvancingId(null);
    }
  };

  return (
    <section className="applications-section" aria-labelledby="applications-heading">
      <div className="section-head">
        <div>
          <h2 id="applications-heading" className="section-title">
            Loan Applications ({applications.length})
          </h2>
          <p className="section-desc">
            Real-time status tracking and lifecycle management for your active loan applications.
          </p>
        </div>
      </div>

      <div className="applications-grid">
        {applications.map((app) => {
          const isSubmitted = app.step >= 1;
          const isUnderReview = app.step >= 2;
          const isApproved = app.status === "Approved";
          const isRejected = app.status === "Rejected";

          return (
            <article key={app.id} className={`application-card ${isApproved ? "card-approved" : ""}`}>
              {/* Card Header */}
              <div className="app-card-head">
                <div>
                  <span className={`status-pill pill-${app.status.toLowerCase().replace(/\s+/g, "-")}`}>
                    {app.status}
                  </span>
                  <h3 className="app-product-name">{app.productName}</h3>
                  <span className="app-ref-id">Ref: {app.id}</span>
                </div>
                <div className="app-amount-badge">
                  <span className="amount-label">Sanction Request</span>
                  <span className="amount-val">{formatInr(app.amount)}</span>
                  <span className="emi-hint">{formatInr(app.estimatedEmi)}/mo ({app.tenureMonths / 12}y)</span>
                </div>
              </div>

              {/* Approved Celebration Banner */}
              {isApproved && (
                <div className="celebration-banner" role="status">
                  <span className="celebration-icon" aria-hidden="true">🎉</span>
                  <div>
                    <h4 className="celebration-title">Loan Sanctioned & Activated!</h4>
                    <p className="celebration-body">
                      Congratulations! Your loan has been approved. Loan Account #
                      <strong>{app.sanctionedAccountNumber || "LN-8492-1049"}</strong> is now active in your portfolio.
                    </p>
                  </div>
                </div>
              )}

              {/* Vertical Status Stepper */}
              <div className="status-stepper" aria-label={`Application ${app.id} progress`}>
                {/* Step 1: Submitted */}
                <div className={`stepper-node ${isSubmitted ? "completed" : ""}`}>
                  <div className="node-marker" aria-hidden="true">
                    <span>✓</span>
                  </div>
                  <div className="node-content">
                    <div className="node-header">
                      <span className="node-title">Application Submitted</span>
                      <time className="node-time">
                        {new Date(app.submittedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </time>
                    </div>
                    <p className="node-desc">
                      Application received and queued for automated underwriting verification.
                    </p>
                  </div>
                </div>

                <div className={`stepper-line ${isUnderReview ? "active" : ""}`} aria-hidden="true" />

                {/* Step 2: Under Review */}
                <div
                  className={`stepper-node ${
                    isUnderReview ? (isApproved || isRejected ? "completed" : "current") : "pending"
                  }`}
                >
                  <div className="node-marker" aria-hidden="true">
                    <span>{isApproved ? "✓" : "2"}</span>
                  </div>
                  <div className="node-content">
                    <div className="node-header">
                      <span className="node-title">Under Review</span>
                      {isUnderReview && (
                        <time className="node-time">
                          {new Date(app.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </time>
                      )}
                    </div>
                    <p className="node-desc">
                      Credit committee is verifying employment, FOIR thresholds, and collateral documentation.
                    </p>
                  </div>
                </div>

                <div className={`stepper-line ${isApproved || isRejected ? "active" : ""}`} aria-hidden="true" />

                {/* Step 3: Approved / Decision */}
                <div className={`stepper-node ${isApproved ? "completed approved" : isRejected ? "rejected" : "pending"}`}>
                  <div className="node-marker" aria-hidden="true">
                    <span>{isApproved ? "★" : isRejected ? "✕" : "3"}</span>
                  </div>
                  <div className="node-content">
                    <div className="node-header">
                      <span className="node-title">{isApproved ? "Sanction Approved" : isRejected ? "Rejected" : "Final Decision"}</span>
                      {isApproved && (
                        <time className="node-time">
                          {new Date(app.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </time>
                      )}
                    </div>
                    <p className="node-desc">
                      {isApproved
                        ? `Sanctioned at ${app.indicativeRate.toFixed(2)}% p.a. Disbursement agreement issued.`
                        : isRejected
                        ? app.rejectionReason || "Application did not meet underwriting criteria."
                        : "Formal sanction letter generation and portfolio disbursement."}
                    </p>
                  </div>
                </div>
              </div>

              {/* Fast-forward Demo Action */}
              {!isApproved && !isRejected && (
                <div className="app-card-actions">
                  <div className="demo-hint">
                    <span className="hint-pill">Portfolio Demo</span>
                    <span>Reviewers can fast-forward the underwriting lifecycle without waiting.</span>
                  </div>
                  <button
                    type="button"
                    className="cta cta-secondary fast-forward-btn"
                    disabled={advancingId === app.id}
                    onClick={() => handleAdvanceClick(app.id)}
                  >
                    {advancingId === app.id ? "Advancing stage…" : "Fast-forward application ⏩"}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
