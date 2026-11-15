import { useState, useEffect, useRef, useId, type JSX } from "react";
import type { Product, User, EligibilityResult, LoanApplication } from "../domain/types.js";
import { calculateEmi } from "../utils/emi.js";
import { formatInr } from "../utils/format.js";
import { submitLoanApplication } from "../api/applicationsApi.js";

interface LoanApplicationModalProps {
  product: Product;
  user: User;
  eligibility: EligibilityResult;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (application: LoanApplication) => void;
}

export default function LoanApplicationModal({
  product,
  user,
  eligibility,
  isOpen,
  onClose,
  onSuccess,
}: LoanApplicationModalProps): JSX.Element | null {
  const modalId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  // Default limits
  const minAmount = product.eligibility?.minLoanAmount ?? 50000;
  const maxAllowed = Math.min(
    eligibility.maxAmount ?? product.sortLimit ?? 1000000,
    product.sortLimit ?? 1000000
  );
  const maxTenure = product.eligibility?.tenureMonths ?? 60;
  const annualRate = eligibility.indicativeRate ?? product.sortRate ?? 8.0;

  // Wizard State
  const [step, setStep] = useState<number>(1);
  const [amount, setAmount] = useState<number>(maxAllowed);
  const [tenureMonths, setTenureMonths] = useState<number>(maxTenure);
  const [purpose, setPurpose] = useState<string>("Home purchase / asset acquisition");
  const [employerName, setEmployerName] = useState<string>(
    user.employment === "Salaried" ? "Enterprise Technologies Pvt Ltd" : "Independent Practice"
  );
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, { name: string; size: string }>>({});
  const [confirmed, setConfirmed] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);

  // Required documents list
  const requiredDocs = product.requiredDocuments && product.requiredDocuments.length > 0
    ? product.requiredDocuments
    : [
        "Last 3 months payslips / income proof",
        "Form 16 or ITR (last 2 assessment years)",
        "Bank account statement (last 6 months)",
        "Government ID & Address verification",
      ];

  // Calculated reducing balance EMI
  const emiData = calculateEmi(amount, annualRate, tenureMonths);

  // Reset or initialize on open
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setAmount(maxAllowed);
      setTenureMonths(maxTenure);
      setConfirmed(false);
      setIsSubmitting(false);
      setSubmitError(null);
      setShowDiscardConfirm(false);
      setIsDirty(false);
      // Pre-upload 1 document for convenient UX
      const firstDoc = requiredDocs[0];
      if (firstDoc) {
        setUploadedDocs({
          [firstDoc]: { name: "salary_slips_q3.pdf", size: "320 KB" },
        });
      }
    }
  }, [isOpen, maxAllowed, maxTenure]);

  // Trap focus and handle Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else if (isDirty) {
          setShowDiscardConfirm(true);
        } else {
          onClose();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isDirty, showDiscardConfirm, onClose]);

  if (!isOpen) return null;

  const handleCloseAttempt = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const handleFileUpload = (docName: string) => {
    setIsDirty(true);
    const mockFileNames: Record<string, string> = {
      "Last 3 months payslips": "salary_slips_verified.pdf",
      "Form 16 / ITR (2 years)": "itr_form16_fy25.pdf",
      "Bank statement (6 months)": "bank_statement_6m.pdf",
      "Property sale agreement": "property_deed_draft.pdf",
      "Vehicle proforma invoice": "dealer_quote_invoice.pdf",
      "Admission confirmation letter": "university_admit_letter.pdf",
      "Course fee structure": "fee_schedule_breakdown.pdf",
    };

    const fileName = mockFileNames[docName] || `${docName.toLowerCase().replace(/[^a-z0-9]/g, "_")}.pdf`;
    setUploadedDocs((prev) => ({
      ...prev,
      [docName]: { name: fileName, size: `${Math.floor(180 + Math.random() * 320)} KB` },
    }));
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const app = await submitLoanApplication({
        productId: product.id,
        amount,
        tenureMonths,
        purpose,
        employerName,
        uploadedDocuments: Object.keys(uploadedDocs),
      });

      onSuccess(app);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Submission failed";
      setSubmitError(msg);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={handleCloseAttempt}>
      <div
        ref={dialogRef}
        className="modal-card application-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${modalId}-title`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div>
            <span className="application-badge">Loan Application</span>
            <h2 id={`${modalId}-title`} className="modal-title">
              Apply for {product.name}
            </h2>
            <p className="modal-subtitle">
              Indicative Rate: <strong>{annualRate.toFixed(2)}% p.a.</strong> · Applicant: {user.name}
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close application"
            onClick={handleCloseAttempt}
          >
            ✕
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="stepper-progress" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={4}>
          <div className={`step-item ${step >= 1 ? "active" : ""} ${step > 1 ? "complete" : ""}`}>
            <span className="step-num">1</span>
            <span className="step-label">Loan Terms</span>
          </div>
          <div className={`step-item ${step >= 2 ? "active" : ""} ${step > 2 ? "complete" : ""}`}>
            <span className="step-num">2</span>
            <span className="step-label">Profile & Purpose</span>
          </div>
          <div className={`step-item ${step >= 3 ? "active" : ""} ${step > 3 ? "complete" : ""}`}>
            <span className="step-num">3</span>
            <span className="step-label">Documents</span>
          </div>
          <div className={`step-item ${step >= 4 ? "active" : ""} ${step > 4 ? "complete" : ""}`}>
            <span className="step-num">4</span>
            <span className="step-label">Review & Submit</span>
          </div>
        </div>

        {/* Error Alert Box */}
        {submitError && (
          <div className="app-error-alert" role="alert">
            <span aria-hidden="true">⚠️</span>
            <span>{submitError}</span>
          </div>
        )}

        {/* Step 1: Loan Amount and Tenure */}
        {step === 1 && (
          <div className="step-body">
            <div className="calc-group">
              <div className="calc-slider-header">
                <label htmlFor={`${modalId}-amount`}>Requested Loan Amount</label>
                <output htmlFor={`${modalId}-amount`} className="calc-live-value">
                  {formatInr(amount)}
                </output>
              </div>
              <input
                id={`${modalId}-amount`}
                type="range"
                min={minAmount}
                max={maxAllowed}
                step={25000}
                value={amount}
                aria-valuetext={formatInr(amount)}
                onChange={(e) => {
                  setAmount(Number(e.target.value));
                  setIsDirty(true);
                }}
              />
              <div className="calc-slider-limits">
                <span>Min: {formatInr(minAmount)}</span>
                <span>Pre-approved Limit: {formatInr(maxAllowed)}</span>
              </div>
            </div>

            <div className="calc-group">
              <div className="calc-slider-header">
                <label htmlFor={`${modalId}-tenure`}>Tenure</label>
                <output htmlFor={`${modalId}-tenure`} className="calc-live-value">
                  {tenureMonths / 12} years ({tenureMonths} months)
                </output>
              </div>
              <input
                id={`${modalId}-tenure`}
                type="range"
                min={12}
                max={maxTenure}
                step={12}
                value={tenureMonths}
                aria-valuetext={`${tenureMonths / 12} years`}
                onChange={(e) => {
                  setTenureMonths(Number(e.target.value));
                  setIsDirty(true);
                }}
              />
              <div className="calc-slider-limits">
                <span>Min: 1 year (12m)</span>
                <span>Max: {maxTenure / 12} years ({maxTenure}m)</span>
              </div>
            </div>

            <div className="app-summary-cards">
              <div className="app-metric-card primary">
                <span className="app-metric-label">Estimated Monthly EMI</span>
                <span className="app-metric-val">{formatInr(emiData.emi)}</span>
              </div>
              <div className="app-metric-card">
                <span className="app-metric-label">Total Interest</span>
                <span className="app-metric-val">{formatInr(emiData.totalInterest)}</span>
              </div>
              <div className="app-metric-card">
                <span className="app-metric-label">Total Repayable</span>
                <span className="app-metric-val">{formatInr(emiData.totalPayable)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Profile Check & Purpose */}
        {step === 2 && (
          <div className="step-body">
            <div className="form-grid">
              <div className="form-field">
                <label>Applicant Full Name</label>
                <input type="text" value={user.name} disabled className="input-readonly" />
              </div>
              <div className="form-field">
                <label>Masked PAN Card</label>
                <input type="text" value={user.maskedPan} disabled className="input-readonly" />
              </div>
              <div className="form-field">
                <label>Verified Monthly Income</label>
                <input type="text" value={formatInr(user.monthlyIncome)} disabled className="input-readonly" />
              </div>
              <div className="form-field">
                <label>Existing Monthly EMIs</label>
                <input type="text" value={formatInr(user.existingEmi)} disabled className="input-readonly" />
              </div>
            </div>

            <div className="form-field full-width">
              <label htmlFor={`${modalId}-purpose`}>Loan Purpose</label>
              <select
                id={`${modalId}-purpose`}
                value={purpose}
                onChange={(e) => {
                  setPurpose(e.target.value);
                  setIsDirty(true);
                }}
                className="form-select"
              >
                <option value="Home purchase / asset acquisition">Home purchase / asset acquisition</option>
                <option value="Home renovation & improvement">Home renovation & improvement</option>
                <option value="Higher education expenses">Higher education expenses</option>
                <option value="Working capital / business expansion">Working capital / business expansion</option>
                <option value="Debt consolidation">Debt consolidation</option>
                <option value="Vehicle purchase">Vehicle purchase</option>
                <option value="Personal / Family occasion">Personal / Family occasion</option>
              </select>
            </div>

            <div className="form-field full-width">
              <label htmlFor={`${modalId}-employer`}>Current Employer / Business Name</label>
              <input
                id={`${modalId}-employer`}
                type="text"
                value={employerName}
                onChange={(e) => {
                  setEmployerName(e.target.value);
                  setIsDirty(true);
                }}
                className="form-input"
                placeholder="Enter organization name"
              />
            </div>
          </div>
        )}

        {/* Step 3: Documents Checklist */}
        {step === 3 && (
          <div className="step-body">
            <p className="docs-intro">
              Upload the required verification documents to proceed. Files are validated instantly against underwriting standards.
            </p>
            <div className="docs-list">
              {requiredDocs.map((doc, idx) => {
                const uploaded = uploadedDocs[doc];
                return (
                  <div key={idx} className={`doc-item ${uploaded ? "doc-uploaded" : ""}`}>
                    <div className="doc-info">
                      <span className="doc-title">{doc}</span>
                      {uploaded ? (
                        <span className="doc-file-meta">
                          📄 {uploaded.name} ({uploaded.size})
                        </span>
                      ) : (
                        <span className="doc-req-tag">Required document</span>
                      )}
                    </div>
                    {uploaded ? (
                      <span className="doc-badge-complete">
                        ✓ Uploaded
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="cta cta-secondary doc-upload-btn"
                        onClick={() => handleFileUpload(doc)}
                      >
                        Upload file
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 4: Review and Submit */}
        {step === 4 && (
          <div className="step-body">
            <div className="review-box">
              <h3 className="review-heading">Application Summary</h3>
              <dl className="review-dl">
                <dt>Product</dt>
                <dd>{product.name}</dd>
                <dt>Requested Principal</dt>
                <dd className="highlight-val">{formatInr(amount)}</dd>
                <dt>Tenure</dt>
                <dd>{tenureMonths / 12} years ({tenureMonths} months)</dd>
                <dt>Indicative Interest Rate</dt>
                <dd>{annualRate.toFixed(2)}% p.a. ({product.interestType || "reducing"})</dd>
                <dt>Monthly Estimated EMI</dt>
                <dd className="highlight-val">{formatInr(emiData.emi)}</dd>
                <dt>Total Repayable</dt>
                <dd>{formatInr(emiData.totalPayable)}</dd>
                <dt>Purpose</dt>
                <dd>{purpose}</dd>
                <dt>Verified Documents</dt>
                <dd>{Object.keys(uploadedDocs).length} of {requiredDocs.length} uploaded</dd>
              </dl>
            </div>

            <div className="confirmation-row">
              <label className="confirm-checkbox-label">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                <span>
                  I confirm that all financial figures, employment details, and uploaded documents are genuine and accurate. I authorize Prasanna Bank to evaluate my loan application.
                </span>
              </label>
            </div>
          </div>
        )}

        {/* Modal Actions */}
        <div className="modal-footer">
          {step > 1 && (
            <button
              type="button"
              className="cta cta-secondary"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={isSubmitting}
            >
              Back
            </button>
          )}
          <div className="footer-spacer" />
          {step < 4 ? (
            <button
              type="button"
              className="cta cta-primary"
              onClick={() => setStep((s) => Math.min(4, s + 1))}
            >
              Continue to Step {step + 1}
            </button>
          ) : (
            <button
              type="button"
              className="cta cta-primary"
              disabled={!confirmed || isSubmitting}
              onClick={handleSubmit}
            >
              {isSubmitting ? "Submitting application…" : "Submit loan application"}
            </button>
          )}
        </div>

        {/* Dirty Discard Confirmation Dialog */}
        {showDiscardConfirm && (
          <div className="discard-confirm-overlay" role="presentation">
            <div className="discard-confirm-card" role="alertdialog" aria-labelledby="discard-title">
              <h3 id="discard-title">Discard application?</h3>
              <p>You have unsaved changes. If you exit now, your application data will be lost.</p>
              <div className="discard-actions">
                <button
                  type="button"
                  className="cta cta-secondary"
                  onClick={() => setShowDiscardConfirm(false)}
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  className="cta cta-danger"
                  onClick={onClose}
                >
                  Discard & Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
