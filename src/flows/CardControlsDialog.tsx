import { useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import { DialogSheet } from '../components/DialogSheet';
import type { DemoUser } from '../domain/types';
import { formatINR } from '../utils/format';

interface CardControlsDialogProps {
  user: DemoUser;
  offline: boolean;
  onClose: () => void;
}

export default function CardControlsDialog({ user, offline, onClose }: CardControlsDialogProps) {
  const [frozen, setFrozen] = useState(false);
  const [internationalEnabled, setInternationalEnabled] = useState(true);
  const [limit, setLimit] = useState(50000);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const maxLimit = user.accounts.creditLimit ?? 500000;

  useEffect(() => {
    api
      .getCardSettings()
      .then((res) => {
        setFrozen(res.settings.frozen);
        setInternationalEnabled(res.settings.internationalEnabled);
        setLimit(res.settings.perTransactionLimit);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await api.updateCardSettings({
        frozen,
        internationalEnabled,
        perTransactionLimit: limit,
      });
      setFrozen(res.settings.frozen);
      setInternationalEnabled(res.settings.internationalEnabled);
      setLimit(res.settings.perTransactionLimit);
      setSavedMsg('Card settings saved');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save card settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogSheet
      open
      onClose={onClose}
      title="Card Controls"
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-accent"
            disabled={loading || saving || offline}
            onClick={handleSave}
          >
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </>
      }
    >
      {error ? <div className="status-pill pill-danger">{error}</div> : null}
      {savedMsg ? <div className="status-pill pill-success">{savedMsg}</div> : null}

      {loading ? (
        <p className="menu-profile-meta">Loading card settings…</p>
      ) : (
        <div className="nw-box">
          <label className="compare-label" style={{ justifyContent: 'space-between', paddingInline: 0 }}>
            <span>Freeze card temporarily</span>
            <input
              type="checkbox"
              checked={frozen}
              onChange={(e) => setFrozen(e.target.checked)}
            />
          </label>

          <label className="compare-label" style={{ justifyContent: 'space-between', paddingInline: 0 }}>
            <span>Enable international transactions</span>
            <input
              type="checkbox"
              checked={internationalEnabled}
              onChange={(e) => setInternationalEnabled(e.target.checked)}
            />
          </label>

          <div className="range-wrap">
            <div className="range-header">
              <label htmlFor="card-tx-limit" className="field-label">Per-transaction limit</label>
              <span className="range-value-pill">{formatINR(limit)}</span>
            </div>
            <input
              id="card-tx-limit"
              type="range"
              className="range-input"
              min={5000}
              max={maxLimit}
              step={5000}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            />
          </div>
        </div>
      )}
    </DialogSheet>
  );
}
