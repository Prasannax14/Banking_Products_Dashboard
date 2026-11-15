import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TransactionsSection from "./TransactionsSection.js";
import NetWorthCard from "./NetWorthCard.js";
import ScoreSimulatorModal from "./ScoreSimulatorModal.js";
import usersJson from "../../public/api/users.json";
import productsJson from "../../public/api/products.json";
import type { User, Product } from "../domain/types.js";
import { generateSeedTransactions } from "../server/seedData.js";
import { calculateNetWorth } from "../utils/scoreSim.js";

const users = usersJson as User[];
const products = productsJson.products as Product[];

describe("Phase 14 Components", () => {
  const gowtham = users.find((u) => u.id === "u-001")!;
  const txs = generateSeedTransactions(gowtham);

  it("renders TransactionsSection with insights cards, charts, and ledger table", () => {
    render(
      <TransactionsSection
        transactions={txs}
        user={gowtham}
        onOpenScoreSim={vi.fn()}
      />
    );

    // Section title
    expect(screen.getByText("Spending Insights & Transactions")).toBeInTheDocument();

    // Insights Cards
    expect(screen.getByText("This Month vs Last Month")).toBeInTheDocument();
    expect(screen.getByText("Debits by Category")).toBeInTheDocument();
    expect(screen.getByText("6-Month Inflows vs Outflows")).toBeInTheDocument();

    // Search and filters
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export.*transactions as CSV file/i })).toBeInTheDocument();

    // Table rows rendered
    const rows = screen.getAllByRole("row");
    expect(rows.length).toBeGreaterThan(5);
  });

  it("filters transactions by search query", async () => {
    const user = userEvent.setup();
    render(
      <TransactionsSection
        transactions={txs}
        user={gowtham}
        onOpenScoreSim={vi.fn()}
      />
    );

    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Salary");

    // All visible transaction description rows should match salary
    const salaryDescriptions = screen.getAllByText(/Salary Credit/i);
    expect(salaryDescriptions.length).toBeGreaterThanOrEqual(1);
  });

  it("renders NetWorthCard with total assets, liabilities, and formula", () => {
    const nwSummary = calculateNetWorth(gowtham, products);
    render(
      <NetWorthCard
        summary={nwSummary}
        onOpenScoreSim={vi.fn()}
      />
    );

    expect(screen.getByText("Estimated Net Worth")).toBeInTheDocument();
    expect(screen.getByText(/Assets −.*Debt/i)).toBeInTheDocument();
    expect(screen.getByText("Total Assets")).toBeInTheDocument();
    expect(screen.getByText("Total Liabilities")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("renders ScoreSimulatorModal and allows debt paydown simulation", () => {
    const handleClose = vi.fn();
    render(
      <ScoreSimulatorModal
        user={gowtham}
        products={products}
        isOpen={true}
        onClose={handleClose}
      />
    );

    expect(screen.getByText("Credit Score Simulator")).toBeInTheDocument();
    expect(screen.getByText(/Illustrative model only/i)).toBeInTheDocument();

    // Current and projected scores
    expect(screen.getByText("Current Score")).toBeInTheDocument();
    expect(screen.getByText("Projected Score")).toBeInTheDocument();

    // Sliders
    const sliders = screen.getAllByRole("slider");
    expect(sliders.length).toBe(2);

    // Close button
    const closeBtn = screen.getByRole("button", { name: /close credit score simulator/i });
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});

