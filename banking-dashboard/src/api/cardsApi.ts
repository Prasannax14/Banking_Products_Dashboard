import type { CardSettings } from "../domain/types.js";

/**
 * Fetch card security settings for the active session user.
 */
export async function fetchCardSettings(): Promise<CardSettings> {
  try {
    const res = await fetch("/api/cards/settings", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      return (await res.json()) as CardSettings;
    }
  } catch (_err) {
    // Fallback
  }

  return {
    userId: "",
    isFrozen: false,
    internationalAllowed: false,
    transactionLimit: 50000,
  };
}

/**
 * Update card settings.
 */
export async function updateCardSettings(
  updates: Partial<CardSettings>
): Promise<CardSettings> {
  const res = await fetch("/api/cards/settings", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(updates),
  });

  if (!res.ok) {
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || `Failed to update card settings (${res.status})`);
  }

  return (await res.json()) as CardSettings;
}

