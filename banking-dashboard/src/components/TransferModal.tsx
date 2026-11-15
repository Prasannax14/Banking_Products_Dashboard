import { useState, useEffect, useRef, useId, type JSX } from "react";
import type { User, Beneficiary, FundTransfer, DueItem } from "../domain/types.js";
import { formatINR } from "../utils/format.js";
import {
  validateBeneficiary,
  validateTransferAmount,
  calculateRemainingDailyLimit,
  DEMO_OTP,
  DAILY_TRANSFER_LIMIT,
} from "../utils/transferValidation.js";
import {
  fetchBeneficiaries,
  createBeneficiary,
  fetchTransfers,
  submitTransfer,
} from "../api/transfersApi.js";

export interface TransferModalProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  initialDue?: DueItem | null;
  onTransferSuccess?: (transfer: FundTransfer, updatedBalance: number) => void;
}

export default function TransferModal({
  user,
  isOpen,
  onClose,
  initialDue,
  onTransferSuccess,
}: TransferModalProps): JSX.Element | null {
  const titleId = useId();
  const descId = useId();
  const modalRef = useRef<HTMLDivElement | null>(null);

  // Stepper state: 1: Beneficiary, 2: Amount/Remark, 3: OTP, 4: Receipt
  const [step, setStep] = useState<number>(1);

  // Beneficiaries list and selected beneficiary
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [selectedBenId, setSelectedBenId] = useState<string>("");
  const [isAddingNew, setIsAddingNew] = useState<boolean>(false);

  // New beneficiary fields
  const [newName, setNewName] = useState("");
  const [newAccountNumber, setNewAccountNumber] = useState("");
  const [newIfsc, setNewIfsc] = useState("");
  const [newBankName, setNewBankName] = useState("");
  const [benErrors, setBenErrors] = useState<Record<string, string>>({});

  // Step 2: Amount & Remark
  const [amount, setAmount] = useState<number>(0);
  const [amountStr, setAmountStr] = useState<string>("");
  const [remark, setRemark] = useState<string>("");
  const [amountError, setAmountError] = useState<string>("");

  // Step 3: OTP
  const [otpInput, setOtpInput] = useState<string>("");
  const [otpError, setOtpError] = useState<string>("");
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [lockoutRemaining, setLockoutRemaining] = useState<number>(0);

  // Step 4: Receipt
  const [completedTransfer, setCompletedTransfer] = useState<FundTransfer | null>(null);
  const [newBalance, setNewBalance] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Daily limit
  const [remainingDailyLimit, setRemainingDailyLimit] = useState<number>(DAILY_TRANSFER_LIMIT);

  // Dirty state tracking for close confirmation
  const isDirty = step > 1 || Boolean(amountStr) || Boolean(newName) || Boolean(otpInput);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);

  const availableBalance = user.accounts?.availableBalance ?? 0;

  // Load beneficiaries & past transfers on modal open
  useEffect(() => {
    if (!isOpen) return;

    fetchBeneficiaries(user.id).then((bens) => {
      setBeneficiaries(bens);
      if (initialDue) {
        // Pre-fill system beneficiary for the specific due item
        const systemBen: Beneficiary = {
          id: `sys-${initialDue.id}`,
          userId: user.id,
          name: `Prasanna Bank - ${initialDue.productName}`,
          accountNumber: "98765432100000",
          ifsc: "PRAS0001000",
          bankName: "Prasanna Internal Settlement",
        };
        setBeneficiaries([systemBen, ...bens]);
        setSelectedBenId(systemBen.id);
        setAmount(initialDue.amount);
        setAmountStr(String(initialDue.amount));
        setRemark(`${initialDue.productName} Repayment`);
        setStep(2); // Jump directly to Amount step for Pay Now!
      } else if (bens.length > 0 && !selectedBenId) {
        setSelectedBenId(bens[0]?.id || "");
      }
    });

    fetchTransfers().then((trfs) => {
      const remaining = calculateRemainingDailyLimit(trfs);
      setRemainingDailyLimit(remaining);
    });
  }, [isOpen, user.id, initialDue]);

  // Lockout countdown timer
  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const interval = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setFailedAttempts(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutRemaining]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        if (step === 4) {
          onClose();
        } else if (isDirty) {
          setShowDiscardConfirm(true);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isDirty, step, onClose]);

  if (!isOpen) return null;

  // Selected Beneficiary object
  const currentBeneficiary = beneficiaries.find((b) => b.id === selectedBenId);

  // Step 1: Beneficiary submission
  async function handleBeneficiaryNext() {
    if (isAddingNew) {
      const validation = validateBeneficiary(newName, newAccountNumber, newIfsc);
      if (!validation.isValid) {
        setBenErrors(validation.errors);
        return;
      }
      setBenErrors({});
      try {
        const added = await createBeneficiary({
          name: newName,
          accountNumber: newAccountNumber,
          ifsc: newIfsc,
          bankName: newBankName || "Other Bank",
        });
        setBeneficiaries((prev) => [added, ...prev]);
        setSelectedBenId(added.id);
        setIsAddingNew(false);
        setStep(2);
      } catch (err) {
        setBenErrors({ name: err instanceof Error ? err.message : "Failed to add beneficiary" });
      }
    } else {
      if (!selectedBenId) {
        setBenErrors({ name: "Please select a beneficiary to continue" });
        return;
      }
      setBenErrors({});
      setStep(2);
    }
  }

  // Step 2: Amount validation
  function handleAmountNext() {
    const amtNum = parseFloat(amountStr);
    const validation = validateTransferAmount(amtNum, availableBalance, remainingDailyLimit);
    if (!validation.isValid) {
      setAmountError(validation.error || "Invalid transfer amount");
      return;
    }
    setAmountError("");
    setAmount(amtNum);
    setStep(3);
  }

  // Step 3: OTP submission
  async function handleOtpSubmit() {
    if (lockoutRemaining > 0) return;

    if (otpInput.trim() !== DEMO_OTP) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);

      if (nextAttempts >= 3) {
        setLockoutRemaining(60);
        setOtpError("Security lockout: 3 incorrect attempts. Please wait 60 seconds.");
      } else {
        setOtpError(
          `Incorrect demo OTP. ${3 - nextAttempts} attempt(s) remaining. (Hint: ${DEMO_OTP})`
        );
      }
      return;
    }

    setOtpError("");
    setIsSubmitting(true);

    try {
      const ben = currentBeneficiary!;
      const result = await submitTransfer({
        beneficiaryName: ben.name,
        accountNumber: ben.accountNumber,
        ifsc: ben.ifsc,
        amount,
        remark: remark.trim() || undefined,
      });

      setCompletedTransfer(result.transfer);
      setNewBalance(result.updatedBalance);
      onTransferSuccess?.(result.transfer, result.updatedBalance);
      setStep(4);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Transfer failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (step === 4) onClose();
          else if (isDirty) setShowDiscardConfirm(true);
          else onClose();
        }
      }}
      role="presentation"
    >
      <div
        ref={modalRef}
        className="modal-card transfer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
      >
        <div className="modal-header">
          <div>
            <div className="badge badge-teal" style={{ marginBottom: 6 }}>
              Instant Transfer
            </div>
            <h2 id={titleId} className="modal-title">
              {step === 4 ? "Transfer Successful" : "Transfer Funds"}
            </h2>
            <p id={descId} className="modal-subtitle">
              {step === 1 && "Select or add a verified payee beneficiary."}
              {step === 2 && `Enter amount to debit from ${user.name}'s account.`}
              {step === 3 && "Authorize transfer with one-time verification code."}
              {step === 4 && "Transaction settled and receipt generated."}
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={() => {
              if (step === 4) onClose();
              else if (isDirty) setShowDiscardConfirm(true);
              else onClose();
            }}
            aria-label="Close transfer modal"
          >
            ✕
          </button>
        </div>

        {/* Stepper Progress Bar */}
        {step < 4 && (
          <div className="transfer-stepper" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={4}>
            {[
              { num: 1, label: "Beneficiary" },
              { num: 2, label: "Amount" },
              { num: 3, label: "Verify" },
              { num: 4, label: "Receipt" },
            ].map((s) => (
              <div
                key={s.num}
                className={`step-indicator ${step === s.num ? "active" : step > s.num ? "done" : ""}`}
              >
                <span className="step-circle">{step > s.num ? "✓" : s.num}</span>
                <span className="step-label">{s.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* STEP 1: Beneficiary */}
        {step === 1 && (
          <div className="transfer-step-body">
            {!isAddingNew ? (
              <div className="beneficiary-select-wrap">
                <div className="ben-select-header">
                  <label className="field-label" htmlFor="saved-ben-list">
                    Choose Payee
                  </label>
                  <button
                    type="button"
                    className="cta cta-secondary cta-compact"
                    onClick={() => setIsAddingNew(true)}
                  >
                    + Add New Payee
                  </button>
                </div>

                {beneficiaries.length === 0 ? (
                  <div className="empty-state">
                    <p>No saved beneficiaries found.</p>
                    <button
                      type="button"
                      className="cta cta-primary"
                      onClick={() => setIsAddingNew(true)}
                    >
                      Add Your First Payee
                    </button>
                  </div>
                ) : (
                  <div className="ben-cards-list" role="radiogroup" aria-label="Saved Payees">
                    {beneficiaries.map((b) => (
                      <div
                        key={b.id}
                        className={`ben-card ${selectedBenId === b.id ? "selected" : ""}`}
                        onClick={() => setSelectedBenId(b.id)}
                        role="radio"
                        aria-checked={selectedBenId === b.id}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === " " || e.key === "Enter") {
                            e.preventDefault();
                            setSelectedBenId(b.id);
                          }
                        }}
                      >
                        <div className="ben-avatar" aria-hidden="true">
                          {b.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="ben-info">
                          <div className="ben-name">{b.name}</div>
                          <div className="ben-acc">
                            A/C: •••• {b.accountNumber.slice(-4)} • {b.ifsc}
                          </div>
                          <div className="ben-bank">{b.bankName}</div>
                        </div>
                        {selectedBenId === b.id && (
                          <span className="ben-check-icon" aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {benErrors.name && <p className="field-error">{benErrors.name}</p>}
              </div>
            ) : (
              <div className="new-beneficiary-form">
                <div className="ben-select-header">
                  <h3 className="new-ben-title">Add New Beneficiary</h3>
                  <button
                    type="button"
                    className="cta cta-secondary cta-compact"
                    onClick={() => {
                      setIsAddingNew(false);
                      setBenErrors({});
                    }}
                  >
                    ← Select Saved
                  </button>
                </div>

                <div className="form-group">
                  <label htmlFor="new-ben-name" className="field-label">
                    Full Legal Name
                  </label>
                  <input
                    id="new-ben-name"
                    type="text"
                    className="input-field"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Ramesh Sharma"
                  />
                  {benErrors.name && <p className="field-error">{benErrors.name}</p>}
                </div>

                <div className="form-group">
                  <label htmlFor="new-ben-acc" className="field-label">
                    Account Number (9–18 digits)
                  </label>
                  <input
                    id="new-ben-acc"
                    type="text"
                    inputMode="numeric"
                    className="input-field"
                    value={newAccountNumber}
                    onChange={(e) => setNewAccountNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder="e.g. 98765432101234"
                  />
                  {benErrors.accountNumber && (
                    <p className="field-error">{benErrors.accountNumber}</p>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="new-ben-ifsc" className="field-label">
                    IFSC Code
                  </label>
                  <input
                    id="new-ben-ifsc"
                    type="text"
                    className="input-field"
                    value={newIfsc}
                    onChange={(e) => setNewIfsc(e.target.value.toUpperCase())}
                    placeholder="e.g. PRAS0001234"
                  />
                  {benErrors.ifsc && <p className="field-error">{benErrors.ifsc}</p>}
                </div>

                <div className="form-group">
                  <label htmlFor="new-ben-bank" className="field-label">
                    Bank & Branch Name (Optional)
                  </label>
                  <input
                    id="new-ben-bank"
                    type="text"
                    className="input-field"
                    value={newBankName}
                    onChange={(e) => setNewBankName(e.target.value)}
                    placeholder="e.g. Prasanna Bank - Chennai Main"
                  />
                </div>
              </div>
            )}

            <div className="modal-actions" style={{ marginTop: 24 }}>
              <button type="button" className="cta cta-secondary" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="cta cta-primary"
                onClick={handleBeneficiaryNext}
              >
                Proceed to Amount →
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Amount and Remark */}
        {step === 2 && currentBeneficiary && (
          <div className="transfer-step-body">
            <div className="transfer-payee-summary">
              <span className="payee-label">Transferring to:</span>
              <div className="payee-detail">
                <strong>{currentBeneficiary.name}</strong> • A/C ••••{" "}
                {currentBeneficiary.accountNumber.slice(-4)} ({currentBeneficiary.ifsc})
              </div>
            </div>

            <div className="balance-info-callout">
              <div className="balance-line">
                <span>Available Balance:</span>
                <strong>{formatINR(availableBalance)}</strong>
              </div>
              <div className="balance-line">
                <span>Remaining 24h Daily Limit:</span>
                <strong>{formatINR(remainingDailyLimit)}</strong>
              </div>
            </div>

            <div className="form-group" style={{ marginTop: 18 }}>
              <label htmlFor="transfer-amt-input" className="field-label">
                Transfer Amount (INR)
              </label>
              <div className="amt-input-wrap">
                <span className="currency-prefix">₹</span>
                <input
                  id="transfer-amt-input"
                  type="number"
                  min="1"
                  max={Math.min(availableBalance, remainingDailyLimit)}
                  className="input-field amt-field"
                  value={amountStr}
                  onChange={(e) => {
                    setAmountStr(e.target.value);
                    setAmountError("");
                  }}
                  placeholder="0"
                  autoFocus
                />
              </div>
              {amountError && <p className="field-error">{amountError}</p>}
            </div>

            {/* Live projected balance preview */}
            {parseFloat(amountStr) > 0 && (
              <div className="projected-balance-box">
                <span>Projected balance after transfer:</span>
                <strong
                  style={{
                    color:
                      availableBalance - parseFloat(amountStr) >= 0
                        ? "var(--navy)"
                        : "var(--crimson)",
                  }}
                >
                  {formatINR(Math.max(0, availableBalance - parseFloat(amountStr)))}
                </strong>
              </div>
            )}

            <div className="form-group" style={{ marginTop: 14 }}>
              <label htmlFor="transfer-remark-input" className="field-label">
                Remark / Reference (Optional)
              </label>
              <input
                id="transfer-remark-input"
                type="text"
                maxLength={80}
                className="input-field"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="e.g. Rent, Family support, Loan EMI"
              />
            </div>

            <div className="modal-actions" style={{ marginTop: 24 }}>
              <button
                type="button"
                className="cta cta-secondary"
                onClick={() => setStep(1)}
              >
                ← Back
              </button>
              <button
                type="button"
                className="cta cta-primary"
                onClick={handleAmountNext}
              >
                Authorize Payment →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: OTP Verification */}
        {step === 3 && (
          <div className="transfer-step-body">
            <div className="otp-instructions">
              <span className="otp-icon" aria-hidden="true">
                🔒
              </span>
              <p>
                A one-time authorization code was sent to your registered mobile device.
              </p>
              <div className="otp-demo-hint">
                Demo Security Hint: Use code <strong>{DEMO_OTP}</strong>
              </div>
            </div>

            <div className="otp-input-container">
              <label htmlFor="otp-verify-input" className="field-label">
                Enter 6-Digit OTP
              </label>
              <input
                id="otp-verify-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                disabled={lockoutRemaining > 0 || isSubmitting}
                className="input-field otp-box"
                value={otpInput}
                onChange={(e) => {
                  setOtpInput(e.target.value.replace(/\D/g, ""));
                  setOtpError("");
                }}
                placeholder="••••••"
                autoFocus
              />
              {otpError && <p className="field-error">{otpError}</p>}
              {lockoutRemaining > 0 && (
                <p className="field-lockout">
                  ⏳ Account locked for {lockoutRemaining}s due to consecutive failed attempts.
                </p>
              )}
            </div>

            <div className="transfer-confirm-summary">
              <div className="summary-row">
                <span>Beneficiary:</span>
                <strong>{currentBeneficiary?.name}</strong>
              </div>
              <div className="summary-row">
                <span>Amount:</span>
                <strong style={{ color: "var(--navy)" }}>{formatINR(amount)}</strong>
              </div>
              {remark && (
                <div className="summary-row">
                  <span>Remark:</span>
                  <span>{remark}</span>
                </div>
              )}
            </div>

            <div className="modal-actions" style={{ marginTop: 24 }}>
              <button
                type="button"
                className="cta cta-secondary"
                disabled={isSubmitting}
                onClick={() => setStep(2)}
              >
                ← Back
              </button>
              <button
                type="button"
                className="cta cta-primary"
                disabled={otpInput.length < 6 || lockoutRemaining > 0 || isSubmitting}
                onClick={handleOtpSubmit}
              >
                {isSubmitting ? "Processing…" : `Confirm & Pay ${formatINR(amount)}`}
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Printable Receipt */}
        {step === 4 && completedTransfer && (
          <div className="transfer-step-body printable-receipt-wrap">
            <div className="receipt-success-banner">
              <div className="success-badge-icon" aria-hidden="true">
                ✓
              </div>
              <h3 className="receipt-headline">Transfer Settled Successfully</h3>
              <p className="receipt-sub">
                Funds have been debited and routed through Prasanna IMPS/NEFT Gateway.
              </p>
            </div>

            <div className="receipt-card-body printable-area">
              <div className="receipt-card-header">
                <span className="brand-name">Prasanna Bank</span>
                <span className="receipt-type">Payment Receipt</span>
              </div>

              <div className="receipt-amount-display">
                <span className="amt-label">Amount Transferred</span>
                <div className="amt-val">{formatINR(completedTransfer.amount)}</div>
              </div>

              <div className="receipt-details-list">
                <div className="receipt-detail-item">
                  <span className="lbl">Reference Number</span>
                  <strong className="val ref-val">{completedTransfer.referenceNumber}</strong>
                </div>
                <div className="receipt-detail-item">
                  <span className="lbl">Date & Time</span>
                  <span className="val">
                    {new Date(completedTransfer.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
                <div className="receipt-detail-item">
                  <span className="lbl">Beneficiary Name</span>
                  <strong className="val">{completedTransfer.beneficiaryName}</strong>
                </div>
                <div className="receipt-detail-item">
                  <span className="lbl">Account Number</span>
                  <span className="val">
                    •••• {completedTransfer.accountNumber.slice(-4)}
                  </span>
                </div>
                <div className="receipt-detail-item">
                  <span className="lbl">IFSC Code</span>
                  <span className="val">{completedTransfer.ifsc}</span>
                </div>
                {completedTransfer.remark && (
                  <div className="receipt-detail-item">
                    <span className="lbl">Remark</span>
                    <span className="val">{completedTransfer.remark}</span>
                  </div>
                )}
                <div className="receipt-detail-item" style={{ borderTop: "1px dashed var(--line)", paddingTop: 8 }}>
                  <span className="lbl">New Available Balance</span>
                  <strong className="val" style={{ color: "var(--emerald)" }}>
                    {formatINR(newBalance)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="modal-actions" style={{ marginTop: 24 }}>
              <button
                type="button"
                className="cta cta-secondary"
                onClick={() => window.print()}
              >
                Download / Print Receipt 🖨️
              </button>
              <button type="button" className="cta cta-primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        )}

        {/* Discard Confirmation Alert Dialog */}
        {showDiscardConfirm && (
          <div className="discard-dialog-backdrop" role="presentation">
            <div
              className="discard-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="discard-title"
              aria-describedby="discard-desc"
            >
              <h3 id="discard-title" className="discard-title">
                Discard Transfer?
              </h3>
              <p id="discard-desc" className="discard-desc">
                You have an unconfirmed payment in progress. If you exit now, your transfer details will be discarded.
              </p>
              <div className="discard-actions">
                <button
                  type="button"
                  className="cta cta-secondary"
                  onClick={() => setShowDiscardConfirm(false)}
                >
                  Continue Transfer
                </button>
                <button
                  type="button"
                  className="cta cta-danger"
                  onClick={() => {
                    setShowDiscardConfirm(false);
                    onClose();
                  }}
                >
                  Discard Payment
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

