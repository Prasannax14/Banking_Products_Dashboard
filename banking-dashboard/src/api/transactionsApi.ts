import type { Transaction, User } from "../domain/types.js";
import { isTransactionArray } from "../domain/types.js";
import { generateSeedTransactions } from "../server/seedData.js";

/**
 * Fetch transactions for the active session user.
 * Falls back to deterministic client-side generation when offline / static mode.
 */
export async function fetchTransactions(fallbackUser?: User): Promise<Transaction[]> {
  try {
    const res = await fetch("/api/transactions", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });

    if (res.ok) {
      const data = (await res.json()) as unknown;
      if (isTransactionArray(data)) {
        return data;
      }
    }
  } catch (_err) {
    // Network or static fallback
  }

  // Client-side fallback if user provided
  if (fallbackUser) {
    const seed = generateSeedTransactions(fallbackUser);
    return seed.sort(
      (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
    );
  }

  return [];
}

