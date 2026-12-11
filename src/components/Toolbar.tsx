import { useEffect, useRef } from 'react';
import { INTEREST_TYPES } from '../domain/products';
import type { InterestType } from '../domain/types';
import type { LangCode, SortOption, TabFilter } from '../domain/urlState';
import { t } from '../i18n/translations';
import { CloseIcon, SearchIcon } from './Icons';

interface ToolbarProps {
  tab: TabFilter;
  q: string;
  interest: InterestType | 'all';
  eligibleOnly: boolean;
  sort: SortOption;
  counts: Record<TabFilter, number>;
  interestCounts: { fixed: number; floating: number };
  lang: LangCode;
  onChangeTab: (tab: TabFilter) => void;
  onChangeQuery: (q: string) => void;
  onChangeInterest: (interest: InterestType | 'all') => void;
  onToggleEligible: () => void;
  onChangeSort: (sort: SortOption) => void;
  onClearAll: () => void;
}

export function Toolbar({
  tab,
  q,
  interest,
  eligibleOnly,
  sort,
  counts,
  interestCounts,
  lang,
  onChangeTab,
  onChangeQuery,
  onChangeInterest,
  onToggleEligible,
  onChangeSort,
  onClearAll,
}: ToolbarProps) {
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const active = tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    active?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [tab]);

  const tabs: Array<{ id: TabFilter; label: string }> = [
    { id: 'all', label: t(lang, 'all') },
    { id: 'savings', label: t(lang, 'savings') },
    { id: 'credit_cards', label: t(lang, 'creditCards') },
    { id: 'loans', label: t(lang, 'loans') },
    { id: 'wealth', label: t(lang, 'wealth') },
  ];

  const hasFilters = q.trim().length > 0 || interest !== 'all' || eligibleOnly;

  return (
    <div className="toolbar">
      <div className="toolbar-row">
        <div ref={tabsRef} className="tabs-scroller" role="tablist" aria-label="Product categories">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className="tab-btn"
              onClick={() => onChangeTab(item.id)}
            >
              <span>{item.label}</span>
              <span>({counts[item.id]})</span>
            </button>
          ))}
        </div>

        <div className="toolbar-controls">
          <div className="search-wrap">
            <SearchIcon className="search-icon" size={16} />
            <input
              type="search"
              className="search-input"
              value={q}
              onChange={(e) => onChangeQuery(e.target.value)}
              placeholder={t(lang, 'searchPlaceholder')}
              aria-label={t(lang, 'searchPlaceholder')}
            />
          </div>

          <select
            className="sort-select"
            value={sort}
            onChange={(e) => onChangeSort(e.target.value as SortOption)}
            aria-label="Sort products"
          >
            <option value="recommended">Recommended</option>
            <option value="name">Name A–Z</option>
            <option value="rate_asc">Lowest rate</option>
            <option value="limit_desc">Highest limit</option>
          </select>
        </div>
      </div>

      {tab === 'loans' ? (
        <div className="loan-filters-bar">
          {(['fixed', 'floating'] as InterestType[]).map((type) => (
            <button
              key={type}
              type="button"
              className="interest-card-btn"
              aria-pressed={interest === type}
              onClick={() => onChangeInterest(interest === type ? 'all' : type)}
            >
              <div className="interest-card-title">
                <span>{INTEREST_TYPES[type].label}</span>
                <span className="status-pill pill-neutral">{interestCounts[type]}</span>
              </div>
              <span className="interest-card-desc">{INTEREST_TYPES[type].description}</span>
            </button>
          ))}

          <button
            type="button"
            className="eligible-toggle"
            aria-pressed={eligibleOnly}
            onClick={onToggleEligible}
          >
            {t(lang, 'eligibleOnly')}
          </button>
        </div>
      ) : null}

      {hasFilters ? (
        <div className="chips-row">
          {q.trim() ? (
            <button type="button" className="filter-chip" onClick={() => onChangeQuery('')}>
              <span>Search: “{q.trim()}”</span>
              <CloseIcon size={12} />
            </button>
          ) : null}
          {interest !== 'all' ? (
            <button type="button" className="filter-chip" onClick={() => onChangeInterest('all')}>
              <span>{INTEREST_TYPES[interest].label}</span>
              <CloseIcon size={12} />
            </button>
          ) : null}
          {eligibleOnly ? (
            <button type="button" className="filter-chip" onClick={onToggleEligible}>
              <span>{t(lang, 'eligibleOnly')}</span>
              <CloseIcon size={12} />
            </button>
          ) : null}
          <button type="button" className="filter-chip" onClick={onClearAll}>
            {t(lang, 'clearAll')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
