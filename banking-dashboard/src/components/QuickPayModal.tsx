import { useState, useEffect, useRef, useId, type JSX } from "react";
import type { DueItem, User } from "../domain/types.js";
import { formatINR } from "../utils/format.js";

interface QuickPayModalProps {
  due: DueItem | null;
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess?: (due: DueItem, paidAmount: number) => void;
}

export default function QuickPayModal({
  due,
  user,
  isOpen,
  onClose,
  onPaymentSuccess,
}: QuickPayModalProps): JSX.Element | null {
  const modalId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  const [payAmount, setPayAmount] = useState<number>(due?.amount ?? 0);
  const [payType, setPayType] = useState<"full" | "min">("full");
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [successReceipt, setSuccessReceipt] = useState<string | null>(null);

  useEffect(() => {
    if (due) {
      setPayAmount(due.amount);
      setPayType("full");
      setIsProcessing(false);
      setSuccessReceipt(null);
    }
  }, [due]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !due) return null;

  const availableBalance = user.accounts?.availableBalance ?? 485000;
  const isCard = due.type === "credit_card";

  const handlePay = () => {
    setIsProcessing(true);
    setTimeout(() => {
      const refNo = `PAY-${Date.now().toString(36).toUpperCase()}`;
      setSuccessReceipt(refNo);
      setIsProcessing(false);
      onPaymentSuccess?.(due, payAmount);
    }, 400);
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-card quick-pay-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${modalId}-title`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <span className={`status-pill pill-${due.severity}`}>
              {due.severity.toUpperCase()}
            </span>
            <h2 id={`${modalId}-title`} className="modal-title">
              Pay {due.productName}
            </h2>
            <p className="modal-subtitle">
              Due Date: <strong>{due.formattedDueDate}</strong> ({due.daysUntilDue < 0 ? `${Math.abs(due.daysUntilDue)} days overdue` : due.daysUntilDue === 0 ? "Due today" : `${due.daysUntilDue} days remaining`})
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close payment modal"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="step-body">
          {successReceipt ? (
            <div className="payment-success-card" role="status">
              <span className="success-icon" aria-hidden="true">✓</span>
              <h3 className="success-title">Payment Successful!</h3>
              <p className="success-desc">
                Your payment of <strong>{formatINR(payAmount)}</strong> for {due.productName} has been processed instantly.
              </p>
              <div className="receipt-box">
                <div className="receipt-row">
                  <span>Reference ID:</span>
                  <strong>{successReceipt}</strong>
                </div>
                <div className="receipt-row">
                  <span>Paid From:</span>
                  <span>Primary Savings Account (A/c ending 1234)</span>
                </div>
                <div className="receipt-row">
                  <span>Timestamp:</span>
                  <span>{new Date().toLocaleTimeString()}</span>
                </div>
              </div>
              <button type="button" className="cta cta-primary" onClick={onClose}>
                Done
              </button>
            </div>
          ) : (
            <>
              {/* Card Choice between Full and Minimum Due */}
              {isCard && due.minimumDue && (
                <div className="pay-choice-grid">
                  <label className={`pay-choice-card ${payType === "full" ? "active" : ""}`}>
                    <input
                      type="radio"
                      name="payChoice"
                      checked={payType === "full"}
                      onChange={() => {
                        setPayType("full");
                        setPayAmount(due.amount);
                      }}
                    />
                    <div>
                      <span className="choice-label">Total Outstanding</span>
                      <strong className="choice-val">{formatINR(due.amount)}</strong>
                    </div>
                  </label>

                  <label className={`pay-choice-card ${payType === "min" ? "active" : ""}`}>
                    <input
                      type="radio"
                      name="payChoice"
                      checked={payType === "min"}
                      onChange={() => {
                        setPayType("min");
                        setPayAmount(due.minimumDue ?? 500);
                      }}
                    />
                    <div>
                      <span className="choice-label">Minimum Amount Due</span>
                      <strong className="choice-val">{formatINR(due.minimumDue)}</strong>
                    </div>
                  </label>
                </div>
              )}

              {/* Amount Display */}
              <div className="pay-amount-box">
                <span className="pay-amount-label">Amount to Pay</span>
                <span className="pay-amount-value">{formatINR(payAmount)}</span>
              </div>

              {/* From Account */}
              <div className="payer-account-box">
                <span className="payer-label">Paying From</span>
                <div className="payer-details">
                  <span className="payer-name">Everyday Savings Account</span>
                  <span className="payer-bal">Available: {formatINR(availableBalance)}</span>
                </div>
              </div>

              <div className="modal-footer" style={{ padding: "16px 0 0", background: "transparent" }}>
                <button type="button" className="cta cta-secondary" onClick={onClose}>
                  Cancel
                </button>
                <div className="footer-spacer" />
                <button
                  type="button"
                  className="cta cta-primary"
                  disabled={isProcessing || availableBalance < payAmount}
                  onClick={handlePay}
                >
                  {isProcessing ? "Processing payment…" : `Pay ${formatINR(payAmount)}`}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
