import type { UserSummary } from '../domain/summary';
import type { DemoUser } from '../domain/types';
import type { LangCode } from '../domain/urlState';
import { t } from '../i18n/translations';
import { formatINR } from '../utils/format';

interface NetWorthCardProps {
  user: DemoUser;
  summary: UserSummary;
  hideAmounts: boolean;
  lang: LangCode;
  onOpenSimulator: () => void;
}

export function NetWorthCard({
  user,
  summary,
  hideAmounts,
  lang,
  onOpenSimulator,
}: NetWorthCardProps) {
  const mask = (val: string) => (hideAmounts ? '••••' : val);
  const totalAssets = summary.bankBalance;
  const totalLiabilities = summary.loanOutstanding + (summary.credit?.used ?? 0);
  const totalVolume = totalAssets + totalLiabilities;
  const assetsPct = totalVolume > 0 ? Math.round((totalAssets / totalVolume) * 100) : 100;
  const debtPct = 100 - assetsPct;
  const isPositive = summary.netWorth >= 0;

  return (
    <section className="networth-card" aria-label={t(lang, 'netWorth')}>
      <div className="networth-left">
        <div className="networth-header">
          <h2 className="networth-title">{t(lang, 'netWorth')}</h2>
          <span className={`status-pill ${isPositive ? 'pill-success' : 'pill-danger'}`}>
            {isPositive ? t(lang, 'netPositive') : t(lang, 'leveragedProfile')}
          </span>
        </div>

        <div className="networth-figure tabular-nums" data-testid="networth-figure">
          {mask(formatINR(summary.netWorth))}
        </div>

        <div className="ratio-bar" aria-label={`Assets ${assetsPct}% vs Liabilities ${debtPct}%`}>
          <div className="ratio-assets" style={{ width: `${assetsPct}%` }} />
          <div className="ratio-debt" style={{ width: `${debtPct}%` }} />
        </div>

        <div>
          <button type="button" className="btn btn-outline" onClick={onOpenSimulator}>
            {t(lang, 'simulateScore')}
          </button>
        </div>
      </div>

      <div className="networth-right">
        <div className="nw-box">
          <h3 className="nw-box-heading">{t(lang, 'totalAssets')}</h3>
          <div className="nw-row">
            <span className="nw-row-label">Savings</span>
            <span className="nw-row-val">{mask(formatINR(user.accounts.availableBalance))}</span>
          </div>
          <div className="nw-row">
            <span className="nw-row-label">Fixed deposits</span>
            <span className="nw-row-val">{mask(formatINR(user.accounts.fixedDeposits ?? 0))}</span>
          </div>
          <div className="nw-row">
            <span className="nw-row-label">Investments</span>
            <span className="nw-row-val">{mask(formatINR(user.accounts.investments ?? 0))}</span>
          </div>
        </div>

        <div className="nw-box">
          <h3 className="nw-box-heading">{t(lang, 'totalLiabilities')}</h3>
          <div className="nw-row">
            <span className="nw-row-label">Loans</span>
            <span className="nw-row-val">{mask(formatINR(summary.loanOutstanding))}</span>
          </div>
          <div className="nw-row">
            <span className="nw-row-label">Card balance</span>
            <span className="nw-row-val">{mask(formatINR(summary.credit?.used ?? 0))}</span>
          </div>
          <div className="nw-row">
            <span className="nw-row-label">Total debt</span>
            <span className="nw-row-val">{mask(formatINR(totalLiabilities))}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
