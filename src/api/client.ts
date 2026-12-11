import type { LoanEligibilityResult } from '../domain/eligibility';
import type { DueItem } from '../domain/dues';
import type { RecommendationOutput } from '../domain/recommend';
import type { UserSummary } from '../domain/summary';
import type {
  Beneficiary,
  CardSettings,
  DemoUser,
  LedgerTransaction,
  LoanApplication,
  Product,
  UserRole,
} from '../domain/types';

export interface HealthPayload {
  ok: boolean;
  mode: 'database' | 'memory';
  missingEnv: string[];
  version: string;
}

export interface SessionPayload {
  authenticated: boolean;
  userId: string | null;
  role: UserRole | null;
  exp: number | null;
}

export interface SummaryResponse {
  user: DemoUser;
  summary: UserSummary;
  dues: DueItem[];
  recommendations: RecommendationOutput;
  eligibility: Record<string, LoanEligibilityResult>;
  applications: LoanApplication[];
}

export interface StaffCustomerOverview {
  id: string;
  name: string;
  city: string;
  employment: string;
  kyc: string;
  creditScore: number | null;
  summary: UserSummary;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!res.ok) {
    const msg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `HTTP ${res.status}`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

export const api = {
  getHealth: () => requestJson<HealthPayload>('/api/health'),
  getProducts: () => requestJson<{ products: Product[] }>('/api/products'),
  getSession: () => requestJson<SessionPayload>('/api/session'),
  createSession: (userId: string) =>
    requestJson<SessionPayload>('/api/session', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  deleteSession: () =>
    requestJson<{ authenticated: false }>('/api/session', { method: 'DELETE' }),
  getSummary: (today?: string) =>
    requestJson<SummaryResponse>(`/api/summary${today ? `?today=${encodeURIComponent(today)}` : ''}`),
  getApplications: () => requestJson<{ applications: LoanApplication[] }>('/api/applications'),
  createApplication: (payload: {
    productId: string;
    amount: number;
    tenureMonths: number;
    purpose: string;
    idempotencyKey: string;
  }) =>
    requestJson<{ application: LoanApplication }>('/api/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  advanceApplication: (id: string, action: 'fast_forward' | 'withdraw') =>
    requestJson<{ application: LoanApplication }>('/api/applications', {
      method: 'PATCH',
      body: JSON.stringify({ id, action }),
    }),
  getBeneficiaries: () => requestJson<{ beneficiaries: Beneficiary[] }>('/api/beneficiaries'),
  createBeneficiary: (payload: {
    name: string;
    accountNumber: string;
    ifsc: string;
    bankName: string;
  }) =>
    requestJson<{ beneficiary: Beneficiary }>('/api/beneficiaries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createTransfer: (payload: {
    beneficiaryId: string;
    amount: number;
    note: string;
    idempotencyKey: string;
  }) =>
    requestJson<{
      transfer: {
        id: string;
        reference: string;
        amount: number;
        balanceAfter: number;
        beneficiaryName: string;
        createdAt: string;
      };
    }>('/api/transfers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getTransactions: () => requestJson<{ transactions: LedgerTransaction[] }>('/api/transactions'),
  getCardSettings: () => requestJson<{ settings: CardSettings }>('/api/cards/settings'),
  updateCardSettings: (payload: Partial<Omit<CardSettings, 'userId'>>) =>
    requestJson<{ settings: CardSettings }>('/api/cards/settings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resetDemoUser: () => requestJson<{ ok: boolean; user: DemoUser }>('/api/reset', { method: 'POST', body: '{}' }),
  askAssistant: (question: string, history: Array<{ role: 'user' | 'assistant'; content: string }>) =>
    requestJson<{ answer: string; mode: 'live' | 'offline' }>('/api/assistant', {
      method: 'POST',
      body: JSON.stringify({ question, history }),
    }),
  getStaffOverview: () =>
    requestJson<{ customers: StaffCustomerOverview[]; readOnly: boolean }>('/api/staff/overview'),
};
