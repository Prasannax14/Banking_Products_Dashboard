import { Pool } from "@neondatabase/serverless";
import type {
  User,
  ProductsResponse,
  Account,
  Product,
  LoanApplication,
} from "../domain/types.js";
import {
  getSeedUsers,
  getSeedProducts,
  generateSeedTransactions,
  getSeedBeneficiaries,
  type StoredTransaction,
  type StoredBeneficiary,
  type StoredCardSettings,
} from "./seedData.js";

// Check environment for database connection
const databaseUrl = process.env["DATABASE_URL"]?.trim();
const isDbConfigured = Boolean(databaseUrl && databaseUrl.startsWith("postgres"));

let pool: Pool | null = null;
if (isDbConfigured && databaseUrl) {
  try {
    pool = new Pool({ connectionString: databaseUrl });
  } catch (err) {
    console.warn("Failed to initialize Neon pool, falling back to in-memory store:", err);
    pool = null;
  }
}

export function isDatabaseMode(): boolean {
  return pool !== null;
}

/* =========================================================================
   In-Memory Fallback State (Deterministic, seeded from seed data)
   ========================================================================= */

interface InMemoryStore {
  users: Map<string, User>;
  holdings: Map<string, Record<string, string>>;
  accounts: Map<string, Account>;
  transactions: Map<string, StoredTransaction[]>;
  beneficiaries: Map<string, StoredBeneficiary[]>;
  cardSettings: Map<string, StoredCardSettings>;
  applications: Map<string, LoanApplication[]>;
  products: ProductsResponse;
}

function initInMemoryStore(): InMemoryStore {
  const seedUsers = getSeedUsers();
  const seedProducts = getSeedProducts();

  const users = new Map<string, User>();
  const holdings = new Map<string, Record<string, string>>();
  const accounts = new Map<string, Account>();
  const transactions = new Map<string, StoredTransaction[]>();
  const beneficiaries = new Map<string, StoredBeneficiary[]>();
  const cardSettings = new Map<string, StoredCardSettings>();
  const applications = new Map<string, LoanApplication[]>();

  for (const u of seedUsers) {
    users.set(u.id, JSON.parse(JSON.stringify(u)));
    holdings.set(u.id, JSON.parse(JSON.stringify(u.holdings || {})));
    accounts.set(u.id, JSON.parse(JSON.stringify(u.accounts || { availableBalance: 50000 })));
    transactions.set(u.id, generateSeedTransactions(u));
    beneficiaries.set(u.id, getSeedBeneficiaries(u.id));
    cardSettings.set(u.id, {
      userId: u.id,
      isFrozen: false,
      internationalAllowed: false,
      transactionLimit: 50000,
    });
    applications.set(u.id, []);
  }

  return {
    users,
    holdings,
    accounts,
    transactions,
    beneficiaries,
    cardSettings,
    applications,
    products: seedProducts,
  };
}

let store: InMemoryStore = initInMemoryStore();

/**
 * Reset memory store (useful for test isolation).
 */
export function resetInMemoryStore(): void {
  store = initInMemoryStore();
}

/* =========================================================================
   Unified Database Operations (Parameterized queries or in-memory)
   ========================================================================= */

export async function getUserById(id: string): Promise<User | null> {
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT id, name, age, city, employment, monthly_income as "monthlyIncome",
                credit_score as "creditScore", existing_emi as "existingEmi",
                kyc, masked_pan as "maskedPan", customer_since_years as "customerSinceYears"
         FROM users WHERE id = $1`,
        [id]
      );
      if (res.rows.length === 0) return null;
      const user = res.rows[0] as User;
      user.holdings = await getHoldings(id);
      user.accounts = (await getAccounts(id)) ?? undefined;
      return user;
    } catch (_err) {
      // Fallback on query error
    }
  }

  const u = store.users.get(id);
  if (!u) return null;
  const user = JSON.parse(JSON.stringify(u)) as User;
  user.holdings = store.holdings.get(id) || {};
  user.accounts = store.accounts.get(id) || { availableBalance: 0 };
  return user;
}

export async function getAllUsers(): Promise<User[]> {
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT id, name, age, city, employment, monthly_income as "monthlyIncome",
                credit_score as "creditScore", existing_emi as "existingEmi",
                kyc, masked_pan as "maskedPan", customer_since_years as "customerSinceYears"
         FROM users ORDER BY id ASC`
      );
      const list: User[] = [];
      for (const row of res.rows) {
        const u = row as User;
        u.holdings = await getHoldings(u.id);
        u.accounts = (await getAccounts(u.id)) ?? undefined;
        list.push(u);
      }
      return list;
    } catch (_err) {
      // Fallback
    }
  }

  return Array.from(store.users.values()).map((u) => {
    const copy = JSON.parse(JSON.stringify(u)) as User;
    copy.holdings = store.holdings.get(u.id) || {};
    copy.accounts = store.accounts.get(u.id) || { availableBalance: 0 };
    return copy;
  });
}

export async function getProducts(): Promise<ProductsResponse> {
  return JSON.parse(JSON.stringify(store.products)) as ProductsResponse;
}

export async function getHoldings(userId: string): Promise<Record<string, string>> {
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT product_id, status FROM holdings WHERE user_id = $1`,
        [userId]
      );
      const holdings: Record<string, string> = {};
      for (const row of res.rows) {
        holdings[row.product_id] = row.status;
      }
      return holdings;
    } catch (_err) {
      // Fallback
    }
  }

  return JSON.parse(JSON.stringify(store.holdings.get(userId) || {}));
}

export async function getAccounts(userId: string): Promise<Account | null> {
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT available_balance as "availableBalance", fixed_deposits as "fixedDeposits",
                investments, credit_limit as "creditLimit", credit_used as "creditUsed"
         FROM accounts WHERE user_id = $1`,
        [userId]
      );
      if (res.rows.length === 0) return null;
      return res.rows[0] as Account;
    } catch (_err) {
      // Fallback
    }
  }

  const acc = store.accounts.get(userId);
  return acc ? JSON.parse(JSON.stringify(acc)) : null;
}

export async function resetUserToSeed(userId: string): Promise<void> {
  const seedUsers = getSeedUsers();
  const seedUser = seedUsers.find((u) => u.id === userId);
  if (!seedUser) return;

  if (pool) {
    try {
      await pool.query(
        `UPDATE accounts SET available_balance = $1, fixed_deposits = $2,
         investments = $3, credit_limit = $4, credit_used = $5 WHERE user_id = $6`,
        [
          seedUser.accounts?.availableBalance ?? 0,
          seedUser.accounts?.fixedDeposits ?? 0,
          seedUser.accounts?.investments ?? 0,
          seedUser.accounts?.creditLimit ?? 0,
          seedUser.accounts?.creditUsed ?? 0,
          userId,
        ]
      );
      await pool.query(`DELETE FROM applications WHERE user_id = $1`, [userId]);
      await pool.query(`DELETE FROM transfers WHERE user_id = $1`, [userId]);
      return;
    } catch (_err) {
      // Fallback
    }
  }

  store.users.set(userId, JSON.parse(JSON.stringify(seedUser)));
  store.holdings.set(userId, JSON.parse(JSON.stringify(seedUser.holdings || {})));
  store.accounts.set(userId, JSON.parse(JSON.stringify(seedUser.accounts || { availableBalance: 50000 })));
  store.transactions.set(userId, generateSeedTransactions(seedUser));
  store.applications.set(userId, []);
  store.cardSettings.set(userId, {
    userId,
    isFrozen: false,
    internationalAllowed: false,
    transactionLimit: 50000,
  });
}

export async function getSummary(userId: string): Promise<{
  user: User;
  accounts: Account;
  holdings: Record<string, string>;
  activeLoans: Product[];
  totalLoanOutstanding: number;
  pendingApplicationsCount: number;
}> {
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");

  const accounts = (await getAccounts(userId)) || { availableBalance: 0 };
  const holdings = await getHoldings(userId);
  const products = await getProducts();

  const activeLoans = products.products.filter(
    (p) => p.category === "loan" && holdings[p.id] === "Active"
  );

  const totalLoanOutstanding = activeLoans.reduce((sum, p) => {
    return sum + (typeof p.outstandingAmount === "number" ? p.outstandingAmount : 0);
  }, 0);

  const userApps = store.applications.get(userId) || [];
  const pendingApplicationsCount = userApps.filter(
    (a) => a.status === "Submitted" || a.status === "Under review"
  ).length;

  return {
    user,
    accounts,
    holdings,
    activeLoans,
    totalLoanOutstanding,
    pendingApplicationsCount,
  };
}

export async function getTransactions(userId: string): Promise<StoredTransaction[]> {
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT id, user_id as "userId", date, description, category, amount, type, balance_after as "balanceAfter"
         FROM transactions WHERE user_id = $1 ORDER BY date DESC, id DESC`,
        [userId]
      );
      if (res.rows.length > 0) {
        return res.rows as StoredTransaction[];
      }
    } catch (_err) {
      // Fallback
    }
  }

  const txs = store.transactions.get(userId) || [];
  return JSON.parse(JSON.stringify(txs)).sort(
    (a: StoredTransaction, b: StoredTransaction) =>
      b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  );
}

export async function getCardSettings(userId: string): Promise<StoredCardSettings> {
  const existing = store.cardSettings.get(userId);
  if (existing) return { ...existing };
  const def: StoredCardSettings = {
    userId,
    isFrozen: false,
    internationalAllowed: false,
    transactionLimit: 50000,
  };
  store.cardSettings.set(userId, def);
  return def;
}

export async function updateCardSettings(
  userId: string,
  updates: Partial<StoredCardSettings>
): Promise<StoredCardSettings> {
  const current = await getCardSettings(userId);
  const updated: StoredCardSettings = {
    ...current,
    ...updates,
    userId,
  };
  store.cardSettings.set(userId, updated);
  return updated;
}

/* =========================================================================
   Loan Applications Store & State Machine
   ========================================================================= */

export async function getApplications(userId: string): Promise<LoanApplication[]> {
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT id, idempotency_key as "idempotencyKey", user_id as "userId",
                product_id as "productId", amount, tenure_months as "tenureMonths",
                purpose, indicative_rate as "indicativeRate", estimated_emi as "estimatedEmi",
                status, step, employer_name as "employerName",
                submitted_at as "submittedAt", updated_at as "updatedAt"
         FROM applications WHERE user_id = $1 ORDER BY submitted_at DESC`,
        [userId]
      );
      return res.rows as LoanApplication[];
    } catch (_err) {
      // Fallback
    }
  }

  const list = store.applications.get(userId) || [];
  return JSON.parse(JSON.stringify(list)) as LoanApplication[];
}

export async function getApplicationByIdempotencyKey(
  key: string,
  userId: string
): Promise<LoanApplication | null> {
  if (pool) {
    try {
      const res = await pool.query(
        `SELECT id, idempotency_key as "idempotencyKey", user_id as "userId",
                product_id as "productId", amount, tenure_months as "tenureMonths",
                purpose, indicative_rate as "indicativeRate", estimated_emi as "estimatedEmi",
                status, step, employer_name as "employerName",
                submitted_at as "submittedAt", updated_at as "updatedAt"
         FROM applications WHERE idempotency_key = $1 AND user_id = $2`,
        [key, userId]
      );
      if (res.rows.length === 0) return null;
      return res.rows[0] as LoanApplication;
    } catch (_err) {
      // Fallback
    }
  }

  const list = store.applications.get(userId) || [];
  const found = list.find((a) => a.idempotencyKey === key);
  return found ? JSON.parse(JSON.stringify(found)) : null;
}

export async function saveApplication(app: LoanApplication): Promise<LoanApplication> {
  if (pool) {
    try {
      await pool.query(
        `INSERT INTO applications (id, idempotency_key, user_id, product_id, amount, tenure_months, purpose, indicative_rate, estimated_emi, status, step, employer_name, submitted_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          app.id,
          app.idempotencyKey,
          app.userId,
          app.productId,
          app.amount,
          app.tenureMonths,
          app.purpose || null,
          app.indicativeRate,
          app.estimatedEmi,
          app.status,
          app.step,
          app.employerName || null,
          app.submittedAt,
          app.updatedAt,
        ]
      );
      return app;
    } catch (_err) {
      // Fallback
    }
  }

  const list = store.applications.get(app.userId) || [];
  list.unshift(JSON.parse(JSON.stringify(app)));
  store.applications.set(app.userId, list);
  return app;
}

export async function advanceApplication(
  appId: string,
  userId: string
): Promise<{ application: LoanApplication; user: User }> {
  const apps = store.applications.get(userId) || [];
  const app = apps.find((a) => a.id === appId);
  if (!app) {
    throw new Error(`Application ${appId} not found`);
  }

  const now = new Date().toISOString();
  if (app.status === "Submitted") {
    app.status = "Under review";
    app.step = 2;
    app.updatedAt = now;
  } else if (app.status === "Under review") {
    app.status = "Approved";
    app.step = 3;
    app.updatedAt = now;
    app.sanctionedAccountNumber = `LN-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Add "Active" holding for user
    const userHoldings = store.holdings.get(userId) || {};
    userHoldings[app.productId] = "Active";
    store.holdings.set(userId, userHoldings);

    if (pool) {
      try {
        await pool.query(
          `INSERT INTO holdings (user_id, product_id, status)
           VALUES ($1, $2, 'Active')
           ON CONFLICT (user_id, product_id) DO UPDATE SET status = 'Active'`,
          [userId, app.productId]
        );
        await pool.query(
          `UPDATE applications SET status = 'Approved', step = 3, updated_at = $1 WHERE id = $2`,
          [now, appId]
        );
      } catch (_err) {
        // Fallback
      }
    }
  }

  const updatedUser = (await getUserById(userId))!;
  return { application: JSON.parse(JSON.stringify(app)), user: updatedUser };
}
