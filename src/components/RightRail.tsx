import type { DueItem } from '../domain/dues';
import type { LangCode } from '../domain/urlState';
import { t } from '../i18n/translations';
import { formatINR } from '../utils/format';

interface RightRailProps {
  dues: DueItem[];
  hasCard: boolean;
  hideAmounts: boolean;
  offline: boolean;
  lang: LangCode;
  onOpenTransfer: () => void;
  onOpenApply: () => void;
  onOpenStatement: () => void;
  onOpenTransactions: () => void;
  onOpenApplications: () => void;
  onOpenCardControls: () => void;
  onPayDue: (due: DueItem) => void;
}

export function RightRail({
  dues,
  hasCard,
  hideAmounts,
  offline,
  lang,
  onOpenTransfer,
  onOpenApply,
  onOpenStatement,
  onOpenTransactions,
  onOpenApplications,
  onOpenCardControls,
  onPayDue,
}: RightRailProps) {
  const mask = (val: string) => (hideAmounts ? '••••' : val);
  const totalPayable = dues.reduce((sum, d) => sum + d.amount, 0);

  return (
    <aside className="dashboard-rail" aria-label="Quick actions and upcoming dues">
      <div className="rail-panel" data-testid="rail-quick-actions">
        <h2 className="rail-heading">{t(lang, 'quickActions')}</h2>
        <div className="quick-actions-grid">
          <button type="button" className="btn btn-accent" onClick={onOpenTransfer} disabled={offline}>
            {t(lang, 'transfer')}
          </button>
          <button type="button" className="btn btn-outline" onClick={onOpenApply} disabled={offline}>
            {t(lang, 'apply')}
          </button>
          <button type="button" className="btn btn-outline" onClick={onOpenStatement}>
            {t(lang, 'statement')}
          </button>
          <button type="button" className="btn btn-outline" onClick={onOpenTransactions}>
            {t(lang, 'transactions')}
          </button>
          <button type="button" className="btn btn-outline" onClick={onOpenApplications}>
            {t(lang, 'applications')}
          </button>
          {hasCard ? (
            <button type="button" className="btn btn-outline" onClick={onOpenCardControls}>
              {t(lang, 'cardControls')}
            </button>
          ) : null}
        </div>
      </div>

      <div className="rail-panel" data-testid="rail-upcoming-dues">
        <h2 className="rail-heading">{t(lang, 'upcomingDues')}</h2>

        <div className="total-payable-box">
          <span className="nw-row-label">{t(lang, 'totalPayable')}</span>
          <strong className="tabular-nums">{mask(formatINR(totalPayable))}</strong>
        </div>

        {dues.length === 0 ? (
          <p className="menu-profile-meta" style={{ margin: 0 }}>
            {t(lang, 'noDues')}
          </p>
        ) : (
          dues.map((due) => (
            <div key={due.id} className="due-row">
              <div className="due-info">
                <div className="due-title">{due.title}</div>
                <div className="due-sub">
                  {due.dueDateLabel} ·{' '}
                  <span className={due.severity === 'overdue' ? 'pill-danger' : ''}>
                    {due.relativeLabel}
                  </span>
                </div>
              </div>
              <div className="due-amount">{mask(formatINR(due.amount))}</div>
              <button
                type="button"
                className="due-pay-btn"
                onClick={() => onPayDue(due)}
                disabled={offline}
              >
                {t(lang, 'pay')}
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
