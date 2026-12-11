import { useMemo, useState } from 'react';
import { buildAmortizationSchedule } from '../domain/amortization';
import type { LoanEligibilityResult } from '../domain/eligibility';
import { calculateEmi } from '../domain/emi';
import { INTEREST_TYPES } from '../domain/products';
import type { DemoUser, HoldingStatus, Product } from '../domain/types';
import { formatINR } from '../utils/format';
import { DialogSheet } from '../components/DialogSheet';
import { CheckCircleIcon, XCircleIcon } from '../components/Icons';

interface ProductDetailsDialogProps {
  product: Product;
  user: DemoUser;
  status: HoldingStatus;
  eligibility?: LoanEligibilityResult;
  offline: boolean;
  onClose: () => void;
  onApplyLoan: (product: Product) => void;
}

export default function ProductDetailsDialog({
  product,
  user,
  status,
  eligibility,
  offline,
  onClose,
  onApplyLoan,
}: ProductDetailsDialogProps) {
  const isLoan = product.category === 'loans';
  const rules = product.eligibility;
  const maxAllowed =
    eligibility?.result === 'eligible' && eligibility.maxAmount > 0
      ? eligibility.maxAmount
      : product.maxLoanAmount ?? 1000000;
  const minAllowed = rules?.minLoanAmount ?? 50000;

  const [tab, setTab] = useState<'overview' | 'schedule'>('overview');
  const [amount, setAmount] = useState<number>(() =>
    Math.min(maxAllowed, Math.max(minAllowed, Math.round(maxAllowed / 2)))
  );
  const [tenure, setTenure] = useState<number>(() => rules?.tenureMonths ?? 60);
  const [rateBump, setRateBump] = useState<number>(0);
  const [extraMonthly, setExtraMonthly] = useState<number>(0);
  const [lumpSum, setLumpSum] = useState<number>(0);
  const [page, setPage] = useState<number>(0);

  const baseRate = eligibility?.indicativeRate ?? product.sortRate ?? 7.5;
  const effectiveRate =
    product.interestType === 'floating' ? Number((baseRate + rateBump).toFixed(2)) : baseRate;

  const emiResult = useMemo(
    () => calculateEmi(amount, effectiveRate, tenure),
    [amount, effectiveRate, tenure]
  );

  const amort = useMemo(
    () => buildAmortizationSchedule(amount, effectiveRate, tenure, extraMonthly, lumpSum, 12),
    [amount, effectiveRate, tenure, extraMonthly, lumpSum]
  );

  const pageSize = 12;
  const pageRows = amort.schedule.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.max(1, Math.ceil(amort.schedule.length / pageSize));

  const handleDownloadCsv = () => {
    const header = 'Month,Opening Balance,EMI Paid,Principal Paid,Interest Paid,Extra Paid,Closing Balance\n';
    const body = amort.schedule
      .map(
        (r) =>
          `${r.month},${r.openingBalance},${r.emiPaid},${r.principalPaid},${r.interestPaid},${r.extraPaid},${r.closingBalance}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${product.id}-schedule.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DialogSheet
      open
      onClose={onClose}
      title={product.name}
      maxWidth={760}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
          {isLoan && status === 'Available' ? (
            <button
              type="button"
              className="btn btn-accent"
              disabled={eligibility?.result !== 'eligible' || offline}
              onClick={() => onApplyLoan(product)}
            >
              Apply for this loan
            </button>
          ) : null}
        </>
      }
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span className="status-pill pill-neutral">Status: {status}</span>
        {isLoan && product.interestType ? (
          <span className="status-pill pill-neutral">
            {INTEREST_TYPES[product.interestType].label}
          </span>
        ) : null}
      </div>

      {isLoan ? (
        <div className="tabs-scroller" role="tablist" aria-label="Loan details sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'overview'}
            className="tab-btn"
            onClick={() => setTab('overview')}
          >
            Overview & EMI Calculator
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'schedule'}
            className="tab-btn"
            onClick={() => setTab('schedule')}
          >
            Schedule & Prepayment
          </button>
        </div>
      ) : null}

      {tab === 'overview' ? (
        <>
          <div className="nw-box">
            <h3 className="nw-box-heading">Product Specifications</h3>
            {product.details.map((d) => (
              <div key={d.label} className="nw-row">
                <span className="nw-row-label">{d.label}</span>
                <span className="nw-row-val">{d.value}</span>
              </div>
            ))}
          </div>

          {isLoan && eligibility ? (
            <div className="nw-box">
              <h3 className="nw-box-heading">Eligibility Checklist ({user.name})</h3>
              {eligibility.checks.map((chk) => (
                <div key={chk.id} style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingBlock: 4, borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      {chk.pass ? <CheckCircleIcon size={15} /> : <XCircleIcon size={15} />}
                      {chk.label}
                    </span>
                    <span className={`status-pill ${chk.pass ? 'pill-success' : 'pill-danger'}`}>
                      {chk.pass ? 'Pass' : 'Failed'}
                    </span>
                  </div>
                  <span className="menu-profile-meta">{chk.detail}</span>
                  {!chk.pass && chk.fix ? (
                    <span className="menu-profile-meta" style={{ color: 'var(--danger-text)' }}>
                      How to qualify: {chk.fix}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {isLoan ? (
            <div className="nw-box">
              <h3 className="nw-box-heading">Interactive EMI Calculator</h3>
              <div className="range-wrap">
                <div className="range-header">
                  <label htmlFor="calc-amount" className="field-label">Loan amount</label>
                  <span className="range-value-pill">{formatINR(amount)}</span>
                </div>
                <input
                  id="calc-amount"
                  type="range"
                  className="range-input"
                  min={minAllowed}
                  max={Math.max(minAllowed, maxAllowed)}
                  step={10000}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                />
              </div>

              <div className="range-wrap">
                <div className="range-header">
                  <label htmlFor="calc-tenure" className="field-label">Tenure (months)</label>
                  <span className="range-value-pill">{tenure} months</span>
                </div>
                <input
                  id="calc-tenure"
                  type="range"
                  className="range-input"
                  min={12}
                  max={rules?.tenureMonths ?? 240}
                  step={6}
                  value={tenure}
                  onChange={(e) => setTenure(Number(e.target.value))}
                />
              </div>

              {product.interestType === 'floating' ? (
                <div className="range-wrap">
                  <div className="range-header">
                    <label htmlFor="calc-rate-bump" className="field-label">Benchmark rate rise</label>
                    <span className="range-value-pill">+{rateBump.toFixed(2)}% ({effectiveRate.toFixed(2)}% p.a.)</span>
                  </div>
                  <input
                    id="calc-rate-bump"
                    type="range"
                    className="range-input"
                    min={0}
                    max={3}
                    step={0.25}
                    value={rateBump}
                    onChange={(e) => setRateBump(Number(e.target.value))}
                  />
                </div>
              ) : (
                <div className="nw-row">
                  <span className="nw-row-label">Interest rate</span>
                  <span className="nw-row-val">Rate locked at {effectiveRate.toFixed(2)}% p.a.</span>
                </div>
              )}

              <div className="total-payable-box" style={{ marginTop: 8 }}>
                <div>
                  <div className="menu-profile-meta">Monthly EMI</div>
                  <strong className="tabular-nums" data-testid="calc-emi-value" style={{ fontSize: 22 }}>
                    {formatINR(emiResult.emi)}
                  </strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="menu-profile-meta">Total interest</div>
                  <strong className="tabular-nums">{formatINR(emiResult.totalInterest)}</strong>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className="nw-box">
            <h3 className="nw-box-heading">Prepayment Simulator</h3>
            <div className="range-wrap">
              <div className="range-header">
                <label htmlFor="extra-monthly" className="field-label">Extra monthly payment</label>
                <span className="range-value-pill">{formatINR(extraMonthly)}/mo</span>
              </div>
              <input
                id="extra-monthly"
                type="range"
                className="range-input"
                min={0}
                max={25000}
                step={1000}
                value={extraMonthly}
                onChange={(e) => {
                  setExtraMonthly(Number(e.target.value));
                  setPage(0);
                }}
              />
            </div>

            <div className="range-wrap">
              <div className="range-header">
                <label htmlFor="lump-sum" className="field-label">One-time lump sum (Month 12)</label>
                <span className="range-value-pill">{formatINR(lumpSum)}</span>
              </div>
              <input
                id="lump-sum"
                type="range"
                className="range-input"
                min={0}
                max={500000}
                step={25000}
                value={lumpSum}
                onChange={(e) => {
                  setLumpSum(Number(e.target.value));
                  setPage(0);
                }}
              />
            </div>

            <div className="nw-row">
              <span className="nw-row-label">Interest saved</span>
              <span className="nw-row-val">{formatINR(amort.interestSaved)}</span>
            </div>
            <div className="nw-row">
              <span className="nw-row-label">Months saved</span>
              <span className="nw-row-val">{amort.monthsSaved} months</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong>Amortization Schedule ({amort.schedule.length} months)</strong>
            <button type="button" className="btn btn-outline" onClick={handleDownloadCsv}>
              Download CSV
            </button>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Opening</th>
                  <th>Principal</th>
                  <th>Interest</th>
                  <th>Closing</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row.month}>
                    <td>{row.month}</td>
                    <td className="tabular-nums">{formatINR(row.openingBalance)}</td>
                    <td className="tabular-nums">{formatINR(row.principalPaid)}</td>
                    <td className="tabular-nums">{formatINR(row.interestPaid)}</td>
                    <td className="tabular-nums">{formatINR(row.closingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-outline"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Previous
            </button>
            <span className="menu-profile-meta">
              Page {page + 1} of {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-outline"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              Next
            </button>
          </div>
        </>
      )}
    </DialogSheet>
  );
}
