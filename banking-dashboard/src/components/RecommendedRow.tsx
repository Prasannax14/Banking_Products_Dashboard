import type { JSX } from "react";
import type { Product } from "../domain/types.js";
import type { RecommendedProducts } from "../utils/recommend.js";
import { IconSparkle, IconSparkles, IconArrowRight, IconAlertTriangle } from "./icons.js";

export interface RecommendedRowProps {
  recommendations: RecommendedProducts | null;
  products: Product[];
  userName?: string;
  onSelectProduct: (product: Product) => void;
  categoryLabels?: Record<string, string>;
}

export default function RecommendedRow({
  recommendations,
  products,
  userName,
  onSelectProduct,
  categoryLabels,
}: RecommendedRowProps): JSX.Element {
  const items = recommendations || [];
  const notice = recommendations?.notice;

  if (items.length === 0 && !notice) {
    return (
      <section className="recommendations-section modern-rec-strip" aria-labelledby="rec-heading">
        <h2 id="rec-heading" className="rec-section-title">
          Recommended for {userName}
        </h2>
        <p className="rec-empty-note">No tailored recommendations right now.</p>
      </section>
    );
  }

  // Lookup full product objects
  const recProducts = items
    .map((rec) => {
      const prod = products.find((p) => p.id === rec.productId);
      if (!prod) return null;
      return { ...prod, reason: rec.reason };
    })
    .filter((p): p is Product & { reason: string } => p !== null && Boolean(p.id));

  return (
    <section className="recommendations-section modern-rec-strip" aria-labelledby="rec-heading">
      <div className="rec-header">
        <div className="rec-badge-pill" aria-hidden="true">
          <IconSparkles size={14} className="rec-badge-icon" />
          <span>Curated for you</span>
        </div>
        <h2 id="rec-heading" className="rec-section-title">
          Recommended for {userName}
        </h2>
      </div>

      {notice && (
        <div className="rec-kyc-notice" role="alert">
          <IconAlertTriangle size={16} className="kyc-notice-icon" />
          <span>{notice}</span>
        </div>
      )}

      {recProducts.length > 0 ? (
        <div className="rec-scroll-container">
          <div className="rec-grid modern-rec-grid">
            {recProducts.map((p) => {
              const catLabel = categoryLabels?.[p.category] || p.category;
              return (
                <button
                  key={p.id}
                  type="button"
                  className="rec-card modern-rec-card"
                  onClick={() => onSelectProduct(p)}
                  aria-label={`Recommended: ${p.name}, ${p.reason}. View details.`}
                >
                  <div className="rec-card-top">
                    <span className="rec-category-chip">{catLabel}</span>
                    {p.sortRate != null && (
                      <span className="rec-rate-pill">{p.sortRate.toFixed(2)}% p.a.</span>
                    )}
                  </div>
                  <h3 className="rec-title">{p.name}</h3>
                  <div className="rec-reason-row">
                    <IconSparkle size={14} className="rec-sparkle-inline" />
                    <p className="rec-reason">{p.reason}</p>
                  </div>
                  <span className="rec-action-link" aria-hidden="true">
                    <span>View details</span>
                    <IconArrowRight size={14} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="rec-empty-note">No recommendations right now.</p>
      )}
    </section>
  );
}
