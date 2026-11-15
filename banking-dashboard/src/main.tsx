import { createRoot } from "react-dom/client";
import App from "./App.js";
import ErrorBoundary from "./components/ErrorBoundary.js";
import { initSentry } from "./utils/sentry.js";
import "./styles/tokens.css";
import "./styles.css";

// Initialize Sentry error monitoring (optional, only if VITE_SENTRY_DSN is set)
initSentry();

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Failed to find root element #root");
}

createRoot(rootEl).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
