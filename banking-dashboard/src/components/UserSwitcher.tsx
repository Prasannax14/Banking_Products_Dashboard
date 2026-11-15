// UserSwitcher: shows an initials avatar + name chip in the masthead.
// Clicking or focusing the chip toggles the profile popover / bottom sheet.
// Hover on non-touch also opens it. Esc closes it.
import { useEffect, useRef, useState, type JSX } from "react";
import UserProfileCard from "./UserProfileCard.js";
import type { User } from "../domain/types.js";

function initials(name: string): string {
  return name ? (name.charAt(0)?.toUpperCase() ?? "") : "";
}

export interface UserSwitcherProps {
  users: User[];
  selectedUser: User | null;
  onSelect: (user: User) => void;
}

export default function UserSwitcher({ users, selectedUser, onSelect }: UserSwitcherProps): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const chipRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close on Esc anywhere, return focus to chip
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        chipRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !chipRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  function handleMouseEnter() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(true), 120);
  }

  function handleMouseLeave(e: React.MouseEvent<HTMLButtonElement>) {
    const related = e.relatedTarget as Node;
    if (popoverRef.current?.contains(related)) return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(false), 200);
  }

  function handlePopoverMouseEnter() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
  }

  function handlePopoverMouseLeave() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setOpen(false), 200);
  }

  const handleClose = () => {
    setOpen(false);
    chipRef.current?.focus();
  };

  if (!selectedUser) return null;

  return (
    <div className="user-switcher">
      {/* Chip */}
      <button
        ref={chipRef}
        type="button"
        className="user-chip"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={"Switch user, currently " + selectedUser.name}
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={(e) => {
          if (!popoverRef.current?.contains(e.relatedTarget as Node)) {
            setTimeout(() => setOpen(false), 150);
          }
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <span className="user-avatar" aria-hidden="true">
          {initials(selectedUser.name)}
        </span>
        <span className="user-chip-name">{selectedUser.name}</span>
        <svg
          className={"user-chip-chevron" + (open ? " open" : "")}
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          aria-hidden="true"
        >
          <path d="M3 5l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Switcher native select */}
      <label className="visually-hidden" htmlFor="user-select">
        Switch user
      </label>
      <select
        id="user-select"
        className="user-select"
        value={selectedUser.id}
        onChange={(e) => {
          const u = users.find((usr) => usr.id === e.target.value);
          if (u) onSelect(u);
        }}
      >
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>

      {/* Profile card popover / bottom sheet */}
      {open && (
        <>
          <div
            className="profile-backdrop"
            onClick={handleClose}
            aria-hidden="true"
          />
          <UserProfileCard
            ref={popoverRef}
            user={selectedUser}
            onClose={handleClose}
            onMouseEnter={handlePopoverMouseEnter}
            onMouseLeave={handlePopoverMouseLeave}
          />
        </>
      )}
    </div>
  );
}
