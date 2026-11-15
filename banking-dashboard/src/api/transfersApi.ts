import type { Beneficiary, FundTransfer } from "../domain/types.js";
import { getSeedBeneficiaries } from "../server/seedData.js";

/**
 * Fetch beneficiaries for active session user.
 */
export async function fetchBeneficiaries(fallbackUserId?: string): Promise<Beneficiary[]> {
  try {
    const res = await fetch("/api/beneficiaries", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      return (await res.json()) as Beneficiary[];
    }
  } catch (_err) {
    // Fallback
  }

  if (fallbackUserId) {
    return getSeedBeneficiaries(fallbackUserId);
  }
  return [];
}

/**
 * Add a new beneficiary.
 */
export async function createBeneficiary(data: {
  name: string;
  accountNumber: string;
  ifsc: string;
  bankName?: string;
}): Promise<Beneficiary> {
  const res = await fetch("/api/beneficiaries", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || `Failed to add beneficiary (${res.status})`);
  }

  return (await res.json()) as Beneficiary;
}

/**
 * Fetch past transfers.
 */
export async function fetchTransfers(): Promise<FundTransfer[]> {
  try {
    const res = await fetch("/api/transfers", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      return (await res.json()) as FundTransfer[];
    }
  } catch (_err) {
    // Fallback
  }
  return [];
}

/**
 * Execute a transfer in a DB transaction with idempotency and rate limiting.
 */
export async function submitTransfer(data: {
  beneficiaryName: string;
  accountNumber: string;
  ifsc: string;
  amount: number;
  remark?: string;
  idempotencyKey?: string;
}): Promise<{ transfer: FundTransfer; updatedBalance: number }> {
  const idemKey =
    data.idempotencyKey ||
    `idem-trf-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  const res = await fetch("/api/transfers", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "Idempotency-Key": idemKey,
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || `Transfer failed with status ${res.status}`);
  }

  return (await res.json()) as { transfer: FundTransfer; updatedBalance: number };
}

