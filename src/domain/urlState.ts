import type { InterestType, ProductCategory } from './types.js';

export type TabFilter = 'all' | ProductCategory;
export type SortOption = 'recommended' | 'name' | 'rate_asc' | 'limit_desc';
export type LangCode = 'en' | 'ta' | 'hi';

export interface DashboardUrlState {
  user?: string;
  tab: TabFilter;
  q: string;
  interest: InterestType | 'all';
  eligible: boolean;
  sort: SortOption;
  compare: string[];
  info?: string;
  lang?: LangCode;
  today?: string;
}

const VALID_TABS = new Set<TabFilter>(['all', 'savings', 'credit_cards', 'loans', 'wealth']);
const VALID_INTEREST = new Set<InterestType | 'all'>(['all', 'fixed', 'floating']);
const VALID_SORTS = new Set<SortOption>(['recommended', 'name', 'rate_asc', 'limit_desc']);
const VALID_LANGS = new Set<LangCode>(['en', 'ta', 'hi']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseUrlState(search: string): DashboardUrlState {
  const params = new URLSearchParams(search);

  const rawTab = params.get('tab') as TabFilter | null;
  const tab: TabFilter = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'all';

  const q = (params.get('q') ?? '').slice(0, 80);

  const rawInterest = params.get('interest') as InterestType | 'all' | null;
  const interest: InterestType | 'all' =
    rawInterest && VALID_INTEREST.has(rawInterest) ? rawInterest : 'all';

  const eligible = params.get('eligible') === '1' || params.get('eligible') === 'true';

  const rawSort = params.get('sort') as SortOption | null;
  const sort: SortOption = rawSort && VALID_SORTS.has(rawSort) ? rawSort : 'recommended';

  const rawCompare = params.get('compare');
  const compare = rawCompare
    ? rawCompare
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^[a-z]{2,3}-\d{3}$/.test(s))
        .slice(0, 3)
    : [];

  const rawUser = params.get('user');
  const user = rawUser && /^(u-\d{3}|staff)$/.test(rawUser) ? rawUser : undefined;

  const rawInfo = params.get('info');
  const info = rawInfo && /^[a-z0-9_-]{2,40}$/i.test(rawInfo) ? rawInfo : undefined;

  const rawLang = params.get('lang') as LangCode | null;
  const lang = rawLang && VALID_LANGS.has(rawLang) ? rawLang : undefined;

  const rawToday = params.get('today');
  const today = rawToday && ISO_DATE_RE.test(rawToday) ? rawToday : undefined;

  return {
    user,
    tab,
    q,
    interest,
    eligible,
    sort,
    compare,
    info,
    lang,
    today,
  };
}

export function serializeUrlState(state: DashboardUrlState): string {
  const params = new URLSearchParams();
  if (state.user) params.set('user', state.user);
  if (state.tab !== 'all') params.set('tab', state.tab);
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.interest !== 'all') params.set('interest', state.interest);
  if (state.eligible) params.set('eligible', '1');
  if (state.sort !== 'recommended') params.set('sort', state.sort);
  if (state.compare.length > 0) params.set('compare', state.compare.slice(0, 3).join(','));
  if (state.info) params.set('info', state.info);
  if (state.lang && state.lang !== 'en') params.set('lang', state.lang);
  if (state.today) params.set('today', state.today);

  const str = params.toString();
  return str ? `?${str}` : '';
}
