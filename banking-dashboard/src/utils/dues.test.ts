import { describe, it, expect } from "vitest";
import {
  extractDues,
  getToday,
  parseDateToIso,
  calculateDaysUntilDue,
  getSeverity,
} from "./dues.js";
import type { User, Product } from "../domain/types.js";

const mockProducts: Product[] = [
  {
    id: "ln-001",
    name: "Home Loan",
    category: "loan",
    status: "Available",
    metrics: [{ label: "Interest rate", value: "8.5%" }],
    activeMetrics: [
      { label: "Outstanding balance", value: "₹21,43,000" },
      { label: "Next due date", value: "05 Nov 2026" },
    ],
    details: [],
    ctaLabel: "Apply",
  },
  {
    id: "ln-003",
    name: "Auto Loan",
    category: "loan",
    status: "Available",
    metrics: [],
    activeMetrics: [
      { label: "Outstanding balance", value: "₹14,20,000" },
      { label: "Next due date", value: "10 Nov 2026" },
    ],
    details: [],
    ctaLabel: "Apply",
  },
  {
    id: "cc-001",
    name: "Everyday Card",
    category: "credit-card",
    status: "Available",
    metrics: [{ label: "Next due date", value: "12 Nov 2026" }],
    details: [],
    ctaLabel: "Apply",
  },
  {
    id: "sav-001",
    name: "Everyday Savings",
    category: "savings",
    status: "Available",
    metrics: [],
    details: [],
    ctaLabel: "Apply",
  },
];

const mockGowtham: User = {
  id: "u-001",
  name: "Gowtham",
  age: 32,
  city: "Chennai",
  employment: "Salaried",
  monthlyIncome: 150000,
  creditScore: 790,
  existingEmi: 70000,
  kyc: "Verified",
  maskedPan: "XXXXX1234X",
  customerSinceYears: 6,
  holdings: {
    "sav-001": "Active",
    "cc-001": "Active",
    "ln-001": "Active",
    "ln-003": "Active",
  },
  accounts: {
    availableBalance: 485000,
    creditUsed: 150000,
  },
};

describe("Phase 13: Pure Dues & Timeline Logic", () => {
  it("parses dates correctly to ISO format YYYY-MM-DD", () => {
    expect(parseDateToIso("05 Nov 2026")).toBe("2026-11-05");
    expect(parseDateToIso("12 Nov 2026")).toBe("2026-11-12");
    expect(parseDateToIso("2026-11-05")).toBe("2026-11-05");
    expect(parseDateToIso("invalid date")).toBeNull();
  });

  it("calculates days difference between due date and reference today", () => {
    expect(calculateDaysUntilDue("2026-11-05", "2026-11-01")).toBe(4);
    expect(calculateDaysUntilDue("2026-11-01", "2026-11-05")).toBe(-4);
    expect(calculateDaysUntilDue("2026-11-01", "2026-11-01")).toBe(0);
  });

  it("classifies severity based on days until due", () => {
    expect(getSeverity(-2)).toBe("overdue");
    expect(getSeverity(0)).toBe("urgent");
    expect(getSeverity(3)).toBe("urgent");
    expect(getSeverity(4)).toBe("soon");
    expect(getSeverity(7)).toBe("soon");
    expect(getSeverity(8)).toBe("upcoming");
    expect(getSeverity(30)).toBe("upcoming");
  });

  it("extracts and correctly categorizes Gowtham's dues on 2026-11-01", () => {
    const dues = extractDues(mockGowtham, mockProducts, "2026-11-01");

    expect(dues.length).toBe(3); // ln-001, ln-003, cc-001

    // ln-001 due 2026-11-05 (4 days -> soon)
    const homeLoanDue = dues.find((d) => d.productId === "ln-001")!;
    expect(homeLoanDue).toBeDefined();
    expect(homeLoanDue.daysUntilDue).toBe(4);
    expect(homeLoanDue.severity).toBe("soon");
    expect(homeLoanDue.amount).toBe(21430);

    // ln-003 due 2026-11-10 (9 days -> upcoming)
    const autoLoanDue = dues.find((d) => d.productId === "ln-003")!;
    expect(autoLoanDue).toBeDefined();
    expect(autoLoanDue.daysUntilDue).toBe(9);
    expect(autoLoanDue.severity).toBe("upcoming");

    // cc-001 due 2026-11-12 (11 days -> upcoming)
    const cardDue = dues.find((d) => d.productId === "cc-001")!;
    expect(cardDue).toBeDefined();
    expect(cardDue.amount).toBe(150000);
    expect(cardDue.minimumDue).toBe(7500); // 5% of 150000
    expect(cardDue.severity).toBe("upcoming");
  });

  it("places overdue items strictly first in the sorting order", () => {
    // If today is 2026-11-06:
    // ln-001 (due Nov 05) is OVERDUE (-1 day)
    // ln-003 (due Nov 10) is SOON (4 days)
    // cc-001 (due Nov 12) is SOON (6 days)
    const dues = extractDues(mockGowtham, mockProducts, "2026-11-06");

    expect(dues.length).toBe(3);
    expect(dues[0]!.productId).toBe("ln-001");
    expect(dues[0]!.severity).toBe("overdue");
    expect(dues[0]!.daysUntilDue).toBe(-1);

    expect(dues[1]!.productId).toBe("ln-003");
    expect(dues[1]!.severity).toBe("soon");

    expect(dues[2]!.productId).toBe("cc-001");
    expect(dues[2]!.severity).toBe("soon");
  });

  it("classifies 0-3 days as urgent", () => {
    // Today is 2026-11-03: ln-001 due Nov 05 has 2 days remaining -> URGENT
    const dues = extractDues(mockGowtham, mockProducts, "2026-11-03");
    const homeLoan = dues.find((d) => d.productId === "ln-001")!;
    expect(homeLoan.severity).toBe("urgent");
    expect(homeLoan.daysUntilDue).toBe(2);
  });

  it("allows URL parameter ?today=YYYY-MM-DD to override today's date", () => {
    expect(getToday("?today=2026-12-25")).toBe("2026-12-25");
    expect(getToday("?today=2026-05-10&user=u-001")).toBe("2026-05-10");
    // Invalid falls back to standard regex or format
    const fallback = getToday("?today=invalid-date");
    expect(fallback).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
