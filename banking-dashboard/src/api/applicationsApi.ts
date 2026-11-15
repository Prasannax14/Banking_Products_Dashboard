import {
  isLoanApplication,
  isLoanApplicationArray,
  type LoanApplication,
  type User,
} from "../domain/types.js";

export interface CreateApplicationPayload {
  productId: string;
  amount: number;
  tenureMonths: number;
  purpose?: string;
  employerName?: string;
  uploadedDocuments?: string[];
  idempotencyKey?: string;
}

export interface ApplicationResponse {
  ok: boolean;
  application: LoanApplication;
  idempotent?: boolean;
}

/**
 * Fetch all loan applications for current session user.
 */
export async function fetchApplications(): Promise<LoanApplication[]> {
  try {
    const res = await fetch("/api/applications", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    if (!isLoanApplicationArray(data)) {
      return [];
    }
    return data;
  } catch (_err) {
    return [];
  }
}

/**
 * Submit loan application to server with server-side underwriting.
 */
export async function submitLoanApplication(
  payload: CreateApplicationPayload
): Promise<LoanApplication> {
  const key = payload.idempotencyKey || `idem-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  const res = await fetch("/api/applications", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (!res.ok) {
    const errorMsg = data?.error || `Application submission failed (${res.status})`;
    const detail = data?.reason || data?.failingCheck?.detail || "";
    throw new Error(detail ? `${errorMsg}: ${detail}` : errorMsg);
  }

  if (!isLoanApplication(data.application)) {
    throw new Error("Invalid application response schema returned from server.");
  }

  return data.application;
}

/**
 * Fast-forward demo application through the review and approval stages.
 */
export async function advanceLoanApplication(
  applicationId: string
): Promise<{ application: LoanApplication; user?: User }> {
  const res = await fetch("/api/applications/advance", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ applicationId }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Failed to advance application (${res.status})`);
  }

  const data = (await res.json()) as {
    ok: boolean;
    application: LoanApplication;
    user?: User;
  };
  return data;
}
