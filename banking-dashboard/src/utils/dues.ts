/**
 * Pure dues extraction and severity categorization logic.
 * Zero external dependencies.
 */

import type { User, Product } from "../domain/types.js";

export type DueSeverity = "overdue" | "urgent" | "soon" | "upcoming";
export type DueType = "loan_emi" | "credit_card" | "utility";

export interface DueItem {
  id: string;
  productId: string;
  productName: string;
  category: string;
  amount: number;
  dueDate: string; // ISO format YYYY-MM-DD
  formattedDueDate: string;
  daysUntilDue: number;
  severity: DueSeverity;
  type: DueType;
  minimumDue?: number;
}

/**
 * Month name abbreviations mapping.
 */
const MONTH_MAP: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

/**
 * Parse date strings like "05 Nov 2026" or "12 Nov 2026" or "2026-11-05" into ISO YYYY-MM-DD.
 */
export function parseDateToIso(rawDate: string): string | null {
  const trimmed = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // Parse "DD Mon YYYY" (e.g., "05 Nov 2026")
  const match = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);
  if (match && match[1] && match[2] && match[3]) {
    const day = match[1].padStart(2, "0");
    const monthStr = match[2].toLowerCase();
    const month = MONTH_MAP[monthStr];
    const year = match[3];
    if (month) {
      return `${year}-${month}-${day}`;
    }
  }

  return null;
}

/**
 * Resolve deterministic "today" date:
 * 1. Read optional ?today=YYYY-MM-DD from URL query string if provided.
 * 2. Otherwise default to current system date (or fallback).
 */
export function getToday(searchQuery?: string): string {
  if (searchQuery) {
    const params = new URLSearchParams(searchQuery);
    const customToday = params.get("today");
    if (customToday && /^\d{4}-\d{2}-\d{2}$/.test(customToday)) {
      return customToday;
    }
  }

  // If running in browser and window.location is defined
  if (typeof window !== "undefined" && window.location?.search) {
    const params = new URLSearchParams(window.location.search);
    const customToday = params.get("today");
    if (customToday && /^\d{4}-\d{2}-\d{2}$/.test(customToday)) {
      return customToday;
    }
  }

  // Default to today in UTC YYYY-MM-DD
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Calculate difference in calendar days between dueDate and todayDate (both YYYY-MM-DD).
 */
export function calculateDaysUntilDue(dueDateIso: string, todayIso: string): number {
  const [dY, dM, dD] = dueDateIso.split("-").map(Number);
  const [tY, tM, tD] = todayIso.split("-").map(Number);

  if (!dY || !dM || !dD || !tY || !tM || !tD) return 0;

  const dueUtc = Date.UTC(dY, dM - 1, dD);
  const todayUtc = Date.UTC(tY, tM - 1, tD);

  return Math.round((dueUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

/**
 * Classify due severity based on days remaining:
 * - overdue (< 0 days)
 * - urgent (0-3 days)
 * - soon (4-7 days)
 * - upcoming (> 7 days)
 */
export function getSeverity(daysUntilDue: number): DueSeverity {
  if (daysUntilDue < 0) return "overdue";
  if (daysUntilDue <= 3) return "urgent";
  if (daysUntilDue <= 7) return "soon";
  return "upcoming";
}

/**
 * Extract and sort all upcoming/overdue financial dues for a given user.
 */
export function extractDues(
  user: User,
  products: Product[],
  todayIsoString: string = "2026-11-01"
): DueItem[] {
  const dues: DueItem[] = [];
  const holdings = user.holdings || {};

  for (const product of products) {
    const holdingStatus = holdings[product.id];
    if (holdingStatus !== "Active") continue;

    // 1. Active Loans
    if (product.category === "loan") {
      let rawDueDate: string | null = null;
      let emiAmount = 0;

      // Extract next due date from activeMetrics or metrics
      const activeMetrics = product.activeMetrics || product.metrics || [];
      const dueDateMetric = activeMetrics.find((m) =>
        /due\s*date/i.test(m.label)
      );

      if (dueDateMetric) {
        rawDueDate = dueDateMetric.value;
      }

      // Default fallback dates for demo active loans
      if (!rawDueDate) {
        if (product.id === "ln-001") rawDueDate = "05 Nov 2026";
        else if (product.id === "ln-003") rawDueDate = "10 Nov 2026";
        else rawDueDate = "08 Nov 2026";
      }

      // Extract EMI amount: use user.existingEmi or product's metric
      if (product.id === "ln-001") {
        emiAmount = 21430; // 10% of monthly income approx
      } else if (product.id === "ln-003") {
        emiAmount = 14200;
      } else {
        emiAmount = Math.round((user.existingEmi || 25000) / 2);
      }

      const isoDate = parseDateToIso(rawDueDate);
      if (isoDate) {
        const days = calculateDaysUntilDue(isoDate, todayIsoString);
        dues.push({
          id: `due-${product.id}`,
          productId: product.id,
          productName: product.name,
          category: product.category,
          amount: emiAmount,
          dueDate: isoDate,
          formattedDueDate: rawDueDate,
          daysUntilDue: days,
          severity: getSeverity(days),
          type: "loan_emi",
        });
      }
    }

    // 2. Active Credit Cards
    if (product.category === "credit-card") {
      let rawDueDate: string | null = null;
      const allMetrics = [...product.metrics, ...(product.details || [])];
      const dueDateMetric = allMetrics.find((m) =>
        /due\s*date/i.test(m.label)
      );
      if (dueDateMetric) {
        rawDueDate = dueDateMetric.value;
      }

      if (!rawDueDate) {
        rawDueDate = "12 Nov 2026";
      }

      const isoDate = parseDateToIso(rawDueDate);
      if (isoDate) {
        const days = calculateDaysUntilDue(isoDate, todayIsoString);
        const cardBalance = user.accounts?.creditUsed ?? 150000;
        const minDue = Math.max(500, Math.round(cardBalance * 0.05));

        dues.push({
          id: `due-${product.id}`,
          productId: product.id,
          productName: product.name,
          category: product.category,
          amount: cardBalance,
          minimumDue: minDue,
          dueDate: isoDate,
          formattedDueDate: rawDueDate,
          daysUntilDue: days,
          severity: getSeverity(days),
          type: "credit_card",
        });
      }
    }
  }

  // Sort order: overdue items first (sorted by dueDate ascending), then all others by dueDate ascending
  dues.sort((a, b) => {
    if (a.severity === "overdue" && b.severity !== "overdue") return -1;
    if (b.severity === "overdue" && a.severity !== "overdue") return 1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  return dues;
}
