import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, type HealthPayload, type SummaryResponse } from './api/client';
import { HeroCard } from './components/HeroCard';
import { SparkleIcon } from './components/Icons';
import { Masthead, type ThemePref } from './components/Masthead';
import { NetWorthCard } from './components/NetWorthCard';
import { ProductCard } from './components/ProductCard';
import { RightRail } from './components/RightRail';
import { Toolbar } from './components/Toolbar';
import type { DueItem } from './domain/dues';
import type { HoldingStatus, Product, UserRole } from './domain/types';
import { parseUrlState, serializeUrlState, type DashboardUrlState, type LangCode } from './domain/urlState';
import { t } from './i18n/translations';

const StaffOverviewPanel = lazy(() => import('./components/StaffOverviewPanel'));
const ProductDetailsDialog = lazy(() => import('./flows/ProductDetailsDialog'));
const LoanApplicationDialog = lazy(() => import('./flows/LoanApplicationDialog'));
const TransferDialog = lazy(() => import('./flows/TransferDialog'));
const TransactionsDialog = lazy(() => import('./flows/TransactionsDialog'));
const ScoreSimulatorDialog = lazy(() => import('./flows/ScoreSimulatorDialog'));
const CardControlsDialog = lazy(() => import('./flows/CardControlsDialog'));
const CompareDialog = lazy(() => import('./flows/CompareDialog'));
const CommandPaletteDialog = lazy(() => import('./flows/CommandPaletteDialog'));
const DuesDialog = lazy(() => import('./flows/DuesDialog'));
const AssistantDialog = lazy(() => import('./flows/AssistantDialog'));

function applyTheme(pref: ThemePref) {
  try {
    localStorage.setItem('prasanna_theme', pref);
  } catch {
    // ignore storage errors
  }
  const isDark =
    pref === 'dark' ||
    (pref === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
}

export function App() {
  const initialUrl = useMemo(() => parseUrlState(window.location.search), []);
  const [urlState, setUrlState] = useState<DashboardUrlState>(initialUrl);
  const [lang, setLang] = useState<LangCode>(initialUrl.lang ?? 'en');
  const [theme, setTheme] = useState<ThemePref>(() => {
    try {
      const saved = localStorage.getItem('prasanna_theme');
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      // ignore
    }
    return 'system';
  });

  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [role, setRole] = useState<UserRole | null>(null);
  const [summaryData, setSummaryData] = useState<SummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  const [hideAmounts, setHideAmounts] = useState(false);
  const [offline, setOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
  const [toast, setToast] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [sessionExp, setSessionExp] = useState<number | null>(null);
  const [sessionExpiringSoon, setSessionExpiringSoon] = useState(false);

  const trayRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Sync URL state
  useEffect(() => {
    const nextSearch = serializeUrlState({ ...urlState, lang });
    const currSearch = window.location.search;
    if (nextSearch !== currSearch) {
      window.history.replaceState(null, '', `${window.location.pathname}${nextSearch}`);
    }
  }, [urlState, lang]);

  // Measure compare tray height for --tray-h so no card is ever covered
  useEffect(() => {
    const updateTrayHeight = () => {
      const h = trayRef.current ? trayRef.current.offsetHeight : 0;
      document.documentElement.style.setProperty('--tray-h', `${h}px`);
    };
    updateTrayHeight();
    window.addEventListener('resize', updateTrayHeight);
    return () => window.removeEventListener('resize', updateTrayHeight);
  }, [urlState.compare.length]);

  const loadDashboard = useCallback(async (requestedUserId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [h, prodRes, sess] = await Promise.all([
        api.getHealth().catch(() => null),
        api.getProducts(),
        api.getSession(),
      ]);
      if (h) setHealth(h);
      setProducts(prodRes.products);

      let activeSess = sess;
      if (!activeSess.authenticated || (requestedUserId && activeSess.userId !== requestedUserId)) {
        const targetId = requestedUserId ?? initialUrl.user ?? 'u-001';
        activeSess = await api.createSession(targetId);
      }

      setRole(activeSess.role);
      setSessionExp(activeSess.exp);
      setSignedOut(false);

      if (activeSess.role === 'customer') {
        const sum = await api.getSummary(urlState.today);
        setSummaryData(sum);
      } else {
        setSummaryData(null);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ status: err.status, message: err.message });
      } else {
        setError({ message: err instanceof Error ? err.message : 'Unable to load dashboard' });
      }
    } finally {
      setLoading(false);
    }
  }, [initialUrl.user, urlState.today]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Session timeout warning (2 minutes before 30-min expiry)
  useEffect(() => {
    if (!sessionExp || signedOut) {
      setSessionExpiringSoon(false);
      return;
    }
    const check = () => {
      const remaining = sessionExp - Date.now();
      setSessionExpiringSoon(remaining > 0 && remaining <= 2 * 60 * 1000);
    };
    check();
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, [sessionExp, signedOut]);

  // Global Ctrl/Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveModal('command');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSwitchUser = async (userId: string) => {
    await loadDashboard(userId);
    showToast(userId === 'staff' ? 'Switched to Staff (demo) view' : 'Customer switched');
  };

  const handleSignOut = async () => {
    await api.deleteSession();
    setSignedOut(true);
    setRole(null);
    setSummaryData(null);
  };

  const handleResetDemo = async () => {
    await api.resetDemoUser();
    await loadDashboard();
    showToast('Demo data reset to initial state');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Dashboard link copied');
    } catch {
      showToast('Copy link unavailable in this browser');
    }
  };

  const handleToggleCompare = (productId: string) => {
    setUrlState((prev) => {
      if (prev.compare.includes(productId)) {
        return { ...prev, compare: prev.compare.filter((id) => id !== productId) };
      }
      if (prev.compare.length >= 3) {
        showToast('You can compare up to 3 products at a time.');
        return prev;
      }
      return { ...prev, compare: [...prev.compare, productId] };
    });
  };

  const user = summaryData?.user ?? null;
  const eligibilityMap = summaryData?.eligibility ?? {};

  const counts = useMemo(() => {
    const c = { all: products.length, savings: 0, credit_cards: 0, loans: 0, wealth: 0 };
    for (const p of products) {
      c[p.category] += 1;
    }
    return c;
  }, [products]);

  const interestCounts = useMemo(() => {
    let fixed = 0;
    let floating = 0;
    for (const p of products) {
      if (p.category === 'loans') {
        if (p.interestType === 'fixed') fixed += 1;
        if (p.interestType === 'floating') floating += 1;
      }
    }
    return { fixed, floating };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const qLower = urlState.q.trim().toLowerCase();
    const list = products.filter((p) => {
      if (urlState.tab !== 'all' && p.category !== urlState.tab) return false;
      if (qLower) {
        const hay = `${p.name} ${p.category} ${p.details.map((d) => d.value).join(' ')}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      if (urlState.tab === 'loans') {
        if (urlState.interest !== 'all' && p.interestType !== urlState.interest) return false;
        if (urlState.eligible) {
          const elig = eligibilityMap[p.id];
          if (elig?.result !== 'eligible') return false;
        }
      }
      return true;
    });

    const sorted = [...list];
    if (urlState.sort === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (urlState.sort === 'rate_asc') {
      sorted.sort((a, b) => (a.sortRate ?? 9999) - (b.sortRate ?? 9999));
    } else if (urlState.sort === 'limit_desc') {
      sorted.sort((a, b) => (b.sortLimit ?? -1) - (a.sortLimit ?? -1));
    }
    return sorted;
  }, [products, urlState, eligibilityMap]);

  const loanGroups = useMemo(() => {
    if (urlState.tab !== 'loans' || !user) return null;
    const held: Product[] = [];
    const eligible: Product[] = [];
    const notEligible: Product[] = [];

    for (const p of filteredProducts) {
      const status = user.holdings[p.id];
      const elig = eligibilityMap[p.id];
      if (status === 'Active' || status === 'Pending' || elig?.result === 'already_holds') {
        held.push(p);
      } else if (elig?.result === 'eligible') {
        eligible.push(p);
      } else {
        notEligible.push(p);
      }
    }
    return { held, eligible, notEligible };
  }, [urlState.tab, filteredProducts, user, eligibilityMap]);

  const clearFilters = () => {
    setUrlState((prev) => ({
      ...prev,
      q: '',
      interest: 'all',
      eligible: false,
      sort: 'recommended',
    }));
  };

  const hasCard = Boolean(
    user && Object.entries(user.holdings).some(([pid, st]) => pid.startsWith('cc-') && st === 'Active')
  );

  return (
    <div className="app-shell">
      {health?.mode === 'memory' ? (
        <div className="top-banner" role="status">
          <div className="container top-banner-inner">
            <span>{t(lang, 'demoModeBanner')}</span>
          </div>
        </div>
      ) : null}

      {offline ? (
        <div className="top-banner top-banner-danger" role="alert">
          <div className="container top-banner-inner">
            <span>{t(lang, 'offlineBanner')}</span>
          </div>
        </div>
      ) : null}

      {sessionExpiringSoon ? (
        <div className="top-banner" role="alert">
          <div className="container top-banner-inner">
            <span>Your demo session will expire soon due to inactivity.</span>
            <button
              type="button"
              className="filter-chip"
              onClick={async () => {
                const s = await api.getSession();
                setSessionExp(s.exp);
                setSessionExpiringSoon(false);
              }}
            >
              Keep session active
            </button>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="top-banner" role="status" aria-live="polite">
          <div className="container top-banner-inner">
            <strong>{toast}</strong>
          </div>
        </div>
      ) : null}

      <Masthead
        user={user}
        role={role}
        duesCount={summaryData?.dues.length ?? 0}
        lang={lang}
        theme={theme}
        onOpenCommand={() => setActiveModal('command')}
        onOpenDues={() => setActiveModal('dues')}
        onSwitchUser={handleSwitchUser}
        onChangeLang={setLang}
        onChangeTheme={setTheme}
        onCopyLink={handleCopyLink}
        onResetDemo={handleResetDemo}
        onSignOut={handleSignOut}
      />

      <main className="app-main">
        <div className="container">
          {signedOut ? (
            <div className="state-panel">
              <h2>Signed out</h2>
              <p className="menu-profile-meta">Choose a demo profile to continue exploring Prasanna.</p>
              <button type="button" className="btn btn-accent" onClick={() => handleSwitchUser('u-001')}>
                Sign in as Gowtham (Demo)
              </button>
            </div>
          ) : loading ? (
            <div aria-busy="true" aria-label="Loading dashboard">
              <div className="hero-card">
                <div className="skeleton-box" style={{ height: 40, width: '45%' }} />
                <div className="hero-stats">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="stat-tile">
                      <div className="skeleton-box" style={{ height: 16, width: '60%' }} />
                      <div className="skeleton-box" style={{ height: 32, width: '80%' }} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="products-grid" style={{ marginTop: 24 }}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="product-card" style={{ minHeight: 260 }}>
                    <div className="skeleton-box" style={{ height: 40 }} />
                    <div className="skeleton-box" style={{ height: 24, width: '75%' }} />
                    <div className="skeleton-box" style={{ height: 36, width: '55%' }} />
                  </div>
                ))}
              </div>
            </div>
          ) : error ? (
            <div className="state-panel" role="alert">
              <h2>Could not load dashboard{error.status ? ` (HTTP ${error.status})` : ''}</h2>
              <p className="menu-profile-meta">{error.message}</p>
              <button type="button" className="btn btn-accent" onClick={() => loadDashboard()}>
                {t(lang, 'tryAgain')}
              </button>
            </div>
          ) : role === 'staff' ? (
            <Suspense fallback={<div className="state-panel">Loading staff view…</div>}>
              <StaffOverviewPanel onSwitchCustomer={(id) => handleSwitchUser(id)} />
            </Suspense>
          ) : user && summaryData ? (
            <>
              <HeroCard
                user={user}
                summary={summaryData.summary}
                hideAmounts={hideAmounts}
                lang={lang}
                offline={offline}
                onToggleHide={() => setHideAmounts((h) => !h)}
                onOpenTransfer={() => setActiveModal('transfer')}
                onOpenApply={() => setActiveModal('apply')}
              />

              <NetWorthCard
                user={user}
                summary={summaryData.summary}
                hideAmounts={hideAmounts}
                lang={lang}
                onOpenSimulator={() => setActiveModal('simulator')}
              />

              <div className="dashboard-grid">
                <div className="dashboard-main">
                  <Toolbar
                    tab={urlState.tab}
                    q={urlState.q}
                    interest={urlState.interest}
                    eligibleOnly={urlState.eligible}
                    sort={urlState.sort}
                    counts={counts}
                    interestCounts={interestCounts}
                    lang={lang}
                    onChangeTab={(tab) => setUrlState((p) => ({ ...p, tab }))}
                    onChangeQuery={(q) => setUrlState((p) => ({ ...p, q }))}
                    onChangeInterest={(interest) => setUrlState((p) => ({ ...p, interest }))}
                    onToggleEligible={() => setUrlState((p) => ({ ...p, eligible: !p.eligible }))}
                    onChangeSort={(sort) => setUrlState((p) => ({ ...p, sort }))}
                    onClearAll={clearFilters}
                  />

                  {urlState.tab === 'all' ? (
                    <section aria-label={`${t(lang, 'recommendedFor')} ${user.name}`}>
                      <div className="section-header">
                        <h2 className="section-title">
                          {t(lang, 'recommendedFor')} {user.name}
                        </h2>
                      </div>
                      {summaryData.recommendations.kycNotice ? (
                        <div className="nw-box">
                          <strong>KYC verification required</strong>
                          <span className="menu-profile-meta">{summaryData.recommendations.kycNotice}</span>
                        </div>
                      ) : (
                        <div className="rec-grid">
                          {summaryData.recommendations.items.map((item) => (
                            <article key={item.product.id} className="rec-card">
                              <span className="status-pill pill-neutral">
                                {item.product.category === 'credit_cards'
                                  ? 'Credit card'
                                  : item.product.category === 'savings'
                                  ? 'Savings'
                                  : item.product.category === 'loans'
                                  ? 'Loan'
                                  : 'Wealth'}
                              </span>
                              <h3 className="card-name" style={{ minHeight: 0 }}>
                                {item.product.name}
                              </h3>
                              <strong className="tabular-nums">
                                {item.product.metrics[0]?.value ?? ''}
                              </strong>
                              <p className="rec-reason" style={{ margin: 0 }}>
                                {item.reason}
                              </p>
                              <button
                                type="button"
                                className="btn btn-outline"
                                onClick={() => setActiveModal(`details:${item.product.id}`)}
                              >
                                {t(lang, 'viewDetails')}
                              </button>
                            </article>
                          ))}
                        </div>
                      )}
                    </section>
                  ) : null}

                  {filteredProducts.length === 0 ? (
                    <div className="state-panel">
                      <h3>{t(lang, 'emptyTitle')}</h3>
                      <p className="menu-profile-meta">{t(lang, 'emptySubtitle')}</p>
                      <button type="button" className="btn btn-accent" onClick={clearFilters}>
                        {t(lang, 'clearAll')}
                      </button>
                    </div>
                  ) : loanGroups ? (
                    <>
                      {loanGroups.held.length > 0 ? (
                        <section className="loan-group" aria-label="Your active loans">
                          <div className="loan-group-header">
                            <h2 className="loan-group-title">Your active loans</h2>
                            <span className="status-pill pill-success">{loanGroups.held.length}</span>
                            <p className="loan-group-desc">Active and pending loan facilities on your profile.</p>
                          </div>
                          <div className="products-grid">
                            {loanGroups.held.map((p) => (
                              <ProductCard
                                key={p.id}
                                product={p}
                                user={user}
                                status={(user.holdings[p.id] ?? 'Available') as HoldingStatus}
                                eligibility={eligibilityMap[p.id]}
                                hideAmounts={hideAmounts}
                                compared={urlState.compare.includes(p.id)}
                                offline={offline}
                                lang={lang}
                                todayOverride={urlState.today}
                                onToggleCompare={handleToggleCompare}
                                onViewDetails={(prod) => setActiveModal(`details:${prod.id}`)}
                                onApply={(prod) => setActiveModal(`apply:${prod.id}`)}
                              />
                            ))}
                          </div>
                        </section>
                      ) : null}

                      {loanGroups.eligible.length > 0 ? (
                        <section className="loan-group" aria-label="You can apply for">
                          <div className="loan-group-header">
                            <h2 className="loan-group-title">You can apply for</h2>
                            <span className="status-pill pill-neutral">{loanGroups.eligible.length}</span>
                            <p className="loan-group-desc">Pre-checked against your income, credit score, and 50% EMI limit.</p>
                          </div>
                          <div className="products-grid">
                            {loanGroups.eligible.map((p) => (
                              <ProductCard
                                key={p.id}
                                product={p}
                                user={user}
                                status={(user.holdings[p.id] ?? 'Available') as HoldingStatus}
                                eligibility={eligibilityMap[p.id]}
                                hideAmounts={hideAmounts}
                                compared={urlState.compare.includes(p.id)}
                                offline={offline}
                                lang={lang}
                                todayOverride={urlState.today}
                                onToggleCompare={handleToggleCompare}
                                onViewDetails={(prod) => setActiveModal(`details:${prod.id}`)}
                                onApply={(prod) => setActiveModal(`apply:${prod.id}`)}
                              />
                            ))}
                          </div>
                        </section>
                      ) : null}

                      {loanGroups.notEligible.length > 0 ? (
                        <section className="loan-group" aria-label="Not available right now">
                          <div className="loan-group-header">
                            <h2 className="loan-group-title">Not available right now</h2>
                            <span className="status-pill pill-danger">{loanGroups.notEligible.length}</span>
                            <p className="loan-group-desc">Open details to see what needs to change to qualify.</p>
                          </div>
                          <div className="products-grid">
                            {loanGroups.notEligible.map((p) => (
                              <ProductCard
                                key={p.id}
                                product={p}
                                user={user}
                                status={(user.holdings[p.id] ?? 'Available') as HoldingStatus}
                                eligibility={eligibilityMap[p.id]}
                                hideAmounts={hideAmounts}
                                compared={urlState.compare.includes(p.id)}
                                offline={offline}
                                lang={lang}
                                todayOverride={urlState.today}
                                onToggleCompare={handleToggleCompare}
                                onViewDetails={(prod) => setActiveModal(`details:${prod.id}`)}
                                onApply={(prod) => setActiveModal(`apply:${prod.id}`)}
                              />
                            ))}
                          </div>
                        </section>
                      ) : null}
                    </>
                  ) : (
                    <div className="products-grid">
                      {filteredProducts.map((p) => (
                        <ProductCard
                          key={p.id}
                          product={p}
                          user={user}
                          status={(user.holdings[p.id] ?? 'Available') as HoldingStatus}
                          eligibility={eligibilityMap[p.id]}
                          hideAmounts={hideAmounts}
                          compared={urlState.compare.includes(p.id)}
                          offline={offline}
                          lang={lang}
                          todayOverride={urlState.today}
                          onToggleCompare={handleToggleCompare}
                          onViewDetails={(prod) => setActiveModal(`details:${prod.id}`)}
                          onApply={(prod) => setActiveModal(`apply:${prod.id}`)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <RightRail
                  dues={summaryData.dues}
                  hasCard={hasCard}
                  hideAmounts={hideAmounts}
                  offline={offline}
                  lang={lang}
                  onOpenTransfer={() => setActiveModal('transfer')}
                  onOpenApply={() => setActiveModal('apply')}
                  onOpenStatement={() => setActiveModal('statement')}
                  onOpenTransactions={() => setActiveModal('transactions')}
                  onOpenApplications={() => setActiveModal('applications')}
                  onOpenCardControls={() => setActiveModal('cards')}
                  onPayDue={(due: DueItem) => setActiveModal(`transfer:${due.amount}:${due.title}`)}
                />
              </div>
            </>
          ) : null}
        </div>
      </main>

      {urlState.compare.length > 0 ? (
        <div ref={trayRef} className="compare-tray" role="region" aria-label="Product comparison tray">
          <div className="container compare-tray-inner">
            <div className="compare-items">
              <strong>Compare ({urlState.compare.length}/3):</strong>
              {urlState.compare.map((id) => {
                const p = products.find((item) => item.id === id);
                return (
                  <button
                    key={id}
                    type="button"
                    className="filter-chip"
                    onClick={() => handleToggleCompare(id)}
                  >
                    <span>{p?.name ?? id}</span>
                    <span aria-hidden="true">×</span>
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setUrlState((p) => ({ ...p, compare: [] }))}
              >
                {t(lang, 'clearAll')}
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => setActiveModal('compare')}
              >
                {t(lang, 'compareNow')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {role === 'customer' ? (
        <button
          type="button"
          className="assistant-fab"
          onClick={() => setActiveModal('assistant')}
          aria-label={t(lang, 'askPrasanna')}
        >
          <SparkleIcon size={18} />
          <span>{t(lang, 'askPrasanna')}</span>
        </button>
      ) : null}

      {activeModal && user && summaryData ? (
        <Suspense fallback={null}>
          {activeModal.startsWith('details:') ? (() => {
            const pid = activeModal.slice('details:'.length);
            const prod = products.find((p) => p.id === pid);
            if (!prod) return null;
            return (
              <ProductDetailsDialog
                product={prod}
                user={user}
                status={(user.holdings[prod.id] ?? 'Available') as HoldingStatus}
                eligibility={eligibilityMap[prod.id]}
                offline={offline}
                onClose={() => setActiveModal(null)}
                onApplyLoan={(p) => setActiveModal(`apply:${p.id}`)}
              />
            );
          })() : null}

          {activeModal === 'apply' || activeModal.startsWith('apply:') || activeModal === 'applications' ? (
            <LoanApplicationDialog
              products={products}
              eligibility={eligibilityMap}
              applications={summaryData.applications}
              initialProductId={activeModal.startsWith('apply:') ? activeModal.slice('apply:'.length) : undefined}
              initialMode={activeModal === 'applications' ? 'list' : 'apply'}
              offline={offline}
              onClose={() => setActiveModal(null)}
              onSuccess={() => loadDashboard()}
            />
          ) : null}

          {activeModal === 'transfer' || activeModal.startsWith('transfer:') ? (() => {
            const parts = activeModal.split(':');
            const preAmount = parts[1] ? Number(parts[1]) : undefined;
            const preNote = parts.slice(2).join(':') || undefined;
            return (
              <TransferDialog
                user={user}
                initialAmount={preAmount}
                initialNote={preNote}
                offline={offline}
                onClose={() => setActiveModal(null)}
                onSuccess={() => loadDashboard()}
              />
            );
          })() : null}

          {activeModal === 'transactions' || activeModal === 'statement' ? (
            <TransactionsDialog
              user={user}
              initialView={activeModal === 'statement' ? 'statement' : 'transactions'}
              onClose={() => setActiveModal(null)}
            />
          ) : null}

          {activeModal === 'simulator' ? (
            <ScoreSimulatorDialog user={user} onClose={() => setActiveModal(null)} />
          ) : null}

          {activeModal === 'cards' ? (
            <CardControlsDialog user={user} offline={offline} onClose={() => setActiveModal(null)} />
          ) : null}

          {activeModal === 'compare' ? (
            <CompareDialog
              products={products.filter((p) => urlState.compare.includes(p.id))}
              user={user}
              onClose={() => setActiveModal(null)}
            />
          ) : null}

          {activeModal === 'command' ? (
            <CommandPaletteDialog
              products={products}
              onClose={() => setActiveModal(null)}
              onSelectProduct={(p) => setActiveModal(`details:${p.id}`)}
              onSwitchUser={(id) => void handleSwitchUser(id)}
              onOpenAction={(m) => setActiveModal(m)}
            />
          ) : null}

          {activeModal === 'dues' ? (
            <DuesDialog
              dues={summaryData.dues}
              offline={offline}
              onClose={() => setActiveModal(null)}
              onPayDue={(due) => setActiveModal(`transfer:${due.amount}:${due.title}`)}
            />
          ) : null}

          {activeModal === 'assistant' ? (
            <AssistantDialog userName={user.name} onClose={() => setActiveModal(null)} />
          ) : null}
        </Suspense>
      ) : null}

      <footer className="app-footer">
        <div className="container">{t(lang, 'footerDisclaimer')}</div>
      </footer>
    </div>
  );
}
