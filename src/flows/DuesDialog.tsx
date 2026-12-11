import { DialogSheet } from '../components/DialogSheet';
import type { DueItem } from '../domain/dues';
import { formatINR } from '../utils/format';

interface DuesDialogProps {
  dues: DueItem[];
  offline: boolean;
  onClose: () => void;
  onPayDue: (due: DueItem) => void;
}

export default function DuesDialog({ dues, offline, onClose, onPayDue }: DuesDialogProps) {
  return (
    <DialogSheet
      open
      onClose={onClose}
      title={`Upcoming Dues (${dues.length})`}
      footer={
        <button type="button" className="btn btn-outline" onClick={onClose}>
          Close
        </button>
      }
    >
      {dues.length === 0 ? (
        <p className="menu-profile-meta">No upcoming EMIs or card bills.</p>
      ) : (
        dues.map((due) => (
          <div key={due.id} className="due-row">
            <div className="due-info">
              <div className="due-title">{due.title}</div>
              <div className="due-sub">
                {due.dueDateLabel} · {due.relativeLabel}
              </div>
            </div>
            <div className="due-amount">{formatINR(due.amount)}</div>
            <button
              type="button"
              className="due-pay-btn"
              disabled={offline}
              onClick={() => onPayDue(due)}
            >
              Pay
            </button>
          </div>
        ))
      )}
    </DialogSheet>
  );
}
