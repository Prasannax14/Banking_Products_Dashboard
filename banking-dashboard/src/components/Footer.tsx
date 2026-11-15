import type { JSX } from "react";
import Logo from "./Logo.js";

export default function Footer(): JSX.Element {
  return (
    <footer className="dashboard-global-footer wrap">
      <div className="footer-inner">
        <div className="footer-brand-disclaimer">
          <div className="footer-brand-row">
            <Logo />
            <span className="footer-brand-name">Prasanna Bank</span>
            <span className="footer-version-tag">v2.4.0</span>
          </div>
          <p className="footer-disclaimer-text">
            All figures, account numbers, transactions, and customer profiles depicted are strictly fictional for demonstration purposes. Not actual financial advice.
          </p>
        </div>
        <div className="footer-links-row">
          <a
            href="https://github.com/prsn-v/banking-products-dashboard"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-link"
          >
            GitHub Repository
          </a>
          <span className="footer-divider" aria-hidden="true">•</span>
          <span className="footer-copy">© 2026 Prasanna Financial Dashboard Demo</span>
        </div>
      </div>
    </footer>
  );
}
