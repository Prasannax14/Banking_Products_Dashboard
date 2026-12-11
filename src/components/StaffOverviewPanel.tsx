import { useEffect, useState } from 'react';
import { api, type StaffCustomerOverview } from '../api/client';
import { formatINR } from '../utils/format';

interface StaffOverviewPanelProps {
  onSwitchCustomer: (userId: string) => void;
}

export default function StaffOverviewPanel({ onSwitchCustomer }: StaffOverviewPanelProps) {
  const [customers, setCustomers] = useState<StaffCustomerOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getStaffOverview()
      .then((res) => {
        if (active) setCustomers(res.customers);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load staff view');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div className="state-panel">Loading staff overview…</div>;
  }
  if (error) {
    return (
      <div className="state-panel" role="alert">
        <p>{error}</p>
      </div>
    );
  }

  return (
    <section className="rail-panel" aria-label="Staff read-only overview">
      <div className="networth-header">
        <h1 className="section-title">Staff (demo) — Read-Only Customer Overview</h1>
        <span className="status-pill pill-neutral">Read-only</span>
      </div>
      <p className="menu-profile-meta" style={{ margin: 0 }}>
        Staff mode can inspect all 7 fictional customer profiles but cannot initiate transfers, applications, or card changes.
      </p>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="sticky-col">Customer</th>
              <th>City</th>
              <th>Employment</th>
              <th>KYC</th>
              <th>Score</th>
              <th>Available</th>
              <th>Net Worth</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="sticky-col">
                  <strong>{c.name}</strong>
                </td>
                <td>{c.city}</td>
                <td>{c.employment}</td>
                <td>{c.kyc}</td>
                <td>{c.creditScore ?? '—'}</td>
                <td className="tabular-nums">{formatINR(c.summary.availableBalance)}</td>
                <td className="tabular-nums">{formatINR(c.summary.netWorth)}</td>
                <td>
                  <button
                    type="button"
                    className="due-pay-btn"
                    onClick={() => onSwitchCustomer(c.id)}
                  >
                    Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
