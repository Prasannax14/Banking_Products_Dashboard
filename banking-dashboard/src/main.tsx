import { createRoot } from "react-dom/client";
import App from "./App.js";
import "./styles.css";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Failed to find root element #root");
}

createRoot(rootEl).render(<App />);
