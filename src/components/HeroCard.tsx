import type { UserSummary } from '../domain/summary';
import type { DemoUser } from '../domain/types';
import type { LangCode } from '../domain/urlState';
import { t } from '../i18n/translations';
import { formatINR } from '../utils/format';
import { EyeIcon, EyeOffIcon } from './Icons';

interface HeroCardProps {
  user: DemoUser;
  summary: UserSummary;
  hideAmounts: boolean;
  lang: LangCode;
  offline: boolean;
  onToggleHide: () => void;
  onOpenTransfer: () => void;
  onOpenApply: () => void;
}

function getGreeting(lang: LangCode): string {
  const hour = new Date().getHours();
  if (hour < 12) return t(lang, 'greetingMorning');
  if (hour < 17) return t(lang, 'greetingAfternoon');
  return t(lang, 'greetingEvening');
}

export function HeroCard({
  user,
  summary,
  hideAmounts,
  lang,
  offline,
  onToggleHide,
  onOpenTransfer,
  onOpenApply,
}: HeroCardProps) {
  const mask = (val: string) => (hideAmounts ? '••••' : val);

  const creditPct =
    summary.credit && summary.credit.limit > 0
      ? Math.min(100, Math.round((summary.credit.used / summary.credit.limit) * 100))
      : 0;

  return (
    <section className="hero-card" aria-label="Account summary">
      <div className="hero-top">
        <div className="hero-copy">
          <h1 className="hero-title">
            {getGreeting(lang)}, {user.name}
          </h1>
          <p className="hero-subtitle">{t(lang, 'heroSubtitle')}</p>
        </div>

        <div className="hero-cta-group">
          <button
            type="button"
            className="btn btn-accent"
            onClick={onOpenTransfer}
            disabled={offline}
          >
            {t(lang, 'transfer')}
          </button>
          <button
            type="button"
            className="btn btn-outline-light"
            onClick={onOpenApply}
            disabled={offline}
          >
            {t(lang, 'applyForLoan')}
          </button>
          <button
            type="button"
            className="btn btn-icon-light"
            onClick={onToggleHide}
            aria-label={hideAmounts ? t(lang, 'showAmounts') : t(lang, 'hideAmounts')}
            aria-pressed={hideAmounts}
          >
            {hideAmounts ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </div>

      <div className="hero-stats">
        <div className="stat-tile">
          <span className="stat-label">{t(lang, 'availableBalance')}</span>
          <span className="stat-value" data-testid="stat-available-balance">
            {mask(formatINR(summary.availableBalance))}
          </span>
          <span className="stat-meta">Everyday Savings</span>
        </div>

        <div className="stat-tile">
          <span className="stat-label">{t(lang, 'bankBalance')}</span>
          <span className="stat-value" data-testid="stat-bank-balance">
            {mask(formatINR(summary.bankBalance))}
          </span>
          <span className="stat-meta">Savings + FD + Wealth</span>
        </div>

        <div className="stat-tile">
          <span className="stat-label">{t(lang, 'activeLoans')}</span>
          <span className="stat-value" data-testid="stat-active-loans">
            {summary.activeLoanCount > 0 ? mask(formatINR(summary.loanOutstanding)) : '—'}
          </span>
          <span className="stat-meta">
            {summary.activeLoanCount > 0
              ? `${summary.activeLoanCount} active`
              : 'No active loans'}
            {summary.pendingLoanCount > 0
              ? ` · ${summary.pendingLoanCount} application pending`
              : ''}
          </span>
        </div>

        <div className="stat-tile">
          <span className="stat-label">{t(lang, 'creditAvailable')}</span>
          <span className="stat-value" data-testid="stat-credit-available">
            {summary.credit ? mask(formatINR(summary.credit.available)) : '—'}
          </span>
          {summary.credit ? (
            <>
              <div className="util-bar" aria-hidden="true">
                <div className="util-bar-fill" style={{ width: `${creditPct}%` }} />
              </div>
              <span className="stat-meta">
                {creditPct}% used of {mask(formatINR(summary.credit.limit))}
              </span>
            </>
          ) : (
            <span className="stat-meta">{t(lang, 'noActiveCard')}</span>
          )}
        </div>
      </div>
    </section>
  );
}
