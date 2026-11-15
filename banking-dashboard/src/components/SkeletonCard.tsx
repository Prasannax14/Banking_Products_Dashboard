import type { JSX } from "react";

export default function SkeletonCard(): JSX.Element {
  return (
    <article className="card modern-product-card skeleton-card" aria-hidden="true">
      <header className="card-head modern-card-header">
        <div className="category-tile-group">
          <div className="skeleton-line skeleton-icon-tile" />
          <div className="skeleton-line skeleton-tag" />
        </div>
        <div className="skeleton-line skeleton-status" />
      </header>

      <div className="skeleton-line skeleton-title" />

      <div className="modern-card-metrics">
        <div className="skeleton-line skeleton-large-val" />
        <div className="skeleton-line skeleton-label" />
      </div>

      <div className="skeleton-line skeleton-secondary-line" />

      <div className="card-footer-cta-row">
        <div className="skeleton-line skeleton-cta-btn" />
      </div>
    </article>
  );
}
