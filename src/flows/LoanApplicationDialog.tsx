import { useMemo, useState } from 'react';
import { api, ApiError } from '../api/client';
import { DialogSheet } from '../components/DialogSheet';
import type { LoanEligibilityResult } from '../domain/eligibility';
import { calculateEmi } from '../domain/emi';
import type { LoanApplication, Product } from '../domain/types';
import { formatINR } from '../utils/format';

interface LoanApplicationDialogProps {
  products: Product[];
  eligibility: Record<string, LoanEligibilityResult>;
  applications: LoanApplication[];
  initialProductId?: string;
  initialMode?: 'apply' | 'list';
  offline: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

export default function LoanApplicationDialog({
  products,
  eligibility,
  applications,
  initialProductId,
  initialMode = 'apply',
  offline,
  onClose,
  onSuccess,
}: LoanApplicationDialogProps) {
  const eligibleLoans = useMemo(
    () => products.filter((p) => p.category === 'loans' && eligibility[p.id]?.result === 'eligible'),
    [products, eligibility]
  );

  const [mode, setMode] = useState<'apply' | 'list'>(
    initialMode === 'list' || eligibleLoans.length === 0 ? 'list' : 'apply'
  );
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialProductId && eligibleLoans.some((l) => l.id === initialProductId)) {
      return initialProductId;
    }
    return eligibleLoans[0]?.id ?? '';
  });

  const selectedLoan = eligibleLoans.find((l) => l.id === selectedId) ?? eligibleLoans[0];
  const selectedElig = selectedLoan ? eligibility[selectedLoan.id] : undefined;
  const minAmount = selectedLoan?.eligibility?.minLoanAmount ?? 50000;
  const maxAmount = selectedElig?.maxAmount ?? minAmount;

  const [amount, setAmount] = useState<number>(() => Math.min(maxAmount, Math.max(minAmount, Math.round(maxAmount / 2))));
  const [tenure, setTenure] = useState<number>(() => selectedLoan?.eligibility?.tenureMonths ?? 60);
  const [purpose, setPurpose] = useState<string>('Home renovation / personal milestone');
  const [docsAck, setDocsAck] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [idemKey] = useState<string>(() => `app-${crypto.randomUUID()}`);

  const emi = useMemo(
    () => calculateEmi(amount, selectedElig?.indicativeRate ?? 7.9, tenure).emi,
    [amount, selectedElig?.indicativeRate, tenure]
  );

  const handleProductChange = (newId: string) => {
    setSelectedId(newId);
    const loan = eligibleLoans.find((l) => l.id === newId);
    const el = loan ? eligibility[loan.id] : undefined;
    const min = loan?.eligibility?.minLoanAmount ?? 50000;
    const max = el?.maxAmount ?? min;
    setAmount(Math.min(max, Math.max(min, Math.round(max / 2))));
    setTenure(loan?.eligibility?.tenureMonths ?? 60);
  };

  const handleSubmit = async () => {
    if (!selectedLoan || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.createApplication({
        productId: selectedLoan.id,
        amount,
        tenureMonths: tenure,
        purpose,
        idempotencyKey: idemKey,
      });
      await onSuccess();
      setMode('list');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (appId: string, action: 'fast_forward' | 'withdraw') => {
    setError(null);
    try {
      await api.advanceApplication(appId, action);
      await onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed');
    }
  };

  const steps = ['Loan', 'Details', 'Documents', 'Review'];

  return (
    <DialogSheet
      open
      onClose={onClose}
      title={mode === 'apply' ? 'Apply for a Loan' : 'Loan Applications'}
      footer={
        mode === 'apply' && selectedLoan ? (
          <>
            {step > 1 ? (
              <button type="button" className="btn btn-outline" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}>
                Back
              </button>
            ) : (
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Cancel
              </button>
            )}
            {step < 4 ? (
              <button
                type="button"
                className="btn btn-accent"
                disabled={
                  (step === 2 && purpose.trim().length < 3) ||
                  (step === 3 && !docsAck)
                }
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              >
                Continue
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-accent"
                disabled={submitting || offline}
                onClick={handleSubmit}
              >
                {submitting ? 'Submitting…' : 'Submit application'}
              </button>
            )}
          </>
        ) : (
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        )
      }
    >
      <div className="tabs-scroller" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'apply'}
          className="tab-btn"
          disabled={eligibleLoans.length === 0}
          onClick={() => setMode('apply')}
        >
          New Application
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'list'}
          className="tab-btn"
          onClick={() => setMode('list')}
        >
          My Applications ({applications.length})
        </button>
      </div>

      {error ? (
        <div className="status-pill pill-danger" role="alert">
          {error}
        </div>
      ) : null}

      {mode === 'apply' && selectedLoan ? (
        <>
          <div className="stepper" aria-label="Application steps">
            {steps.map((label, idx) => {
              const num = idx + 1;
              return (
                <div
                  key={label}
                  className={`step-item ${num < step ? 'step-done' : ''}`}
                  aria-current={num === step ? 'step' : undefined}
                >
                  <span className="step-circle">{num}</span>
                  <span className="step-label">{label}</span>
                </div>
              );
            })}
          </div>

          {step === 1 ? (
            <>
              <div className="field-group">
                <label htmlFor="loan-select" className="field-label">Select eligible loan</label>
                <select
                  id="loan-select"
                  className="field-select"
                  value={selectedLoan.id}
                  onChange={(e) => handleProductChange(e.target.value)}
                >
                  {eligibleLoans.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} (up to {formatINR(eligibility[l.id]?.maxAmount ?? 0)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="range-wrap">
                <div className="range-header">
                  <label htmlFor="apply-amount" className="field-label">Requested amount</label>
                  <span className="range-value-pill">{formatINR(amount)}</span>
                </div>
                <input
                  id="apply-amount"
                  type="range"
                  className="range-input"
                  min={minAmount}
                  max={Math.max(minAmount, maxAmount)}
                  step={5000}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                />
              </div>

              <div className="range-wrap">
                <div className="range-header">
                  <label htmlFor="apply-tenure" className="field-label">Tenure</label>
                  <span className="range-value-pill">{tenure} months</span>
                </div>
                <input
                  id="apply-tenure"
                  type="range"
                  className="range-input"
                  min={12}
                  max={selectedLoan.eligibility?.tenureMonths ?? 60}
                  step={6}
                  value={tenure}
                  onChange={(e) => setTenure(Number(e.target.value))}
                />
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <div className="field-group">
              <label htmlFor="loan-purpose" className="field-label">Purpose of loan</label>
              <input
                id="loan-purpose"
                type="text"
                className="field-input"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>
          ) : null}

          {step === 3 ? (
            <div className="nw-box">
              <h3 className="nw-box-heading">Required Documents (Demo — nothing uploaded)</h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {(selectedLoan.requiredDocuments ?? []).map((doc) => (
                  <li key={doc}>{doc}</li>
                ))}
              </ul>
              <label className="compare-label" style={{ justifyContent: 'flex-start', paddingInline: 0 }}>
                <input
                  type="checkbox"
                  checked={docsAck}
                  onChange={(e) => setDocsAck(e.target.checked)}
                />
                <span>I confirm these demo documents are available</span>
              </label>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="nw-box">
              <h3 className="nw-box-heading">Review Application</h3>
              <div className="nw-row">
                <span className="nw-row-label">Loan product</span>
                <span className="nw-row-val">{selectedLoan.name}</span>
              </div>
              <div className="nw-row">
                <span className="nw-row-label">Amount</span>
                <span className="nw-row-val">{formatINR(amount)}</span>
              </div>
              <div className="nw-row">
                <span className="nw-row-label">Tenure</span>
                <span className="nw-row-val">{tenure} months</span>
              </div>
              <div className="nw-row">
                <span className="nw-row-label">Indicative rate & EMI</span>
                <span className="nw-row-val">
                  {selectedElig?.indicativeRate.toFixed(2)}% · {formatINR(emi)}/mo
                </span>
              </div>
              <div className="nw-row">
                <span className="nw-row-label">Purpose</span>
                <span className="nw-row-val">{purpose}</span>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {applications.length === 0 ? (
            <p className="menu-profile-meta">No loan applications yet.</p>
          ) : (
            applications.map((app) => (
              <div key={app.id} className="nw-box" data-testid={`application-${app.id}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>{app.productName}</strong>
                  <span
                    className={`status-pill ${
                      app.status === 'Approved'
                        ? 'pill-success'
                        : app.status === 'Rejected' || app.status === 'Withdrawn'
                        ? 'pill-danger'
                        : 'pill-neutral'
                    }`}
                  >
                    {app.status}
                  </span>
                </div>
                <div className="nw-row">
                  <span className="nw-row-label">Amount & Tenure</span>
                  <span className="nw-row-val">
                    {formatINR(app.amount)} · {app.tenureMonths}m
                  </span>
                </div>
                {app.status === 'Submitted' || app.status === 'Under review' ? (
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={offline}
                      onClick={() => handleAction(app.id, 'fast_forward')}
                    >
                      Fast-forward (demo)
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={offline}
                      onClick={() => handleAction(app.id, 'withdraw')}
                    >
                      Withdraw
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      )}
    </DialogSheet>
  );
}
