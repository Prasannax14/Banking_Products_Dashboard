import { useMemo, useState } from 'react';
import { DialogSheet } from '../components/DialogSheet';
import type { Product } from '../domain/types';
import { DEMO_USERS } from '../domain/users';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  onSelect: () => void;
}

interface CommandPaletteDialogProps {
  products: Product[];
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
  onSwitchUser: (id: string) => void;
  onOpenAction: (modal: string) => void;
}

export default function CommandPaletteDialog({
  products,
  onClose,
  onSelectProduct,
  onSwitchUser,
  onOpenAction,
}: CommandPaletteDialogProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const items: CommandItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all: CommandItem[] = [
      { id: 'act-transfer', label: 'Transfer funds', group: 'Actions', onSelect: () => onOpenAction('transfer') },
      { id: 'act-apply', label: 'Apply for a loan', group: 'Actions', onSelect: () => onOpenAction('apply') },
      { id: 'act-sim', label: 'Open Credit Score Simulator', group: 'Actions', onSelect: () => onOpenAction('simulator') },
      { id: 'act-stmt', label: 'View Statement & CSV', group: 'Actions', onSelect: () => onOpenAction('statement') },
      ...products.map((p) => ({
        id: `prod-${p.id}`,
        label: p.name,
        group: 'Products',
        onSelect: () => onSelectProduct(p),
      })),
      ...DEMO_USERS.map((u) => ({
        id: `user-${u.id}`,
        label: `Switch to ${u.name} (${u.city})`,
        group: 'Customers',
        onSelect: () => {
          onSwitchUser(u.id);
          onClose();
        },
      })),
    ];
    if (!q) return all.slice(0, 12);
    return all.filter((item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)).slice(0, 12);
  }, [query, products, onOpenAction, onSelectProduct, onSwitchUser]);

  return (
    <DialogSheet open onClose={onClose} title="Command Palette">
      <input
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls="cmd-listbox"
        aria-activedescendant={items[activeIdx]?.id}
        className="field-input"
        placeholder="Type a product, customer, or action…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIdx(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIdx((i) => Math.min(items.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIdx((i) => Math.max(0, i - 1));
          } else if (e.key === 'Enter' && items[activeIdx]) {
            e.preventDefault();
            items[activeIdx].onSelect();
          }
        }}
      />

      <div id="cmd-listbox" role="listbox" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {items.length === 0 ? (
          <p className="menu-profile-meta">No matching commands.</p>
        ) : (
          items.map((item, idx) => (
            <button
              key={item.id}
              id={item.id}
              type="button"
              role="option"
              aria-selected={idx === activeIdx}
              className="menu-item"
              onClick={() => {
                item.onSelect();
              }}
            >
              <span>{item.label}</span>
              <span className="status-pill pill-neutral">{item.group}</span>
            </button>
          ))
        )}
      </div>
    </DialogSheet>
  );
}
