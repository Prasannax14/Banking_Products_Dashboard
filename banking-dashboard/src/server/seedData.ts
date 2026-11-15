import usersJson from "../../public/api/users.json";
import productsJson from "../../public/api/products.json";
import type { User, ProductsResponse } from "../domain/types.js";

// Seeded deterministic PRNG (Mulberry32)
export function createPrng(seed: number = 42) {
  let s = seed >>> 0;
  return function next(): number {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface StoredTransaction {
  id: string;
  userId: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  type: "credit" | "debit";
  balanceAfter: number;
}

export interface StoredLoan {
  id: string;
  userId: string;
  productId: string;
  outstandingAmount: number;
  originalAmount: number;
  interestRate: number;
  tenureMonths: number;
  remainingMonths: number;
  monthlyEmi: number;
  nextDueDate: string;
  status: string;
}

export interface StoredCardSettings {
  userId: string;
  isFrozen: boolean;
  internationalAllowed: boolean;
  transactionLimit: number;
}

export interface StoredBeneficiary {
  id: string;
  userId: string;
  name: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
}

export function getSeedUsers(): User[] {
  return JSON.parse(JSON.stringify(usersJson)) as User[];
}

export function getSeedProducts(): ProductsResponse {
  return JSON.parse(JSON.stringify(productsJson)) as ProductsResponse;
}

/**
 * Generate ~90 days of deterministic transactions per user.
 * Balances reconcile with availableBalance at the end.
 */
export function generateSeedTransactions(user: User): StoredTransaction[] {
  const prng = createPrng(user.id.charCodeAt(user.id.length - 1) * 100 + 42);
  const transactions: StoredTransaction[] = [];
  const targetEndBalance = user.accounts?.availableBalance ?? 50000;

  // Generate 90 days backwards from 2026-11-01
  const categories = ["Food", "Groceries", "Transport", "Bills", "Shopping", "Health"];
  let rollingBalance = targetEndBalance;

  // Let's create transactions and calculate back to start, then sort forward
  const rawTxList: Array<{
    date: string;
    description: string;
    category: string;
    amount: number;
    type: "credit" | "debit";
  }> = [];

  // Salary around the 1st
  const income = user.monthlyIncome || 0;
  if (income > 0) {
    rawTxList.push({
      date: "2026-11-01",
      description: "Monthly Salary Credit - " + (user.employment === "Salaried" ? "Employer Corp" : "Client Retainer"),
      category: "Salary",
      amount: income,
      type: "credit",
    });
    rawTxList.push({
      date: "2026-10-01",
      description: "Monthly Salary Credit - " + (user.employment === "Salaried" ? "Employer Corp" : "Client Retainer"),
      category: "Salary",
      amount: income,
      type: "credit",
    });
    rawTxList.push({
      date: "2026-09-01",
      description: "Monthly Salary Credit - " + (user.employment === "Salaried" ? "Employer Corp" : "Client Retainer"),
      category: "Salary",
      amount: income,
      type: "credit",
    });
  }

  // Monthly loan EMIs if user has active loans
  if (user.existingEmi > 0) {
    rawTxList.push({
      date: "2026-10-05",
      description: "Auto-Debit Loan EMI Repayment",
      category: "EMI",
      amount: user.existingEmi,
      type: "debit",
    });
    rawTxList.push({
      date: "2026-09-05",
      description: "Auto-Debit Loan EMI Repayment",
      category: "EMI",
      amount: user.existingEmi,
      type: "debit",
    });
  }

  // Routine card spends and bills
  for (let d = 89; d >= 1; d--) {
    const dayRoll = prng();
    if (dayRoll < 0.4) {
      // 40% probability of an expense on a given day
      const catIdx = Math.floor(prng() * categories.length);
      const cat = categories[catIdx] ?? "Food";
      const amt = Math.round((50 + prng() * 1500) / 10) * 10;
      const dateStr = new Date(Date.UTC(2026, 10, 1) - d * 86400000)
        .toISOString()
        .slice(0, 10);
      rawTxList.push({
        date: dateStr,
        description: `${cat} payment - Merchant #${Math.floor(prng() * 900 + 100)}`,
        category: cat,
        amount: amt,
        type: "debit",
      });
    }
  }

  // Sort chronologically ascending
  rawTxList.sort((a, b) => a.date.localeCompare(b.date));

  // Forward pass to compute running balances, then calibrate base offset to match targetEndBalance
  let totalCredits = 0;
  let totalDebits = 0;
  for (const t of rawTxList) {
    if (t.type === "credit") totalCredits += t.amount;
    else totalDebits += t.amount;
  }

  // initialStartingBalance + totalCredits - totalDebits = targetEndBalance
  const startingBalance = Math.max(10000, targetEndBalance - totalCredits + totalDebits);
  rollingBalance = startingBalance;

  for (let i = 0; i < rawTxList.length; i++) {
    const item = rawTxList[i]!;
    if (item.type === "credit") {
      rollingBalance += item.amount;
    } else {
      rollingBalance -= item.amount;
    }
    transactions.push({
      id: `tx-${user.id}-${String(i + 1).padStart(3, "0")}`,
      userId: user.id,
      date: item.date,
      description: item.description,
      category: item.category,
      amount: item.amount,
      type: item.type,
      balanceAfter: rollingBalance,
    });
  }

  return transactions;
}

export function getSeedBeneficiaries(userId: string): StoredBeneficiary[] {
  return [
    {
      id: `ben-${userId}-1`,
      userId,
      name: "Ramesh Sharma",
      accountNumber: "98765432101234",
      ifsc: "PRAS0001234",
      bankName: "Prasanna Bank - Chennai Main",
    },
    {
      id: `ben-${userId}-2`,
      userId,
      name: "Priya Sundaram",
      accountNumber: "11223344556677",
      ifsc: "HDFC0000456",
      bankName: "HDFC Bank - Indiranagar",
    },
  ];
}
