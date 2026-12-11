import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { checkLoanEligibility } from '../../src/domain/eligibility.js';
import { getProductById, PRODUCTS } from '../../src/domain/products.js';
import type {
  ApplicationStatus,
  Beneficiary,
  CardSettings,
  DemoUser,
  LedgerTransaction,
  LoanApplication,
} from '../../src/domain/types.js';
import { getDemoUserById } from '../../src/domain/users.js';
import { formatISODate, getToday } from '../../src/utils/date.js';
import { buildSeedBeneficiaries, buildSeedCardSettings, buildSeedTransactions, cloneDemoUsers } from './seedData.js';

export const DAILY_TRANSFER_LIMIT = 100000;

export interface CreateApplicationInput {
  userId: string;
  productId: string;
  amount: number;
  tenureMonths: number;
  purpose: string;
  idempotencyKey: string;
}

export interface CreateTransferInput {
  userId: string;
  beneficiaryId: string;
  amount: number;
  note: string;
  idempotencyKey: string;
}

export interface TransferResult {
  id: string;
  reference: string;
  amount: number;
  balanceAfter: number;
  beneficiaryName: string;
  createdAt: string;
}

export class DomainError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface BankStore {
  getUser(userId: string): Promise<DemoUser | null>;
  listUsers(): Promise<DemoUser[]>;
  getApplications(userId: string): Promise<LoanApplication[]>;
  createApplication(input: CreateApplicationInput): Promise<LoanApplication>;
  advanceApplication(userId: string, appId: string, action: 'fast_forward' | 'withdraw'): Promise<LoanApplication>;
  getBeneficiaries(userId: string): Promise<Beneficiary[]>;
  createBeneficiary(
    userId: string,
    input: { name: string; accountNumber: string; ifsc: string; bankName: string }
  ): Promise<Beneficiary>;
  createTransfer(input: CreateTransferInput): Promise<TransferResult>;
  getTransactions(userId: string): Promise<LedgerTransaction[]>;
  getCardSettings(userId: string): Promise<CardSettings>;
  updateCardSettings(userId: string, patch: Partial<Omit<CardSettings, 'userId'>>): Promise<CardSettings>;
  resetUser(userId: string): Promise<DemoUser>;
}

interface MemoryState {
  users: Map<string, DemoUser>;
  applications: Map<string, LoanApplication[]>;
  appIdempotency: Map<string, LoanApplication>;
  beneficiaries: Map<string, Beneficiary[]>;
  transactions: Map<string, LedgerTransaction[]>;
  transfers: Map<string, Array<TransferResult & { date: string; idempotencyKey: string }>>;
  transferIdempotency: Map<string, TransferResult>;
  cardSettings: Map<string, CardSettings>;
}

const g = globalThis as { __prasannaMemoryStore?: MemoryBankStore };

export class MemoryBankStore implements BankStore {
  private state: MemoryState;

  constructor() {
    this.state = {
      users: new Map(),
      applications: new Map(),
      appIdempotency: new Map(),
      beneficiaries: new Map(),
      transactions: new Map(),
      transfers: new Map(),
      transferIdempotency: new Map(),
      cardSettings: new Map(),
    };
    for (const user of cloneDemoUsers()) {
      this.seedUserState(user);
    }
  }

  private seedUserState(user: DemoUser): void {
    this.state.users.set(user.id, structuredClone(user));
    this.state.applications.set(user.id, []);
    this.state.beneficiaries.set(user.id, buildSeedBeneficiaries(user));
    this.state.transactions.set(user.id, buildSeedTransactions(user));
    this.state.transfers.set(user.id, []);
    this.state.cardSettings.set(user.id, buildSeedCardSettings(user));
  }

  async getUser(userId: string): Promise<DemoUser | null> {
    const u = this.state.users.get(userId);
    return u ? structuredClone(u) : null;
  }

  async listUsers(): Promise<DemoUser[]> {
    return Array.from(this.state.users.values()).map((u) => structuredClone(u));
  }

  async getApplications(userId: string): Promise<LoanApplication[]> {
    const apps = this.state.applications.get(userId) ?? [];
    const now = Date.now();
    // Deterministically advance Submitted -> Under review -> Approved/Rejected over time
    const user = this.state.users.get(userId);
    for (const app of apps) {
      const ageMs = now - new Date(app.createdAt).getTime();
      if (app.status === 'Submitted' && ageMs > 5000) {
        app.status = 'Under review';
        app.updatedAt = new Date().toISOString();
      } else if (app.status === 'Under review' && ageMs > 12000 && user) {
        this.resolveApplication(user, app);
      }
    }
    return structuredClone(apps);
  }

  private resolveApplication(user: DemoUser, app: LoanApplication): void {
    const product = getProductById(app.productId);
    if (!product) {
      app.status = 'Rejected';
      app.reason = 'Product unavailable';
      app.updatedAt = new Date().toISOString();
      return;
    }
    const elig = checkLoanEligibility(user, product);
    if (elig.result === 'eligible' && app.amount <= elig.maxAmount) {
      app.status = 'Approved';
      app.updatedAt = new Date().toISOString();
    } else {
      app.status = 'Rejected';
      app.reason = elig.checks.find((c) => !c.pass)?.detail ?? 'Eligibility criteria not met';
      app.updatedAt = new Date().toISOString();
    }
  }

  async createApplication(input: CreateApplicationInput): Promise<LoanApplication> {
    const idemKey = `${input.userId}:${input.idempotencyKey}`;
    const existing = this.state.appIdempotency.get(idemKey);
    if (existing) {
      return structuredClone(existing);
    }

    const user = this.state.users.get(input.userId);
    if (!user) throw new DomainError(404, 'User not found');

    const product = getProductById(input.productId);
    if (!product || product.category !== 'loans') {
      throw new DomainError(400, 'Invalid loan product');
    }

    const apps = this.state.applications.get(input.userId) ?? [];
    const hasOpen = apps.some(
      (a) => a.productId === input.productId && (a.status === 'Submitted' || a.status === 'Under review')
    );
    if (hasOpen) {
      throw new DomainError(409, 'You already have an open application for this loan');
    }

    // Server-side eligibility re-check
    const elig = checkLoanEligibility(user, product);
    if (elig.result !== 'eligible') {
      const firstFail = elig.checks.find((c) => !c.pass)?.detail ?? 'Not eligible for this loan';
      throw new DomainError(400, firstFail);
    }

    const minAmount = product.eligibility?.minLoanAmount ?? 10000;
    if (!Number.isFinite(input.amount) || input.amount < minAmount || input.amount > elig.maxAmount) {
      throw new DomainError(
        400,
        `Requested amount must be between ${minAmount} and ${elig.maxAmount}`
      );
    }

    const maxTenure = product.eligibility?.tenureMonths ?? 60;
    if (!Number.isFinite(input.tenureMonths) || input.tenureMonths < 6 || input.tenureMonths > maxTenure) {
      throw new DomainError(400, `Tenure must be between 6 and ${maxTenure} months`);
    }

    const now = new Date().toISOString();
    const app: LoanApplication = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      userId: input.userId,
      productId: product.id,
      productName: product.name,
      amount: Math.round(input.amount),
      tenureMonths: Math.round(input.tenureMonths),
      purpose: input.purpose.trim() || 'Personal requirement',
      indicativeRate: elig.indicativeRate,
      estimatedEmi: elig.estimatedEmi,
      status: 'Submitted',
      createdAt: now,
      updatedAt: now,
    };

    apps.unshift(app);
    this.state.applications.set(input.userId, apps);
    this.state.appIdempotency.set(idemKey, app);
    user.holdings[product.id] = 'Pending';

    return structuredClone(app);
  }

  async advanceApplication(
    userId: string,
    appId: string,
    action: 'fast_forward' | 'withdraw'
  ): Promise<LoanApplication> {
    const user = this.state.users.get(userId);
    if (!user) throw new DomainError(404, 'User not found');

    const apps = this.state.applications.get(userId) ?? [];
    const app = apps.find((a) => a.id === appId);
    if (!app) throw new DomainError(404, 'Application not found');

    if (action === 'withdraw') {
      if (app.status !== 'Submitted' && app.status !== 'Under review') {
        throw new DomainError(400, 'Only open applications can be withdrawn');
      }
      app.status = 'Withdrawn';
      app.updatedAt = new Date().toISOString();
      if (user.holdings[app.productId] === 'Pending') {
        delete user.holdings[app.productId];
      }
      return structuredClone(app);
    }

    if (app.status === 'Submitted') {
      app.status = 'Under review';
      app.updatedAt = new Date().toISOString();
    } else if (app.status === 'Under review') {
      this.resolveApplication(user, app);
    }

    return structuredClone(app);
  }

  async getBeneficiaries(userId: string): Promise<Beneficiary[]> {
    return structuredClone(this.state.beneficiaries.get(userId) ?? []);
  }

  async createBeneficiary(
    userId: string,
    input: { name: string; accountNumber: string; ifsc: string; bankName: string }
  ): Promise<Beneficiary> {
    const name = input.name.trim();
    const accountNumber = input.accountNumber.trim();
    const ifsc = input.ifsc.trim().toUpperCase();
    const bankName = input.bankName.trim() || 'External Bank';

    if (name.length < 2 || name.length > 80) {
      throw new DomainError(400, 'Beneficiary name must be 2 to 80 characters');
    }
    if (!/^\d{9,18}$/.test(accountNumber)) {
      throw new DomainError(400, 'Account number must be 9 to 18 digits');
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      throw new DomainError(400, 'Invalid IFSC format (expected e.g. HDFC0000240)');
    }

    const ben: Beneficiary = {
      id: `ben-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      name,
      accountNumber,
      ifsc,
      bankName,
    };
    const list = this.state.beneficiaries.get(userId) ?? [];
    list.push(ben);
    this.state.beneficiaries.set(userId, list);
    return structuredClone(ben);
  }

  async createTransfer(input: CreateTransferInput): Promise<TransferResult> {
    const idemKey = `${input.userId}:${input.idempotencyKey}`;
    const existing = this.state.transferIdempotency.get(idemKey);
    if (existing) {
      return structuredClone(existing);
    }

    const user = this.state.users.get(input.userId);
    if (!user) throw new DomainError(404, 'User not found');

    const amount = Math.round(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new DomainError(400, 'Transfer amount must be positive');
    }

    const bens = this.state.beneficiaries.get(input.userId) ?? [];
    const ben = bens.find((b) => b.id === input.beneficiaryId);
    if (!ben) {
      throw new DomainError(404, 'Beneficiary not found');
    }

    const todayStr = formatISODate(getToday());
    const userTransfers = this.state.transfers.get(input.userId) ?? [];
    const todayTotal = userTransfers
      .filter((t) => t.date === todayStr)
      .reduce((sum, t) => sum + t.amount, 0);

    if (todayTotal + amount > DAILY_TRANSFER_LIMIT) {
      throw new DomainError(400, `Daily transfer limit of ₹1,00,000 exceeded`);
    }

    if (user.accounts.availableBalance < amount) {
      throw new DomainError(400, 'Insufficient available balance (overdraft not allowed)');
    }

    user.accounts.availableBalance -= amount;
    const balanceAfter = user.accounts.availableBalance;
    const reference = `PRN${Date.now().toString().slice(-8)}${crypto.randomInt(10, 99)}`;
    const now = new Date().toISOString();

    const tx: LedgerTransaction = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: input.userId,
      date: todayStr,
      description: `Transfer to ${ben.name}${input.note.trim() ? ` — ${input.note.trim()}` : ''}`,
      category: 'Transfer',
      type: 'debit',
      amount,
      balanceAfter,
      reference,
    };

    const txs = this.state.transactions.get(input.userId) ?? [];
    txs.unshift(tx);
    this.state.transactions.set(input.userId, txs);

    const result: TransferResult = {
      id: `trf-${crypto.randomUUID().slice(0, 8)}`,
      reference,
      amount,
      balanceAfter,
      beneficiaryName: ben.name,
      createdAt: now,
    };

    userTransfers.push({ ...result, date: todayStr, idempotencyKey: input.idempotencyKey });
    this.state.transfers.set(input.userId, userTransfers);
    this.state.transferIdempotency.set(idemKey, result);

    return structuredClone(result);
  }

  async getTransactions(userId: string): Promise<LedgerTransaction[]> {
    return structuredClone(this.state.transactions.get(userId) ?? []);
  }

  async getCardSettings(userId: string): Promise<CardSettings> {
    const settings = this.state.cardSettings.get(userId);
    if (!settings) throw new DomainError(404, 'User not found');
    return structuredClone(settings);
  }

  async updateCardSettings(
    userId: string,
    patch: Partial<Omit<CardSettings, 'userId'>>
  ): Promise<CardSettings> {
    const user = this.state.users.get(userId);
    if (!user) throw new DomainError(404, 'User not found');
    const current = this.state.cardSettings.get(userId) ?? buildSeedCardSettings(user);

    if (patch.perTransactionLimit !== undefined) {
      if (
        !Number.isFinite(patch.perTransactionLimit) ||
        patch.perTransactionLimit < 1000 ||
        patch.perTransactionLimit > (user.accounts.creditLimit ?? 1000000)
      ) {
        throw new DomainError(400, 'Invalid per-transaction limit');
      }
    }

    const updated: CardSettings = {
      userId,
      frozen: patch.frozen !== undefined ? Boolean(patch.frozen) : current.frozen,
      internationalEnabled:
        patch.internationalEnabled !== undefined
          ? Boolean(patch.internationalEnabled)
          : current.internationalEnabled,
      perTransactionLimit:
        patch.perTransactionLimit !== undefined
          ? Math.round(patch.perTransactionLimit)
          : current.perTransactionLimit,
    };

    this.state.cardSettings.set(userId, updated);
    return structuredClone(updated);
  }

  async resetUser(userId: string): Promise<DemoUser> {
    const seed = getDemoUserById(userId);
    if (!seed) throw new DomainError(404, 'Demo user not found');
    // Clear idempotency keys for this user
    for (const k of this.state.appIdempotency.keys()) {
      if (k.startsWith(`${userId}:`)) this.state.appIdempotency.delete(k);
    }
    for (const k of this.state.transferIdempotency.keys()) {
      if (k.startsWith(`${userId}:`)) this.state.transferIdempotency.delete(k);
    }
    this.seedUserState(structuredClone(seed));
    return structuredClone(seed);
  }
}

export class PostgresBankStore implements BankStore {
  private sql: ReturnType<typeof neon>;

  constructor(databaseUrl: string) {
    this.sql = neon(databaseUrl);
  }

  async getUser(userId: string): Promise<DemoUser | null> {
    const rows = (await this.sql`
      SELECT id, name, age, city, employment, monthly_income, credit_score, existing_emi, kyc, masked_pan, customer_since_years, card_due_in_days
      FROM users WHERE id = ${userId}
    `) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (!row) return null;

    const holdingsRows = (await this.sql`
      SELECT product_id, status FROM holdings WHERE user_id = ${userId}
    `) as Array<{ product_id: string; status: 'Active' | 'Pending' }>;
    const holdings: Record<string, 'Active' | 'Pending'> = {};
    for (const h of holdingsRows) holdings[h.product_id] = h.status;

    const accRows = (await this.sql`
      SELECT available_balance, fixed_deposits, investments, credit_limit, credit_used
      FROM accounts WHERE user_id = ${userId}
    `) as Array<Record<string, number | null>>;
    const acc = accRows[0];

    const loanRows = (await this.sql`
      SELECT loan_id, outstanding, emi, remaining_months, due_in_days
      FROM loans WHERE user_id = ${userId}
    `) as Array<{ loan_id: string; outstanding: number; emi: number; remaining_months: number; due_in_days: number }>;
    const loans: DemoUser['loans'] = {};
    for (const l of loanRows) {
      loans[l.loan_id] = {
        outstanding: l.outstanding,
        emi: l.emi,
        remainingMonths: l.remaining_months,
        dueInDays: l.due_in_days,
      };
    }

    return {
      id: String(row.id),
      name: String(row.name),
      age: Number(row.age),
      city: String(row.city),
      employment: String(row.employment) as DemoUser['employment'],
      monthlyIncome: Number(row.monthly_income),
      creditScore: row.credit_score === null ? null : Number(row.credit_score),
      existingEmi: Number(row.existing_emi),
      kyc: String(row.kyc) as DemoUser['kyc'],
      maskedPan: String(row.masked_pan),
      customerSinceYears: Number(row.customer_since_years),
      cardDueInDays: row.card_due_in_days === null ? undefined : Number(row.card_due_in_days),
      holdings,
      accounts: {
        availableBalance: Number(acc?.available_balance ?? 0),
        fixedDeposits: acc?.fixed_deposits ? Number(acc.fixed_deposits) : undefined,
        investments: acc?.investments ? Number(acc.investments) : undefined,
        creditLimit: acc?.credit_limit !== null && acc?.credit_limit !== undefined ? Number(acc.credit_limit) : undefined,
        creditUsed: acc?.credit_used !== null && acc?.credit_used !== undefined ? Number(acc.credit_used) : undefined,
      },
      loans,
    };
  }

  async listUsers(): Promise<DemoUser[]> {
    const rows = (await this.sql`SELECT id FROM users ORDER BY id`) as Array<{ id: string }>;
    const out: DemoUser[] = [];
    for (const r of rows) {
      const u = await this.getUser(r.id);
      if (u) out.push(u);
    }
    return out;
  }

  async getApplications(userId: string): Promise<LoanApplication[]> {
    const rows = (await this.sql`
      SELECT id, user_id, product_id, product_name, amount, tenure_months, purpose, indicative_rate, estimated_emi, status, reason, created_at, updated_at
      FROM applications WHERE user_id = ${userId} ORDER BY created_at DESC
    `) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      productId: String(r.product_id),
      productName: String(r.product_name),
      amount: Number(r.amount),
      tenureMonths: Number(r.tenure_months),
      purpose: String(r.purpose),
      indicativeRate: Number(r.indicative_rate),
      estimatedEmi: Number(r.estimated_emi),
      status: String(r.status) as ApplicationStatus,
      reason: r.reason ? String(r.reason) : undefined,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  async createApplication(input: CreateApplicationInput): Promise<LoanApplication> {
    const existing = (await this.sql`
      SELECT id, user_id, product_id, product_name, amount, tenure_months, purpose, indicative_rate, estimated_emi, status, reason, created_at, updated_at
      FROM applications WHERE user_id = ${input.userId} AND idempotency_key = ${input.idempotencyKey}
    `) as Array<Record<string, unknown>>;
    if (existing[0]) {
      const r = existing[0];
      return {
        id: String(r.id),
        userId: String(r.user_id),
        productId: String(r.product_id),
        productName: String(r.product_name),
        amount: Number(r.amount),
        tenureMonths: Number(r.tenure_months),
        purpose: String(r.purpose),
        indicativeRate: Number(r.indicative_rate),
        estimatedEmi: Number(r.estimated_emi),
        status: String(r.status) as ApplicationStatus,
        reason: r.reason ? String(r.reason) : undefined,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      };
    }

    const user = await this.getUser(input.userId);
    if (!user) throw new DomainError(404, 'User not found');
    const product = getProductById(input.productId);
    if (!product || product.category !== 'loans') throw new DomainError(400, 'Invalid loan product');

    const openRows = (await this.sql`
      SELECT id FROM applications WHERE user_id = ${input.userId} AND product_id = ${input.productId} AND status IN ('Submitted', 'Under review')
    `) as Array<{ id: string }>;
    if (openRows.length > 0) throw new DomainError(409, 'You already have an open application for this loan');

    const elig = checkLoanEligibility(user, product);
    if (elig.result !== 'eligible') {
      throw new DomainError(400, elig.checks.find((c) => !c.pass)?.detail ?? 'Not eligible');
    }
    const minAmount = product.eligibility?.minLoanAmount ?? 10000;
    if (input.amount < minAmount || input.amount > elig.maxAmount) {
      throw new DomainError(400, `Requested amount must be between ${minAmount} and ${elig.maxAmount}`);
    }

    const id = `app-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await this.sql`
      INSERT INTO applications (id, user_id, product_id, product_name, amount, tenure_months, purpose, indicative_rate, estimated_emi, status, idempotency_key, created_at, updated_at)
      VALUES (${id}, ${input.userId}, ${product.id}, ${product.name}, ${Math.round(input.amount)}, ${Math.round(input.tenureMonths)}, ${input.purpose.trim() || 'Personal requirement'}, ${elig.indicativeRate}, ${elig.estimatedEmi}, 'Submitted', ${input.idempotencyKey}, ${now}, ${now})
    `;
    await this.sql`
      INSERT INTO holdings (user_id, product_id, status) VALUES (${input.userId}, ${product.id}, 'Pending')
      ON CONFLICT (user_id, product_id) DO NOTHING
    `;

    return {
      id,
      userId: input.userId,
      productId: product.id,
      productName: product.name,
      amount: Math.round(input.amount),
      tenureMonths: Math.round(input.tenureMonths),
      purpose: input.purpose.trim() || 'Personal requirement',
      indicativeRate: elig.indicativeRate,
      estimatedEmi: elig.estimatedEmi,
      status: 'Submitted',
      createdAt: now,
      updatedAt: now,
    };
  }

  async advanceApplication(
    userId: string,
    appId: string,
    action: 'fast_forward' | 'withdraw'
  ): Promise<LoanApplication> {
    const apps = await this.getApplications(userId);
    const app = apps.find((a) => a.id === appId);
    if (!app) throw new DomainError(404, 'Application not found');

    const now = new Date().toISOString();
    if (action === 'withdraw') {
      if (app.status !== 'Submitted' && app.status !== 'Under review') {
        throw new DomainError(400, 'Only open applications can be withdrawn');
      }
      await this.sql`UPDATE applications SET status = 'Withdrawn', updated_at = ${now} WHERE id = ${appId} AND user_id = ${userId}`;
      await this.sql`DELETE FROM holdings WHERE user_id = ${userId} AND product_id = ${app.productId} AND status = 'Pending'`;
      return { ...app, status: 'Withdrawn', updatedAt: now };
    }

    let nextStatus = app.status;
    let reason = app.reason;
    if (app.status === 'Submitted') {
      nextStatus = 'Under review';
    } else if (app.status === 'Under review') {
      const user = await this.getUser(userId);
      const product = getProductById(app.productId);
      if (user && product) {
        const elig = checkLoanEligibility(user, product);
        if (elig.result === 'eligible' && app.amount <= elig.maxAmount) {
          nextStatus = 'Approved';
        } else {
          nextStatus = 'Rejected';
          reason = elig.checks.find((c) => !c.pass)?.detail ?? 'Eligibility criteria not met';
        }
      }
    }
    await this.sql`
      UPDATE applications SET status = ${nextStatus}, reason = ${reason ?? null}, updated_at = ${now}
      WHERE id = ${appId} AND user_id = ${userId}
    `;
    return { ...app, status: nextStatus, reason, updatedAt: now };
  }

  async getBeneficiaries(userId: string): Promise<Beneficiary[]> {
    const rows = (await this.sql`
      SELECT id, user_id, name, account_number, ifsc, bank_name FROM beneficiaries WHERE user_id = ${userId}
    `) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      name: String(r.name),
      accountNumber: String(r.account_number),
      ifsc: String(r.ifsc),
      bankName: String(r.bank_name),
    }));
  }

  async createBeneficiary(
    userId: string,
    input: { name: string; accountNumber: string; ifsc: string; bankName: string }
  ): Promise<Beneficiary> {
    const name = input.name.trim();
    const accountNumber = input.accountNumber.trim();
    const ifsc = input.ifsc.trim().toUpperCase();
    const bankName = input.bankName.trim() || 'External Bank';
    if (name.length < 2 || name.length > 80) throw new DomainError(400, 'Invalid beneficiary name');
    if (!/^\d{9,18}$/.test(accountNumber)) throw new DomainError(400, 'Account number must be 9 to 18 digits');
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) throw new DomainError(400, 'Invalid IFSC format');

    const id = `ben-${crypto.randomUUID().slice(0, 8)}`;
    await this.sql`
      INSERT INTO beneficiaries (id, user_id, name, account_number, ifsc, bank_name)
      VALUES (${id}, ${userId}, ${name}, ${accountNumber}, ${ifsc}, ${bankName})
    `;
    return { id, userId, name, accountNumber, ifsc, bankName };
  }

  async createTransfer(input: CreateTransferInput): Promise<TransferResult> {
    const existing = (await this.sql`
      SELECT id, reference, amount, beneficiary_name, created_at FROM transfers
      WHERE user_id = ${input.userId} AND idempotency_key = ${input.idempotencyKey}
    `) as Array<Record<string, unknown>>;
    if (existing[0]) {
      const user = await this.getUser(input.userId);
      return {
        id: String(existing[0].id),
        reference: String(existing[0].reference),
        amount: Number(existing[0].amount),
        balanceAfter: user?.accounts.availableBalance ?? 0,
        beneficiaryName: String(existing[0].beneficiary_name),
        createdAt: String(existing[0].created_at),
      };
    }

    const amount = Math.round(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new DomainError(400, 'Invalid transfer amount');

    const bens = await this.getBeneficiaries(input.userId);
    const ben = bens.find((b) => b.id === input.beneficiaryId);
    if (!ben) throw new DomainError(404, 'Beneficiary not found');

    const todayStr = formatISODate(getToday());
    const dailyRows = (await this.sql`
      SELECT COALESCE(SUM(amount), 0) AS total FROM transfers
      WHERE user_id = ${input.userId} AND created_at::date = ${todayStr}::date
    `) as Array<{ total: number }>;
    const dailyTotal = Number(dailyRows[0]?.total ?? 0);
    if (dailyTotal + amount > DAILY_TRANSFER_LIMIT) {
      throw new DomainError(400, 'Daily transfer limit of ₹1,00,000 exceeded');
    }

    // Atomic conditional update prevents concurrent overdraft
    const updatedAcc = (await this.sql`
      UPDATE accounts SET available_balance = available_balance - ${amount}
      WHERE user_id = ${input.userId} AND available_balance >= ${amount}
      RETURNING available_balance
    `) as Array<{ available_balance: number }>;
    if (!updatedAcc[0]) {
      throw new DomainError(400, 'Insufficient available balance (overdraft not allowed)');
    }

    const balanceAfter = Number(updatedAcc[0].available_balance);
    const reference = `PRN${Date.now().toString().slice(-8)}${crypto.randomInt(10, 99)}`;
    const id = `trf-${crypto.randomUUID().slice(0, 8)}`;
    const txId = `tx-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    await this.sql`
      INSERT INTO transfers (id, user_id, beneficiary_id, beneficiary_name, account_number, ifsc, amount, note, reference, idempotency_key, created_at)
      VALUES (${id}, ${input.userId}, ${ben.id}, ${ben.name}, ${ben.accountNumber}, ${ben.ifsc}, ${amount}, ${input.note.trim()}, ${reference}, ${input.idempotencyKey}, ${now})
    `;
    await this.sql`
      INSERT INTO transactions (id, user_id, date, description, category, type, amount, balance_after, reference)
      VALUES (${txId}, ${input.userId}, ${todayStr}, ${`Transfer to ${ben.name}${input.note.trim() ? ` — ${input.note.trim()}` : ''}`}, 'Transfer', 'debit', ${amount}, ${balanceAfter}, ${reference})
    `;

    return {
      id,
      reference,
      amount,
      balanceAfter,
      beneficiaryName: ben.name,
      createdAt: now,
    };
  }

  async getTransactions(userId: string): Promise<LedgerTransaction[]> {
    const rows = (await this.sql`
      SELECT id, user_id, date, description, category, type, amount, balance_after, reference
      FROM transactions WHERE user_id = ${userId} ORDER BY date DESC, id DESC
    `) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      date: String(r.date),
      description: String(r.description),
      category: String(r.category) as LedgerTransaction['category'],
      type: String(r.type) as 'credit' | 'debit',
      amount: Number(r.amount),
      balanceAfter: Number(r.balance_after),
      reference: r.reference ? String(r.reference) : undefined,
    }));
  }

  async getCardSettings(userId: string): Promise<CardSettings> {
    const rows = (await this.sql`
      SELECT user_id, frozen, international_enabled, per_transaction_limit
      FROM card_settings WHERE user_id = ${userId}
    `) as Array<Record<string, unknown>>;
    const r = rows[0];
    if (!r) return { userId, frozen: false, internationalEnabled: true, perTransactionLimit: 50000 };
    return {
      userId: String(r.user_id),
      frozen: Boolean(r.frozen),
      internationalEnabled: Boolean(r.international_enabled),
      perTransactionLimit: Number(r.per_transaction_limit),
    };
  }

  async updateCardSettings(
    userId: string,
    patch: Partial<Omit<CardSettings, 'userId'>>
  ): Promise<CardSettings> {
    const current = await this.getCardSettings(userId);
    const user = await this.getUser(userId);
    if (!user) throw new DomainError(404, 'User not found');

    if (patch.perTransactionLimit !== undefined) {
      if (
        !Number.isFinite(patch.perTransactionLimit) ||
        patch.perTransactionLimit < 1000 ||
        patch.perTransactionLimit > (user.accounts.creditLimit ?? 1000000)
      ) {
        throw new DomainError(400, 'Invalid per-transaction limit');
      }
    }

    const updated: CardSettings = {
      userId,
      frozen: patch.frozen !== undefined ? Boolean(patch.frozen) : current.frozen,
      internationalEnabled:
        patch.internationalEnabled !== undefined
          ? Boolean(patch.internationalEnabled)
          : current.internationalEnabled,
      perTransactionLimit:
        patch.perTransactionLimit !== undefined
          ? Math.round(patch.perTransactionLimit)
          : current.perTransactionLimit,
    };

    await this.sql`
      INSERT INTO card_settings (user_id, frozen, international_enabled, per_transaction_limit)
      VALUES (${userId}, ${updated.frozen}, ${updated.internationalEnabled}, ${updated.perTransactionLimit})
      ON CONFLICT (user_id) DO UPDATE SET
        frozen = EXCLUDED.frozen,
        international_enabled = EXCLUDED.international_enabled,
        per_transaction_limit = EXCLUDED.per_transaction_limit
    `;
    return updated;
  }

  async resetUser(userId: string): Promise<DemoUser> {
    const seed = getDemoUserById(userId);
    if (!seed) throw new DomainError(404, 'Demo user not found');

    await this.sql`DELETE FROM applications WHERE user_id = ${userId}`;
    await this.sql`DELETE FROM transfers WHERE user_id = ${userId}`;
    await this.sql`DELETE FROM beneficiaries WHERE user_id = ${userId}`;
    await this.sql`DELETE FROM transactions WHERE user_id = ${userId}`;
    await this.sql`DELETE FROM holdings WHERE user_id = ${userId}`;
    await this.sql`DELETE FROM loans WHERE user_id = ${userId}`;

    await this.sql`
      UPDATE accounts SET
        available_balance = ${seed.accounts.availableBalance},
        fixed_deposits = ${seed.accounts.fixedDeposits ?? 0},
        investments = ${seed.accounts.investments ?? 0},
        credit_limit = ${seed.accounts.creditLimit ?? null},
        credit_used = ${seed.accounts.creditUsed ?? null}
      WHERE user_id = ${userId}
    `;

    for (const [pid, status] of Object.entries(seed.holdings)) {
      await this.sql`INSERT INTO holdings (user_id, product_id, status) VALUES (${userId}, ${pid}, ${status})`;
    }
    for (const [lid, loan] of Object.entries(seed.loans)) {
      await this.sql`
        INSERT INTO loans (user_id, loan_id, outstanding, emi, remaining_months, due_in_days)
        VALUES (${userId}, ${lid}, ${loan.outstanding}, ${loan.emi}, ${loan.remainingMonths}, ${loan.dueInDays})
      `;
    }
    for (const ben of buildSeedBeneficiaries(seed)) {
      await this.sql`
        INSERT INTO beneficiaries (id, user_id, name, account_number, ifsc, bank_name)
        VALUES (${ben.id}, ${ben.userId}, ${ben.name}, ${ben.accountNumber}, ${ben.ifsc}, ${ben.bankName})
      `;
    }
    for (const tx of buildSeedTransactions(seed)) {
      await this.sql`
        INSERT INTO transactions (id, user_id, date, description, category, type, amount, balance_after, reference)
        VALUES (${tx.id}, ${tx.userId}, ${tx.date}, ${tx.description}, ${tx.category}, ${tx.type}, ${tx.amount}, ${tx.balanceAfter}, ${tx.reference ?? null})
      `;
    }
    const cs = buildSeedCardSettings(seed);
    await this.sql`
      INSERT INTO card_settings (user_id, frozen, international_enabled, per_transaction_limit)
      VALUES (${userId}, ${cs.frozen}, ${cs.internationalEnabled}, ${cs.perTransactionLimit})
      ON CONFLICT (user_id) DO UPDATE SET
        frozen = EXCLUDED.frozen,
        international_enabled = EXCLUDED.international_enabled,
        per_transaction_limit = EXCLUDED.per_transaction_limit
    `;

    return structuredClone(seed);
  }
}

export function getStore(): BankStore {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl && dbUrl.length > 0) {
    return new PostgresBankStore(dbUrl);
  }
  if (!g.__prasannaMemoryStore) {
    g.__prasannaMemoryStore = new MemoryBankStore();
  }
  return g.__prasannaMemoryStore;
}

export function getCatalogProducts() {
  return PRODUCTS;
}
