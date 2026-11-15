import { useEffect, useRef, type JSX } from "react";
import type { Category } from "../domain/types.js";

interface CategoryTabsProps {
  categories: Category[];
  counts: Record<string, number>;
  active: string;
  onChange: (id: string) => void;
}

export default function CategoryTabs({
  categories,
  counts,
  active,
  onChange,
}: CategoryTabsProps): JSX.Element {
  const tabs = [{ id: "all", label: "All" }, ...categories];
  const activeTabRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  }, [active]);

  return (
    <div className="tabs-scroll-mask-wrap">
      <div
        className="tabs modern-segmented-control"
        role="tablist"
        aria-label="Filter by product category"
      >
        {tabs.map((t) => {
          const isActive = active === t.id;
          return (
            <button
              key={t.id}
              ref={isActive ? activeTabRef : null}
              type="button"
              role="tab"
              className={"tab modern-tab-pill" + (isActive ? " active" : "")}
              aria-selected={isActive}
              onClick={() => onChange(t.id)}
            >
              <span className="tab-text-label">{t.label}</span>
              <span className="tab-count">{counts[t.id] ?? 0}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
