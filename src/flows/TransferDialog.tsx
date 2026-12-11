import { useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import { DialogSheet } from '../components/DialogSheet';
import type { Beneficiary, DemoUser } from '../domain/types';
import { formatINR } from '../utils/format';

interface TransferDialogProps {
  user: DemoUser;
  initialAmount?: number;
  initialNote?: string;
  offline: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

const DAILY_LIMIT = 100000;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export default function TransferDialog({
  user,
  initialAmount,
  initialNote,
  offline,
  onClose,
  onSuccess,
}: TransferDialogProps) {
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [beneficiaryId, setBeneficiaryId] = useState<string>('');
  const [showAddBen, setShowAddBen] = useState(false);
  const [benName, setBenName] = useState('');
  const [benAccount, setBenAccount] = useState('');
  const [benIfsc, setBenIfsc] = useState('');
  const [benBank, setBenBank] = useState('');

  const [amount, setAmount] = useState<string>(() => (initialAmount ? String(initialAmount) : '5000'));
  const [note, setNote] = useState<string>(() => initialNote ?? '');
  const [step, setStep] = useState<'form' | 'otp' | 'receipt'>('form');
  const [otp, setOtp] = useState('');
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idemKey] = useState(() => `trf-${crypto.randomUUID()}`);
  const [receipt, setReceipt] = useState<{
    reference: string;
    amount: number;
    balanceAfter: number;
    beneficiaryName: string;
  } | null>(null);

  useEffect(() => {
    api.getBeneficiaries().then((res) => {
      setBeneficiaries(res.beneficiaries);
      if (res.beneficiaries[0]) setBeneficiaryId(res.beneficiaries[0].id);
    });
  }, []);

  const numAmount = Math.round(Number(amount) || 0);
  const balanceAfter = user.accounts.availableBalance - numAmount;
  const amountInvalid = numAmount <= 0 || numAmount > DAILY_LIMIT || numAmount > user.accounts.availableBalance;

  const handleAddBeneficiary = async () => {
    setError(null);
    if (!/^\d{9,18}$/.test(benAccount.trim())) {
      setError('Account number must be 9 to 18 digits');
      return;
    }
    if (!IFSC_RE.test(benIfsc.trim().toUpperCase())) {
      setError('IFSC must match format e.g. HDFC0000240');
      return;
    }
    try {
      const res = await api.createBeneficiary({
        name: benName,
        accountNumber: benAccount,
        ifsc: benIfsc.toUpperCase(),
        bankName: benBank || 'External Bank',
      });
      setBeneficiaries((prev) => [...prev, res.beneficiary]);
      setBeneficiaryId(res.beneficiary.id);
      setShowAddBen(false);
      setBenName('');
      setBenAccount('');
      setBenIfsc('');
      setBenBank('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add beneficiary');
    }
  };

  const handleVerifyOtpAndTransfer = async () => {
    setError(null);
    const now = Date.now();
    if (lockUntil > now) {
      setError(`Too many wrong OTP attempts. Try again in ${Math.ceil((lockUntil - now) / 1000)}s.`);
      return;
    }
    if (otp.trim() !== '123456') {
      const nextAttempts = otpAttempts + 1;
      setOtpAttempts(nextAttempts);
      if (nextAttempts >= 3) {
        setLockUntil(Date.now() + 60000);
        setError('3 failed OTP attempts. Locked for 60 seconds.');
      } else {
        setError(`Incorrect demo OTP (use 123456). ${3 - nextAttempts} attempt(s) left.`);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createTransfer({
        beneficiaryId,
        amount: numAmount,
        note,
        idempotencyKey: idemKey,
      });
      setReceipt(res.transfer);
      setStep('receipt');
      await onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogSheet
      open
      onClose={onClose}
      title={step === 'receipt' ? 'Transfer Receipt (Demo)' : 'Transfer Funds (Demo)'}
      footer={
        step === 'form' ? (
          <>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-accent"
              disabled={!beneficiaryId || amountInvalid || offline}
              onClick={() => {
                setError(null);
                setStep('otp');
              }}
            >
              Continue to OTP
            </button>
          </>
        ) : step === 'otp' ? (
          <>
            <button type="button" className="btn btn-outline" onClick={() => setStep('form')}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-accent"
              disabled={submitting || offline}
              onClick={handleVerifyOtpAndTransfer}
            >
              {submitting ? 'Sending…' : 'Confirm transfer'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-outline" onClick={() => window.print()}>
              Print receipt
            </button>
            <button type="button" className="btn btn-accent" onClick={onClose}>
              Done
            </button>
          </>
        )
      }
    >
      {error ? (
        <div className="status-pill pill-danger" role="alert">
          {error}
        </div>
      ) : null}

      {step === 'form' ? (
        <>
          <div className="field-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="trf-ben" className="field-label">Beneficiary</label>
              <button
                type="button"
                className="filter-chip"
                onClick={() => setShowAddBen((s) => !s)}
              >
                {showAddBen ? 'Cancel new' : '+ Add beneficiary'}
              </button>
            </div>
            <select
              id="trf-ben"
              className="field-select"
              value={beneficiaryId}
              onChange={(e) => setBeneficiaryId(e.target.value)}
            >
              {beneficiaries.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} · {b.bankName} ({b.ifsc})
                </option>
              ))}
            </select>
          </div>

          {showAddBen ? (
            <div className="nw-box">
              <h3 className="nw-box-heading">New Beneficiary</h3>
              <div className="field-group">
                <label htmlFor="ben-name" className="field-label">Full name</label>
                <input id="ben-name" className="field-input" value={benName} onChange={(e) => setBenName(e.target.value)} />
              </div>
              <div className="field-group">
                <label htmlFor="ben-acc" className="field-label">Account number (9–18 digits)</label>
                <input id="ben-acc" className="field-input" value={benAccount} onChange={(e) => setBenAccount(e.target.value)} />
              </div>
              <div className="field-group">
                <label htmlFor="ben-ifsc" className="field-label">IFSC (e.g. HDFC0000240)</label>
                <input id="ben-ifsc" className="field-input" value={benIfsc} onChange={(e) => setBenIfsc(e.target.value)} />
              </div>
              <div className="field-group">
                <label htmlFor="ben-bank" className="field-label">Bank name</label>
                <input id="ben-bank" className="field-input" value={benBank} onChange={(e) => setBenBank(e.target.value)} />
              </div>
              <button type="button" className="btn btn-outline" onClick={handleAddBeneficiary}>
                Save beneficiary
              </button>
            </div>
          ) : null}

          <div className="field-group">
            <label htmlFor="trf-amount" className="field-label">
              Amount (INR · daily limit ₹1,00,000)
            </label>
            <input
              id="trf-amount"
              type="number"
              className="field-input"
              min={1}
              max={DAILY_LIMIT}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="trf-note" className="field-label">Note (optional)</label>
            <input
              id="trf-note"
              type="text"
              className="field-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="nw-box">
            <div className="nw-row">
              <span className="nw-row-label">Available balance</span>
              <span className="nw-row-val">{formatINR(user.accounts.availableBalance)}</span>
            </div>
            <div className="nw-row">
              <span className="nw-row-label">Balance after transfer</span>
              <span className="nw-row-val" style={{ color: balanceAfter < 0 ? 'var(--danger-text)' : undefined }}>
                {formatINR(balanceAfter)}
              </span>
            </div>
          </div>
        </>
      ) : null}

      {step === 'otp' ? (
        <div className="nw-box">
          <p className="menu-profile-meta" style={{ margin: 0 }}>
            Demo verification: enter fixed OTP <strong>123456</strong> to authorize {formatINR(numAmount)}.
          </p>
          <div className="field-group">
            <label htmlFor="trf-otp" className="field-label">Demo OTP</label>
            <input
              id="trf-otp"
              type="text"
              inputMode="numeric"
              className="field-input"
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />
          </div>
        </div>
      ) : null}

      {step === 'receipt' && receipt ? (
        <div className="nw-box" data-testid="transfer-receipt">
          <span className="status-pill pill-success">Transfer completed (Demo)</span>
          <div className="nw-row">
            <span className="nw-row-label">Reference</span>
            <span className="nw-row-val">{receipt.reference}</span>
          </div>
          <div className="nw-row">
            <span className="nw-row-label">To</span>
            <span className="nw-row-val">{receipt.beneficiaryName}</span>
          </div>
          <div className="nw-row">
            <span className="nw-row-label">Amount</span>
            <span className="nw-row-val">{formatINR(receipt.amount)}</span>
          </div>
          <div className="nw-row">
            <span className="nw-row-label">Updated balance</span>
            <span className="nw-row-val">{formatINR(receipt.balanceAfter)}</span>
          </div>
        </div>
      ) : null}
    </DialogSheet>
  );
}
