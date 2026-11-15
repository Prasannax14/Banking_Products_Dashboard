import { useEffect, useMemo, useState, lazy, Suspense, type JSX } from "react";
import { fetchProducts } from "./api/productsApi.js";
import { fetchUsers, fetchSession, loginUser } from "./api/usersApi.js";
import { fetchApplications, advanceLoanApplication } from "./api/applicationsApi.js";
import { fetchTransactions } from "./api/transactionsApi.js";
import {
  fetchCardSettings,
  updateCardSettings as apiUpdateCardSettings,
} from "./api/cardsApi.js";
import { checkLoanEligibility } from "./utils/loanEligibility.js";
import { recommendProducts, type RecommendedProducts } from "./utils/recommend.js";
import { extractDues, getToday } from "./utils/dues.js";
import {
  parseUrlState,
  serializeUrlState,
  sortProducts,
  DEFAULT_SORT,
} from "./utils/urlState.js";
import type {
  User,
  Product,
  ProductsResponse,
  InterestType,
  EligibilityResult,
  LoanApplication,
  DueItem,
  Transaction,
  CardSettings,
  FundTransfer,
} from "./domain/types.js";
import CategoryTabs from "./components/CategoryTabs.js";
import SearchBox from "./components/SearchBox.js";
import SortSelect from "./components/SortSelect.js";
import InterestTypeFilter from "./components/InterestTypeFilter.js";
import ProductGrid from "./components/ProductGrid.js";
import RecommendedRow from "./components/RecommendedRow.js";
import CompareTray from "./components/CompareTray.js";
import CopyLinkButton from "./components/CopyLinkButton.js";
import UserInfoBar from "./components/UserInfoBar.js";
import UserInfoSwitch from "./components/UserInfoSwitch.js";
import SkeletonCard from "./components/SkeletonCard.js";
import SkeletonInfoBar from "./components/SkeletonInfoBar.js";
import Logo from "./components/Logo.js";
import UserSwitcher from "./components/UserSwitcher.js";
import ApplicationTracker from "./components/ApplicationTracker.js";
import MastheadAlertBell from "./components/MastheadAlertBell.js";
import TransactionsSection from "./components/TransactionsSection.js";
import CommandPalette from "./components/CommandPalette.js";
import SessionTimeoutDialog from "./components/SessionTimeoutDialog.js";
import QuickSidebar from "./components/QuickSidebar.js";
import Footer from "./components/Footer.js";
import { useSessionTimeout } from "./utils/useSessionTimeout.js";
import { useTranslation, type SupportedLanguage } from "./i18n/index.js";
import { IconSearch, IconSun, IconMoon } from "./components/icons.js";

// Lazily load dialogs and secondary heavy components for optimal bundle footprint (< 120 kB gzipped)
const ProductDetails = lazy(() => import("./components/ProductDetails.js"));
const CompareModal = lazy(() => import("./components/CompareModal.js"));
const LoanApplicationModal = lazy(() => import("./components/LoanApplicationModal.js"));
const QuickPayModal = lazy(() => import("./components/QuickPayModal.js"));
const ScoreSimulatorModal = lazy(() => import("./components/ScoreSimulatorModal.js"));
const TransferModal = lazy(() => import("./components/TransferModal.js"));
const StaffView = lazy(() => import("./components/StaffView.js"));
const AssistantChat = lazy(() => import("./components/AssistantChat.js"));

export default function App(): JSX.Element {
  const [data, setData] = useState<ProductsResponse | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("all");
  const [interest, setInterest] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [eligibleOnly, setEligibleOnly] = useState<boolean>(false);
  const [sort, setSort] = useState<string>(DEFAULT_SORT);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState<boolean>(false);
  const [infoOpen, setInfoOpen] = useState<boolean>(false);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [applications, setApplications] = useState<LoanApplication[]>([]);
  const [applyingProduct, setApplyingProduct] = useState<Product | null>(null);
  const [selectedDue, setSelectedDue] = useState<DueItem | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isScoreSimOpen, setIsScoreSimOpen] = useState<boolean>(false);
  const [cardSettings, setCardSettings] = useState<CardSettings | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState<boolean>(false);
  const [transferInitialDue, setTransferInitialDue] = useState<DueItem | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);

  const { lang, setLanguage, t } = useTranslation();

  const {
    secondsRemaining,
    isWarningOpen: isSessionWarningOpen,
    extendSession,
  } = useSessionTimeout({
    enabled: Boolean(selectedUser),
    onTimeout: () => {
      fetch("/api/session", { method: "DELETE" }).finally(() => {
        const first = users.find((u) => u.id !== "staff-rm");
        if (first) handleUserSelect(first);
      });
    },
  });

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    try {
      const saved = localStorage.getItem("prasanna_theme");
      if (saved === "dark" || saved === "light") return saved;
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("prasanna_theme", next);
      } catch {}
      if (next === "dark") {
        document.documentElement.classList.add("dark");
        document.documentElement.setAttribute("data-theme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        document.documentElement.setAttribute("data-theme", "light");
      }
      return next;
    });
  };

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      document.documentElement.setAttribute("data-theme", "light");
    }
  }, [theme]);

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Deterministic simulation date: reads ?today=YYYY-MM-DD from URL, or real date
  const currentDate = useMemo(() => {
    return typeof window !== "undefined" ? getToday(window.location.search) : "2026-11-01";
  }, []);

  // Load products, users, active session and applications, then initialize state from URL
  const loadData = () => {
    setLoadError(null);
    setData(null);

    Promise.all([
      fetchProducts(),
      fetchUsers(),
      fetchSession().catch(() => ({ authenticated: false, user: null })),
      fetchApplications().catch(() => []),
    ])
      .then(([productData, userData, sessionData, initialApps]) => {
        setData(productData);
        setUsers(userData);
        setApplications(initialApps);

        // Parse initial URL state against validated data
        const initial = parseUrlState(window.location.search, {
          users: userData,
          categories: productData.categories,
          products: productData.products,
        });

        // Preference: URL user > session user > first user
        let activeUser: User | null = null;
        if (initial.user) {
          activeUser = userData.find((u) => u.id === initial.user) || null;
        } else if (sessionData.user) {
          activeUser = userData.find((u) => u.id === sessionData.user?.id) || null;
        }
        if (!activeUser && userData.length > 0) {
          activeUser = userData[0] || null;
        }

        setSelectedUser(activeUser);

        // Synchronize active session if needed
        if (activeUser && (!sessionData.user || sessionData.user.id !== activeUser.id)) {
          loginUser(activeUser.id).catch(() => {});
        }

        if (initial.tab) setCategory(initial.tab);
        if (initial.q) setQuery(initial.q);
        if (initial.interest) setInterest(initial.interest);
        if (initial.eligible) setEligibleOnly(initial.eligible);
        if (initial.sort) setSort(initial.sort);
        if (initial.compare && initial.compare.length > 0) {
          setComparedIds(initial.compare);
        }
        if (initial.info) setInfoOpen(initial.info);

        setIsInitialized(true);
      })
      .catch((e: Error) => setLoadError(e.message));
  };

  const handleUserSelect = (newUser: User) => {
    loginUser(newUser.id)
      .then((res) => {
        setSelectedUser(res.user || newUser);
        fetchApplications().then(setApplications).catch(() => {});
      })
      .catch(() => {
        setSelectedUser(newUser);
      });
  };

  const handleAdvanceApplication = async (appId: string) => {
    try {
      const res = await advanceLoanApplication(appId);
      setApplications((prev) =>
        prev.map((a) => (a.id === res.application.id ? res.application : a))
      );
      if (res.user) {
        setSelectedUser(res.user);
        setUsers((prev) => prev.map((u) => (u.id === res.user?.id ? res.user! : u)));
      }
    } catch (err) {
      console.error("Failed to advance application status:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Fetch transactions and card settings whenever selected user changes
  useEffect(() => {
    if (!selectedUser) {
      setTransactions([]);
      setCardSettings(null);
      return;
    }
    fetchTransactions(selectedUser).then((txs) => setTransactions(txs));
    fetchCardSettings().then((cs) => setCardSettings(cs));
  }, [selectedUser?.id]);

  const handleUpdateCardSettings = async (updates: Partial<CardSettings>) => {
    try {
      const res = await apiUpdateCardSettings(updates);
      setCardSettings(res);
    } catch (err) {
      console.error("Failed to update card settings:", err);
    }
  };

  const handlePayNow = (due: DueItem) => {
    setTransferInitialDue(due);
    setTransferModalOpen(true);
  };

  const handleTransferSuccess = (
    _transfer: FundTransfer,
    updatedBalance: number
  ) => {
    if (selectedUser && selectedUser.accounts) {
      const updatedUser = {
        ...selectedUser,
        accounts: {
          ...selectedUser.accounts,
          availableBalance: updatedBalance,
        },
      };
      setSelectedUser(updatedUser);
      setUsers((prev) =>
        prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
      );
    }
    if (selectedUser) {
      fetchTransactions(selectedUser).then(setTransactions);
    }
  };

  // Debounce search query to 300ms for URL synchronization
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Synchronize state changes back to URL with history.replaceState
  useEffect(() => {
    if (!isInitialized || !data) return;

    const queryStr = serializeUrlState({
      user: selectedUser?.id,
      tab: category,
      q: debouncedQuery,
      interest,
      eligible: eligibleOnly,
      sort,
      compare: comparedIds,
      info: infoOpen,
    });

    const newUrl = queryStr
      ? `${window.location.pathname}${queryStr}`
      : window.location.pathname;

    window.history.replaceState(null, "", newUrl);
  }, [
    isInitialized,
    selectedUser,
    category,
    debouncedQuery,
    interest,
    eligibleOnly,
    sort,
    comparedIds,
    infoOpen,
    data,
  ]);

  // Manage body class for bottom compare tray padding
  useEffect(() => {
    if (comparedIds.length > 0) {
      document.body.classList.add("has-compare-tray");
    } else {
      document.body.classList.remove("has-compare-tray");
    }
    return () => document.body.classList.remove("has-compare-tray");
  }, [comparedIds.length]);

  const categoryLabels = useMemo(
    () => Object.fromEntries((data?.categories ?? []).map((c) => [c.id, c.label])),
    [data]
  );
  const interestTypes = useMemo<Record<string, InterestType>>(
    () => Object.fromEntries((data?.interestTypes ?? []).map((t) => [t.id, t])),
    [data]
  );

  // Derive per-user product status from selectedUser.holdings; fall back to product default.
  // When active, use activeMetrics (outstanding balance, next due date) if defined.
  const enrichedProducts = useMemo<Product[]>(() => {
    if (!data || !selectedUser) return data?.products ?? [];
    return (data.products ?? []).map((p) => {
      const holdingStatus = selectedUser.holdings?.[p.id];
      if (holdingStatus) {
        const ctaLabel =
          holdingStatus === "Active" || holdingStatus === "Pending"
            ? "View Details"
            : "Apply";
        const metrics =
          holdingStatus === "Active" && p.activeMetrics
            ? p.activeMetrics
            : p.metrics;
        return { ...p, status: holdingStatus, ctaLabel, metrics };
      }
      return { ...p, status: "Available", ctaLabel: "Apply" };
    });
  }, [data, selectedUser]);

  // Run eligibility check for every loan for the selected user
  const eligibilityMap = useMemo<Record<string, EligibilityResult>>(() => {
    if (!selectedUser) return {};
    const map: Record<string, EligibilityResult> = {};
    (enrichedProducts ?? []).forEach((p) => {
      if (p.category === "loan") {
        const userStatus = selectedUser.holdings?.[p.id];
        map[p.id] = checkLoanEligibility(selectedUser, p, userStatus);
      }
    });
    return map;
  }, [enrichedProducts, selectedUser]);

  const counts = useMemo<Record<string, number>>(() => {
    const c: Record<string, number> = { all: enrichedProducts.length };
    enrichedProducts.forEach((p) => (c[p.category] = (c[p.category] ?? 0) + 1));
    return c;
  }, [enrichedProducts]);

  const interestCounts = useMemo<Record<string, number>>(() => {
    const c: Record<string, number> = {};
    enrichedProducts.forEach(
      (p) => p.interestType && (c[p.interestType] = (c[p.interestType] ?? 0) + 1)
    );
    return c;
  }, [enrichedProducts]);

  // Recommendations for the selected user (up to 3)
  const recommendations = useMemo<RecommendedProducts>(() => {
    if (!selectedUser || !data?.products) return [] as unknown as RecommendedProducts;
    return recommendProducts(selectedUser, data.products);
  }, [selectedUser, data]);

  // Category, interest type (Loans tab only), search, and eligible-only combine into one filter.
  const visible = useMemo<Product[]>(() => {
    const q = query.trim().toLowerCase();
    return enrichedProducts.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (category === "loan" && interest !== "all" && p.interestType !== interest)
        return false;
      if (category === "loan" && eligibleOnly) {
        const el = eligibilityMap[p.id];
        if (el && el.result === "not_eligible") return false;
      }
      if (!q) return true;
      const catLabel = categoryLabels[p.category] ?? "";
      const interestLabel = p.interestType ? interestTypes[p.interestType]?.label ?? "" : "";
      return [
        p.name,
        catLabel,
        p.status,
        interestLabel,
      ].some((s) => s.toLowerCase().includes(q));
    });
  }, [
    enrichedProducts,
    category,
    interest,
    query,
    categoryLabels,
    interestTypes,
    eligibleOnly,
    eligibilityMap,
  ]);

  // Apply sorting (on non-loan tabs flat; loan tabs sort within their groups)
  const sortedVisible = useMemo<Product[]>(() => {
    if (category === "loan") return visible;
    return sortProducts(visible, sort);
  }, [visible, sort, category]);

  const reset = () => {
    setCategory("all");
    setInterest("all");
    setQuery("");
    setEligibleOnly(false);
    setSort(DEFAULT_SORT);
  };

  // Toggle compare handler (caps at 3)
  const handleToggleCompare = (id: string) => {
    setComparedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  // Card action router: directly launches application wizard for eligible loans
  const handleCardAction = (product: Product) => {
    const elig = eligibilityMap[product.id];
    if (product.category === "loan" && elig?.result === "eligible") {
      setApplyingProduct(product);
    } else {
      setSelected(product);
    }
  };

  // Products currently in compare tray
  const comparedProducts = useMemo<Product[]>(() => {
    return enrichedProducts.filter((p) => comparedIds.includes(p.id));
  }, [enrichedProducts, comparedIds]);

  // Eligibility for the currently open dialog product
  const selectedEligibility =
    selected && selected.category === "loan" ? eligibilityMap[selected.id] : null;

  // Financial obligations & dues extraction
  const dues = useMemo<DueItem[]>(() => {
    if (!selectedUser || !data) return [];
    return extractDues(selectedUser, enrichedProducts, currentDate);
  }, [selectedUser, enrichedProducts, currentDate, data]);

  return (
    <>
      <header className="masthead">
        <div className="wrap masthead-inner">
          <div className="masthead-top">
            <div className="masthead-brand">
              <Logo />
              {data?.bank?.name && <span className="brand-name">{data.bank.name}</span>}
            </div>
            {selectedUser && (
              <div className="masthead-user">
                <button
                  type="button"
                  className="btn-cmd-palette"
                  onClick={() => setCommandPaletteOpen(true)}
                  aria-label={t("commandPalette")}
                  title="Search or Ctrl+K"
                >
                  <IconSearch size={16} />
                  <span>{t("searchOrCtrlK")}</span>
                </button>

                <button
                  type="button"
                  className="theme-toggle-btn"
                  onClick={toggleTheme}
                  aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  title={theme === "dark" ? t("lightMode") : t("darkMode")}
                >
                  {theme === "dark" ? <IconSun size={18} /> : <IconMoon size={18} />}
                </button>

                <div className="lang-select-wrap">
                  <select
                    className="lang-select"
                    value={lang}
                    onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                    aria-label="Select language"
                  >
                    <option value="en">EN</option>
                    <option value="ta">தமிழ்</option>
                    <option value="hi">हिन्दी</option>
                  </select>
                  <span className="lang-select-arrow" aria-hidden="true">▾</span>
                </div>

                <button
                  type="button"
                  className="cta cta-secondary cta-compact masthead-transfer-btn"
                  onClick={() => {
                    setTransferInitialDue(null);
                    setTransferModalOpen(true);
                  }}
                  aria-label="Transfer money"
                >
                  Transfer 💸
                </button>
                <MastheadAlertBell
                  dues={dues}
                  onPayNow={handlePayNow}
                  currentDateStr={currentDate}
                />
                <CopyLinkButton />
                <UserSwitcher
                  users={users}
                  selectedUser={selectedUser}
                  onSelect={handleUserSelect}
                />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Calm white/pearl heading area moved out of the navy masthead block */}
      <section className="dashboard-hero-heading wrap">
        <div className="hero-heading-inner">
          <div className="hero-title-group">
            <h1 className="hero-title">Banking products</h1>
            <p className="hero-subtitle">Your accounts, cards, loans and investments in one place.</p>
          </div>
          {selectedUser && (
            <div className="hero-overview-toggle-wrap">
              <UserInfoSwitch checked={infoOpen} onChange={setInfoOpen} />
            </div>
          )}
        </div>
      </section>

      {infoOpen && selectedUser && (
        <UserInfoBar
          user={selectedUser}
          products={enrichedProducts}
          dues={dues}
          onPayNow={handlePayNow}
          onOpenScoreSim={() => setIsScoreSimOpen(true)}
        />
      )}
      {infoOpen && !data && !loadError && (
        <SkeletonInfoBar />
      )}

      <main className="wrap main">
        {loadError && (
          <div className="state-error-box modern-error-box" role="alert">
            <svg
              width="80"
              height="80"
              viewBox="0 0 80 80"
              fill="none"
              className="error-illustration"
              aria-hidden="true"
            >
              <circle cx="40" cy="40" r="36" stroke="var(--crimson)" strokeWidth="2" strokeDasharray="4 4" />
              <path d="M40 24v20" stroke="var(--crimson)" strokeWidth="3" strokeLinecap="round" />
              <circle cx="40" cy="52" r="2.5" fill="var(--crimson)" />
              <path d="M26 30c-4 0-6 4-6 8s2 8 6 8" stroke="var(--teal)" strokeWidth="2" strokeLinecap="round" />
              <path d="M54 30c4 0 6 4 6 8s-2 8-6 8" stroke="var(--teal)" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <div className="error-content-body">
              <h2 className="error-title">Couldn't load dashboard data</h2>
              <p className="error-msg">{loadError}</p>
              <button
                type="button"
                className="cta cta-primary retry-btn"
                onClick={loadData}
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {!data && !loadError && (
          <div className="skeleton-grid-container" aria-label="Loading products" role="status">
            <p className="visually-hidden">Loading products…</p>
            <div className="controls skeleton-controls" aria-hidden="true">
              <div className="tabs">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="skeleton-line skeleton-tab-placeholder" />
                ))}
              </div>
              <div className="controls-actions">
                <div className="skeleton-line skeleton-search-placeholder" />
                <div className="skeleton-line skeleton-sort-placeholder" />
              </div>
            </div>
            <div className="grid">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <SkeletonCard key={idx} />
              ))}
            </div>
          </div>
        )}

        {data && (
          <>
            {selectedUser?.id === "staff-rm" ? (
              <Suspense fallback={null}>
                <StaffView
                  customers={users.filter((u) => u.id !== "staff-rm")}
                  loans={data.products.filter((p) => p.category === "loan")}
                  onSelectCustomer={handleUserSelect}
                  onExitStaffView={() => {
                    const first = users.find((u) => u.id !== "staff-rm");
                    if (first) handleUserSelect(first);
                  }}
                />
              </Suspense>
            ) : (
              <>
                {applications.length > 0 && (
                  <ApplicationTracker
                    applications={applications}
                    onAdvance={handleAdvanceApplication}
                  />
                )}

                <div className="dashboard-content-layout">
                  <div className="dashboard-main-column">
                    <div className="controls">
                      <CategoryTabs
                        categories={data.categories}
                        counts={counts}
                        active={category}
                        onChange={(cat) => {
                          setCategory(cat);
                          setEligibleOnly(false);
                        }}
                      />
                      <div className="controls-actions">
                        <SearchBox value={query} onChange={setQuery} />
                        <SortSelect value={sort} onChange={setSort} />
                      </div>
                    </div>

                    {category === "loan" && (
                      <InterestTypeFilter
                        types={data.interestTypes}
                        counts={interestCounts}
                        active={interest}
                        onChange={setInterest}
                        userName={selectedUser?.name}
                        eligibleOnly={eligibleOnly}
                        onToggleEligibleOnly={setEligibleOnly}
                      />
                    )}

                    {category === "all" && (
                      <RecommendedRow
                        recommendations={recommendations}
                        products={enrichedProducts}
                        userName={selectedUser?.name}
                        onSelectProduct={setSelected}
                        categoryLabels={categoryLabels}
                      />
                    )}

                    <p className="result-count" aria-live="polite">
                      {sortedVisible.length} {sortedVisible.length === 1 ? "product" : "products"}
                    </p>
                    <ProductGrid
                      products={sortedVisible}
                      categoryLabels={categoryLabels}
                      interestTypes={interestTypes}
                      onAction={handleCardAction}
                      onReset={reset}
                      eligibilityMap={eligibilityMap}
                      isLoanTab={category === "loan"}
                      comparedIds={comparedIds}
                      onToggleCompare={handleToggleCompare}
                      sortMode={sort}
                      frozenCardIds={cardSettings?.isFrozen ? ["cc-001"] : []}
                    />
                  </div>

                  <QuickSidebar
                    dues={dues}
                    onPayNow={handlePayNow}
                    onOpenTransfer={() => {
                      setTransferInitialDue(null);
                      setTransferModalOpen(true);
                    }}
                    onApplyLoan={() => {
                      setCategory("loan");
                      const gridEl = document.querySelector(".product-grid, .loan-group");
                      if (gridEl) gridEl.scrollIntoView({ behavior: "smooth" });
                    }}
                    onViewStatement={() => {
                      const stmtEl = document.getElementById("transactions-section");
                      if (stmtEl) stmtEl.scrollIntoView({ behavior: "smooth" });
                    }}
                  />
                </div>

                {selectedUser && transactions.length > 0 && (
                  <TransactionsSection
                    transactions={transactions}
                    user={selectedUser}
                    onOpenScoreSim={() => setIsScoreSimOpen(true)}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>

      <Footer />

      <Suspense fallback={null}>
        <ProductDetails
          product={selected}
          categoryLabel={selected ? categoryLabels[selected.category] : undefined}
          interestType={selected?.interestType ? interestTypes[selected.interestType] : undefined}
          onClose={() => setSelected(null)}
          onApply={(prod) => {
            setSelected(null);
            setApplyingProduct(prod);
          }}
          eligibility={selectedEligibility}
          userName={selectedUser?.name}
          cardSettings={selected?.id === "cc-001" ? cardSettings : null}
          onUpdateCardSettings={handleUpdateCardSettings}
          creditLimit={selectedUser?.accounts?.creditLimit}
        />
      </Suspense>

      {applyingProduct && selectedUser && (
        <Suspense fallback={null}>
          <LoanApplicationModal
            product={applyingProduct}
            user={selectedUser}
            eligibility={eligibilityMap[applyingProduct.id]!}
            isOpen={Boolean(applyingProduct)}
            onClose={() => setApplyingProduct(null)}
            onSuccess={(newApp) => {
              setApplications((prev) => [newApp, ...prev.filter((a) => a.id !== newApp.id)]);
              setApplyingProduct(null);
            }}
          />
        </Suspense>
      )}

      {selectedDue && selectedUser && (
        <Suspense fallback={null}>
          <QuickPayModal
            due={selectedDue}
            user={selectedUser}
            isOpen={Boolean(selectedDue)}
            onClose={() => setSelectedDue(null)}
            onPaymentSuccess={(_due, _amount) => {
              // Instant payment simulated feedback
            }}
          />
        </Suspense>
      )}

      <CompareTray
        selectedProducts={comparedProducts}
        onOpenCompare={() => setCompareModalOpen(true)}
        onClear={() => setComparedIds([])}
      />

      <Suspense fallback={null}>
        <CompareModal
          isOpen={compareModalOpen}
          products={comparedProducts}
          categoryLabels={categoryLabels}
          interestTypes={interestTypes}
          onClose={() => setCompareModalOpen(false)}
          onRemove={(id) => setComparedIds((prev) => prev.filter((x) => x !== id))}
        />
      </Suspense>

      {isScoreSimOpen && selectedUser && (
        <Suspense fallback={null}>
          <ScoreSimulatorModal
            user={selectedUser}
            products={enrichedProducts}
            isOpen={isScoreSimOpen}
            onClose={() => setIsScoreSimOpen(false)}
            onSelectProduct={(p) => setSelected(p)}
          />
        </Suspense>
      )}

      {transferModalOpen && selectedUser && (
        <Suspense fallback={null}>
          <TransferModal
            user={selectedUser}
            isOpen={transferModalOpen}
            initialDue={transferInitialDue}
            onClose={() => {
              setTransferModalOpen(false);
              setTransferInitialDue(null);
            }}
            onTransferSuccess={handleTransferSuccess}
          />
        </Suspense>
      )}

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        users={users}
        products={data?.products || []}
        onSelectUser={handleUserSelect}
        onSelectProduct={(p) => setSelected(p)}
        onSelectCategory={(cat) => {
          setCategory(cat);
          setEligibleOnly(false);
        }}
        onOpenTransfer={() => {
          setTransferInitialDue(null);
          setTransferModalOpen(true);
        }}
        onOpenApplications={() => {}}
        onOpenScoreSim={() => setIsScoreSimOpen(true)}
        onToggleTheme={toggleTheme}
        onSelectLanguage={(l) => setLanguage(l)}
        onResetData={() => {
          fetch("/api/reset", { method: "POST" })
            .then(() => loadData())
            .catch(() => {});
        }}
      />

      {selectedUser && (
        <Suspense fallback={null}>
          <AssistantChat user={selectedUser} />
        </Suspense>
      )}

      <SessionTimeoutDialog
        isOpen={isSessionWarningOpen}
        secondsRemaining={secondsRemaining}
        onExtend={extendSession}
        onLogout={() => {
          fetch("/api/session", { method: "DELETE" }).finally(() => {
            const first = users.find((u) => u.id !== "staff-rm");
            if (first) handleUserSelect(first);
          });
        }}
      />
    </>
  );
}
