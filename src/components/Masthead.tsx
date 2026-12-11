import { useEffect, useRef, useState } from 'react';
import type { DemoUser, UserRole } from '../domain/types';
import type { LangCode } from '../domain/urlState';
import { DEMO_USERS } from '../domain/users';
import { t } from '../i18n/translations';
import { BellIcon, BrandLogo, ChevronDownIcon, SearchIcon } from './Icons';

export type ThemePref = 'light' | 'dark' | 'system';

interface MastheadProps {
  user: DemoUser | null;
  role: UserRole | null;
  duesCount: number;
  lang: LangCode;
  theme: ThemePref;
  onOpenCommand: () => void;
  onOpenDues: () => void;
  onSwitchUser: (userId: string) => void;
  onChangeLang: (lang: LangCode) => void;
  onChangeTheme: (theme: ThemePref) => void;
  onCopyLink: () => void;
  onResetDemo: () => void;
  onSignOut: () => void;
}

export function Masthead({
  user,
  role,
  duesCount,
  lang,
  theme,
  onOpenCommand,
  onOpenDues,
  onSwitchUser,
  onChangeLang,
  onChangeTheme,
  onCopyLink,
  onResetDemo,
  onSignOut,
}: MastheadProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const firstItem = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"], [role="menuitemradio"], button');
    firstItem?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(
          menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]') ?? []
        );
        if (items.length === 0) return;
        const idx = items.indexOf(document.activeElement as HTMLElement);
        const nextIdx =
          e.key === 'ArrowDown'
            ? (idx + 1) % items.length
            : (idx - 1 + items.length) % items.length;
        e.preventDefault();
        items[nextIdx]?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const displayName = role === 'staff' ? 'Staff' : user?.name ?? 'Guest';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <>
      <header className="masthead">
        <div className="container masthead-inner">
          <a href="/" className="brand-link" aria-label={t(lang, 'brand')}>
            <BrandLogo />
            <span>{t(lang, 'brand')}</span>
          </a>

          <div className="masthead-center">
            <button
              type="button"
              className="command-pill"
              onClick={onOpenCommand}
              aria-label="Open command palette"
            >
              <span className="command-pill-left">
                <SearchIcon size={16} />
                <span>{t(lang, 'searchPlaceholder')}</span>
              </span>
              <span className="kbd-hint">Ctrl K</span>
            </button>
          </div>

          <div className="masthead-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenDues}
              aria-label={`Upcoming dues (${duesCount})`}
              disabled={role !== 'customer'}
            >
              <BellIcon />
              {duesCount > 0 ? <span className="bell-badge">{duesCount}</span> : null}
            </button>

            <button
              ref={triggerRef}
              type="button"
              className="account-trigger"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`Account menu (${displayName})`}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <span className="avatar-ring" aria-hidden="true">
                {initial}
              </span>
              <span className="account-trigger-name">{displayName}</span>
              <ChevronDownIcon className="account-trigger-chevron" />
            </button>
          </div>
        </div>
      </header>

      {menuOpen ? (
        <div
          className="menu-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMenuOpen(false);
              triggerRef.current?.focus();
            }
          }}
        >
          <div ref={menuRef} className="account-menu" role="menu" aria-label="Account menu">
            <div className="menu-profile">
              <div className="menu-profile-name">
                {role === 'staff' ? 'Staff (demo)' : user?.name ?? 'Signed out'}
              </div>
              {user && role === 'customer' ? (
                <div className="menu-profile-meta">
                  PAN {user.maskedPan} · KYC {user.kyc} · {user.city}
                </div>
              ) : (
                <div className="menu-profile-meta">Read-only staff overview</div>
              )}
            </div>

            <div className="menu-section-label">{t(lang, 'switchCustomer')}</div>
            {DEMO_USERS.map((u) => (
              <button
                key={u.id}
                type="button"
                role="menuitemradio"
                aria-checked={role === 'customer' && user?.id === u.id}
                className="menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  onSwitchUser(u.id);
                }}
              >
                <span>
                  {u.name} ({u.city})
                </span>
                <span className="menu-profile-meta">{u.kyc === 'Pending' ? 'KYC Pending' : u.employment}</span>
              </button>
            ))}

            <button
              type="button"
              role="menuitemradio"
              aria-checked={role === 'staff'}
              className="menu-item"
              onClick={() => {
                setMenuOpen(false);
                onSwitchUser('staff');
              }}
            >
              <span>{t(lang, 'staffView')}</span>
            </button>

            <div className="menu-section-label">Language</div>
            <div className="menu-pill-row">
              {(['en', 'ta', 'hi'] as LangCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  className="menu-chip"
                  aria-pressed={lang === code}
                  onClick={() => onChangeLang(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="menu-section-label">Theme</div>
            <div className="menu-pill-row">
              {(['light', 'dark', 'system'] as ThemePref[]).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  className="menu-chip"
                  aria-pressed={theme === pref}
                  onClick={() => onChangeTheme(pref)}
                >
                  {pref.charAt(0).toUpperCase() + pref.slice(1)}
                </button>
              ))}
            </div>

            <div className="menu-section-label">Actions</div>
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                setMenuOpen(false);
                onCopyLink();
              }}
            >
              <span>{t(lang, 'copyLink')}</span>
            </button>
            {role === 'customer' ? (
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  onResetDemo();
                }}
              >
                <span>{t(lang, 'resetDemo')}</span>
              </button>
            ) : null}
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                setMenuOpen(false);
                onSignOut();
              }}
            >
              <span>{t(lang, 'signOut')}</span>
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
