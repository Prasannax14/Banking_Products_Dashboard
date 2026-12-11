import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { DialogSheet } from '../components/DialogSheet';
import type { DemoUser, LedgerTransaction } from '../domain/types';
import { formatINR } from '../utils/format';

interface TransactionsDialogProps {
  user: DemoUser;
  initialView?: 'transactions' | 'statement';
  onClose: () => void;
}

export default function TransactionsDialog({
  user,
  initialView = 'transactions',
  onClose,
}: TransactionsDialogProps) {
  const [view, setView] = useState<'transactions' | 'insights' | 'statement'>(
    initialView === 'statement' ? 'statement' : 'transactions'
  );
  const [txs, setTxs] = useState<LedgerTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [page, setPage] = useState(0);

  useEffect(() => {
    api
      .getTransactions()
      .then((res) => setTxs(res.transactions))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return txs.filter((tx) => {
      if (cat !== 'all' && tx.category !== cat) return false;
      if (ql && !`${tx.description} ${tx.category} ${tx.reference ?? ''}`.toLowerCase().includes(ql)) {
        return false;
      }
      return true;
    });
  }, [txs, q, cat]);

  const pageSize = 10;
  const pageRows = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of txs) {
      if (tx.type === 'debit') {
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [txs]);

  const totalSpend = categoryTotals.reduce((s, [, v]) => s + v, 0);
  const totalCredits = txs.filter((t) => t.type === 'credit').reduce((s, t) => s + t.amount, 0);

  const handleDownloadCsv = () => {
    const header = 'Date,Description,Category,Type,Amount,Balance After,Reference\n';
    const rows = filtered
      .map(
        (t) =>
          `${t.date},"${t.description.replace(/"/g, '""')}",${t.category},${t.type},${t.amount},${t.balanceAfter},${t.reference ?? ''}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prasanna-${user.id}-statement.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DialogSheet
      open
      onClose={onClose}
      title={view === 'statement' ? 'Account Statement' : 'Transactions & Insights'}
      maxWidth={780}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={handleDownloadCsv}>
            Download CSV
          </button>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            Print statement
          </button>
          <button type="button" className="btn btn-accent" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="tabs-scroller" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'transactions'}
          className="tab-btn"
          onClick={() => setView('transactions')}
        >
          Ledger ({txs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'insights'}
          className="tab-btn"
          onClick={() => setView('insights')}
        >
          Spending Insights
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'statement'}
          className="tab-btn"
          onClick={() => setView('statement')}
        >
          Statement
        </button>
      </div>

      {loading ? (
        <p className="menu-profile-meta">Loading transactions…</p>
      ) : view === 'insights' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="nw-box">
            <h3 className="nw-box-heading">90-Day Summary</h3>
            <div className="nw-row">
              <span className="nw-row-label">Total inflows</span>
              <span className="nw-row-val">{formatINR(totalCredits)}</span>
            </div>
            <div className="nw-row">
              <span className="nw-row-label">Total outflows</span>
              <span className="nw-row-val">{formatINR(totalSpend)}</span>
            </div>
          </div>

          <div className="nw-box">
            <h3 className="nw-box-heading">Spend by Category</h3>
            {categoryTotals.map(([c, amt]) => {
              const pct = totalSpend > 0 ? Math.round((amt / totalSpend) * 100) : 0;
              return (
                <div key={c} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div className="nw-row">
                    <span className="nw-row-label">{c}</span>
                    <span className="nw-row-val">
                      {formatINR(amt)} ({pct}%)
                    </span>
                  </div>
                  <div className="ratio-bar">
                    <div className="ratio-assets" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {view === 'statement' ? (
            <div className="nw-box">
              <div className="nw-row">
                <span className="nw-row-label">Account holder</span>
                <span className="nw-row-val">{user.name} ({user.maskedPan})</span>
              </div>
              <div className="nw-row">
                <span className="nw-row-label">Closing balance</span>
                <span className="nw-row-val">{formatINR(user.accounts.availableBalance)}</span>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="search"
                className="field-input"
                style={{ flex: '1 1 200px' }}
                placeholder="Search description or reference…"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
              />
              <select
                className="field-select"
                value={cat}
                onChange={(e) => {
                  setCat(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All categories</option>
                <option value="Salary">Salary</option>
                <option value="EMI">EMI</option>
                <option value="Card">Card</option>
                <option value="Transfer">Transfer</option>
                <option value="Utilities">Utilities</option>
                <option value="Groceries">Groceries</option>
                <option value="Dining">Dining</option>
              </select>
            </div>
          )}

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {(view === 'statement' ? filtered : pageRows).map((tx) => (
                  <tr key={tx.id}>
                    <td>{tx.date}</td>
                    <td>{tx.description}</td>
                    <td>{tx.category}</td>
                    <td className="tabular-nums">
                      {tx.type === 'credit' ? '+' : '−'}
                      {formatINR(tx.amount)}
                    </td>
                    <td className="tabular-nums">{formatINR(tx.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {view === 'transactions' ? (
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
          ) : null}
        </>
      )}
    </DialogSheet>
  );
}
