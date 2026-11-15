import { useState, useEffect, useRef, useMemo, type JSX } from "react";
import type { User, Product } from "../domain/types.js";
import { matchesCommandItem } from "../utils/fuzzySearch.js";
import { t } from "../i18n/index.js";

export interface CommandItem {
  id: string;
  category: "Actions" | "Navigation" | "Customers" | "Products" | "Language";
  title: string;
  subtitle?: string;
  icon?: string;
  keywords?: string;
  run: () => void;
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  products: Product[];
  onSelectUser: (user: User) => void;
  onSelectProduct: (product: Product) => void;
  onSelectCategory: (category: string) => void;
  onOpenTransfer: () => void;
  onOpenApplications: () => void;
  onOpenScoreSim: () => void;
  onToggleTheme: () => void;
  onSelectLanguage: (lang: "en" | "ta" | "hi") => void;
  onResetData?: () => void;
}

export default function CommandPalette({
  isOpen,
  onClose,
  users,
  products,
  onSelectUser,
  onSelectProduct,
  onSelectCategory,
  onOpenTransfer,
  onOpenApplications,
  onOpenScoreSim,
  onToggleTheme,
  onSelectLanguage,
  onResetData,
}: CommandPaletteProps): JSX.Element | null {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const prevFocusedElement = useRef<HTMLElement | null>(null);

  // Preserve previously focused element when opened
  useEffect(() => {
    if (isOpen) {
      prevFocusedElement.current = document.activeElement as HTMLElement | null;
      setQuery("");
      setSelectedIndex(0);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else {
      if (prevFocusedElement.current) {
        prevFocusedElement.current.focus();
      }
    }
  }, [isOpen]);

  // Build the complete command catalog
  const allItems = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      {
        id: "cmd-transfer",
        category: "Actions",
        title: t("transferMoney"),
        subtitle: "NEFT / RTGS / IMPS instant transfer",
        icon: "💸",
        keywords: "transfer money send funds pay",
        run: onOpenTransfer,
      },
      {
        id: "cmd-applications",
        category: "Actions",
        title: "Loan Applications & Tracker",
        subtitle: "View status and timeline of loan applications",
        icon: "📋",
        keywords: "applications tracker status pending loan",
        run: onOpenApplications,
      },
      {
        id: "cmd-score-sim",
        category: "Actions",
        title: "Credit Score Simulator",
        subtitle: "Simulate CIBIL score changes with debt paydown",
        icon: "📈",
        keywords: "credit score cibil simulator improve debt",
        run: onOpenScoreSim,
      },
      {
        id: "cmd-toggle-theme",
        category: "Actions",
        title: t("themeToggle"),
        subtitle: "Switch between Dark and Light mode",
        icon: "🌓",
        keywords: "theme dark light mode appearance",
        run: onToggleTheme,
      },
      {
        id: "cmd-lang-en",
        category: "Language",
        title: "English",
        subtitle: "Switch dashboard language to English",
        icon: "🌐",
        keywords: "english language locale",
        run: () => onSelectLanguage("en"),
      },
      {
        id: "cmd-lang-ta",
        category: "Language",
        title: "தமிழ் (Tamil)",
        subtitle: "டாஷ்போர்டு மொழியை தமிழிற்கு மாற்றவும்",
        icon: "🌐",
        keywords: "tamil மொழி தமிழ்",
        run: () => onSelectLanguage("ta"),
      },
      {
        id: "cmd-lang-hi",
        category: "Language",
        title: "हिन्दी (Hindi)",
        subtitle: "डैशबोर्ड भाषा को हिन्दी में बदलें",
        icon: "🌐",
        keywords: "hindi भाषा हिन्दी",
        run: () => onSelectLanguage("hi"),
      },
      {
        id: "cmd-cat-all",
        category: "Navigation",
        title: t("allProducts"),
        subtitle: "View complete banking catalog",
        icon: "🏦",
        keywords: "all products browse catalog",
        run: () => onSelectCategory("all"),
      },
      {
        id: "cmd-cat-savings",
        category: "Navigation",
        title: t("accounts"),
        subtitle: "Savings accounts, salary & fixed deposits",
        icon: "💰",
        keywords: "accounts savings deposits fixed fd",
        run: () => onSelectCategory("savings"),
      },
      {
        id: "cmd-cat-cards",
        category: "Navigation",
        title: t("cards"),
        subtitle: "Cashback, rewards & platinum cards",
        icon: "💳",
        keywords: "credit cards platinum rewards",
        run: () => onSelectCategory("credit-card"),
      },
      {
        id: "cmd-cat-loans",
        category: "Navigation",
        title: t("loans"),
        subtitle: "Personal, home, car, education & gold loans",
        icon: "🏠",
        keywords: "loans personal home car gold education emi",
        run: () => onSelectCategory("loan"),
      },
      {
        id: "cmd-cat-wealth",
        category: "Navigation",
        title: t("wealth"),
        subtitle: "Mutual funds, gold bond & retirement schemes",
        icon: "💎",
        keywords: "wealth investments mutual funds sip bonds",
        run: () => onSelectCategory("wealth"),
      },
    ];

    if (onResetData) {
      list.push({
        id: "cmd-reset-data",
        category: "Actions",
        title: t("resetData"),
        subtitle: "Reset current customer's changed data to seed values",
        icon: "🔄",
        keywords: "reset seed demo clean data",
        run: onResetData,
      });
    }

    // Customers
    for (const u of users) {
      list.push({
        id: `cmd-user-${u.id}`,
        category: "Customers",
        title: u.name,
        subtitle: `${u.city} • ${u.employment} • ₹${u.monthlyIncome.toLocaleString("en-IN")}/mo`,
        icon: "👤",
        keywords: `${u.name} ${u.city} ${u.employment} switch customer user`,
        run: () => onSelectUser(u),
      });
    }

    // Products
    for (const p of products) {
      list.push({
        id: `cmd-prod-${p.id}`,
        category: "Products",
        title: p.name,
        subtitle: `${p.category.toUpperCase()} • ${p.metrics?.[0]?.label ?? ""}: ${p.metrics?.[0]?.value ?? ""}`,
        icon: p.category === "loan" ? "🏷️" : p.category === "credit-card" ? "💳" : "📦",
        keywords: `${p.name} ${p.category} ${p.id} ${p.interestType || ""}`,
        run: () => onSelectProduct(p),
      });
    }

    return list;
  }, [
    users,
    products,
    onOpenTransfer,
    onOpenApplications,
    onOpenScoreSim,
    onToggleTheme,
    onSelectLanguage,
    onSelectCategory,
    onResetData,
    onSelectUser,
    onSelectProduct,
  ]);

  // Filter items via fuzzy search
  const filteredItems = useMemo(() => {
    if (!query.trim()) return allItems;
    return allItems.filter((item) =>
      matchesCommandItem(query, item.title, item.category, item.keywords)
    );
  }, [allItems, query]);

  // Ensure selectedIndex is within bounds
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredItems.length === 0) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = filteredItems[selectedIndex];
      if (item) {
        item.run();
        onClose();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.children[selectedIndex] as HTMLElement | undefined;
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  const activeItem = filteredItems[selectedIndex];

  return (
    <div className="command-palette-root">
      <div
        className="command-palette-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="command-palette-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t("commandPalette")}
      >
        <div className="command-palette-header">
          <span className="command-search-icon" aria-hidden="true">
            🔍
          </span>
          <input
            ref={inputRef}
            id="command-palette-input"
            role="combobox"
            aria-expanded={filteredItems.length > 0}
            aria-autocomplete="list"
            aria-controls="command-palette-list"
            aria-activedescendant={activeItem ? activeItem.id : undefined}
            type="text"
            className="command-palette-input"
            placeholder="Type a command, customer name or search products..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <kbd className="command-kbd-esc" onClick={onClose} title="Close (Esc)">
            ESC
          </kbd>
        </div>

        <ul
          id="command-palette-list"
          ref={listRef}
          role="listbox"
          aria-label="Available commands and search results"
          className="command-palette-list"
        >
          {filteredItems.length === 0 ? (
            <li className="command-empty-state" role="presentation">
              No matching commands or products found for &ldquo;{query}&rdquo;
            </li>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <li
                  key={item.id}
                  id={item.id}
                  role="option"
                  aria-selected={isSelected}
                  className={`command-item ${isSelected ? "selected" : ""}`}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                >
                  <span className="command-item-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className="command-item-content">
                    <div className="command-item-title-row">
                      <span className="command-item-title">{item.title}</span>
                      <span className="command-item-category">{item.category}</span>
                    </div>
                    {item.subtitle && (
                      <span className="command-item-subtitle">{item.subtitle}</span>
                    )}
                  </div>
                  {isSelected && (
                    <span className="command-item-enter-hint" aria-hidden="true">
                      ↵
                    </span>
                  )}
                </li>
              );
            })
          )}
        </ul>

        <div className="command-palette-footer">
          <span className="command-footer-hint">
            <kbd className="command-mini-kbd">↑</kbd> <kbd className="command-mini-kbd">↓</kbd> to navigate
          </span>
          <span className="command-footer-hint">
            <kbd className="command-mini-kbd">↵</kbd> to select
          </span>
          <span className="command-footer-hint">
            <kbd className="command-mini-kbd">esc</kbd> to close
          </span>
        </div>
      </div>
    </div>
  );
}
