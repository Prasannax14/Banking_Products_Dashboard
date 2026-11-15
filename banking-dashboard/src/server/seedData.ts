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

export interface StoredTransfer {
  id: string;
  idempotencyKey: string;
  userId: string;
  beneficiaryName: string;
  accountNumber: string;
  ifsc: string;
  amount: number;
  remark?: string;
  referenceNumber: string;
  createdAt: string;
}

export function getSeedUsers(): User[] {
  return JSON.parse(JSON.stringify(usersJson)) as User[];
}

export function getSeedProducts(): ProductsResponse {
  return JSON.parse(JSON.stringify(productsJson)) as ProductsResponse;
}

/**
 * Generate ~90-180 days of deterministic transactions per user.
 * Balances strictly reconcile with availableBalance at the end.
 * Covers categories: Food, Groceries, Transport, Bills, Shopping, Health, Travel, Salary, EMI, Transfer.
 */
export function generateSeedTransactions(user: User): StoredTransaction[] {
  const prng = createPrng(user.id.charCodeAt(user.id.length - 1) * 100 + 42);
  const targetEndBalance = user.accounts?.availableBalance ?? 25000;
  const isStudent = user.employment === "Student";
  const hasCard = Object.entries(user.holdings || {}).some(
    ([k, v]) => k.startsWith("cc-") && v === "Active"
  );
  const hasLoans =
    user.existingEmi > 0 ||
    Object.entries(user.holdings || {}).some(
      ([k, v]) => k.startsWith("ln-") && v === "Active"
    );

  const categories = isStudent
    ? ["Food", "Groceries", "Transport", "Shopping", "Bills"]
    : [
        "Food",
        "Groceries",
        "Transport",
        "Bills",
        "Shopping",
        "Health",
        "Travel",
      ];

  const rawTxList: Array<{
    date: string;
    description: string;
    category: string;
    amount: number;
    type: "credit" | "debit";
  }> = [];

  // 6 months covering Jun, Jul, Aug, Sep, Oct, Nov 2026
  const months = [
    { ym: "2026-06", days: 30 },
    { ym: "2026-07", days: 31 },
    { ym: "2026-08", days: 31 },
    { ym: "2026-09", days: 30 },
    { ym: "2026-10", days: 31 },
    { ym: "2026-11", days: 15 },
  ];

  for (let m = 0; m < months.length; m++) {
    const monthObj = months[m]!;
    const ym = monthObj.ym;
    const days = monthObj.days;

    // Salary / Allowance credit on 1st of month
    if (isStudent) {
      rawTxList.push({
        date: `${ym}-01`,
        description: "Semester Stipend / Family Allowance Credit",
        category: "Salary",
        amount: 10000,
        type: "credit",
      });
    } else if (user.monthlyIncome > 0) {
      rawTxList.push({
        date: `${ym}-01`,
        description:
          user.employment === "Salaried"
            ? "Monthly Salary Credit - Direct Deposit"
            : "Client Retainer Inflow",
        category: "Salary",
        amount: user.monthlyIncome,
        type: "credit",
      });
    }

    // Loan EMI on 5th of month
    if (hasLoans && user.existingEmi > 0) {
      rawTxList.push({
        date: `${ym}-05`,
        description: "Auto-Debit Loan EMI Repayment",
        category: "EMI",
        amount: user.existingEmi,
        type: "debit",
      });
    }

    // Credit Card bill on 20th of month (for cardholders)
    if (hasCard && user.accounts?.creditUsed) {
      const cardBillAmt =
        Math.round((user.accounts.creditUsed * 0.3) / 100) * 100;
      if (cardBillAmt > 0 && m < months.length - 1) {
        rawTxList.push({
          date: `${ym}-20`,
          description: "Prasanna Credit Card Auto-Debit Settlement",
          category: "Bills",
          amount: cardBillAmt,
          type: "debit",
        });
      }
    }

    // Routine spends
    for (let d = 2; d <= days; d += Math.floor(prng() * 3) + 2) {
      if (d === 5 || d === 20) continue;
      const dayStr = String(d).padStart(2, "0");
      const cat = categories[Math.floor(prng() * categories.length)] ?? "Food";
      let amt = 0;
      if (isStudent) {
        amt = Math.round((50 + prng() * 450) / 10) * 10;
      } else {
        const base =
          cat === "Travel"
            ? 1200
            : cat === "Shopping"
              ? 800
              : cat === "Bills"
                ? 1500
                : 350;
        amt = Math.round((base + prng() * base * 1.5) / 50) * 50;
      }
      rawTxList.push({
        date: `${ym}-${dayStr}`,
        description: `${cat} Payment - Merchant #${Math.floor(prng() * 899 + 100)}`,
        category: cat,
        amount: amt,
        type: "debit",
      });
    }

    // Monthly transfer / savings allocation (if surplus)
    if (
      !isStudent &&
      user.monthlyIncome > user.existingEmi + 25000 &&
      m < months.length - 1
    ) {
      const surplus = user.monthlyIncome - user.existingEmi - 25000;
      const transferAmt = Math.round((surplus * 0.4) / 1000) * 1000;
      if (transferAmt > 0) {
        rawTxList.push({
          date: `${ym}-25`,
          description: "Transfer to Prasanna Recurring Deposit / Savings",
          category: "Transfer",
          amount: transferAmt,
          type: "debit",
        });
      }
    }
  }

  rawTxList.sort((a, b) => a.date.localeCompare(b.date));

  let netChange = 0;
  for (const t of rawTxList) {
    netChange += t.type === "credit" ? t.amount : -t.amount;
  }

  let startBalance = targetEndBalance - netChange;
  if (startBalance < 20000 && !isStudent) {
    const buffer = 50000 - startBalance;
    rawTxList.unshift({
      date: "2026-06-01",
      description: "Opening Balance Carried Forward",
      category: "Transfer",
      amount: buffer,
      type: "credit",
    });
    startBalance += buffer;
  } else if (isStudent && startBalance < 2000) {
    const buffer = 5000 - startBalance;
    rawTxList.unshift({
      date: "2026-06-01",
      description: "Opening Balance Deposit",
      category: "Transfer",
      amount: buffer,
      type: "credit",
    });
    startBalance += buffer;
  }

  rawTxList.sort((a, b) => a.date.localeCompare(b.date));

  let running = startBalance;
  const result: StoredTransaction[] = [];
  for (let i = 0; i < rawTxList.length; i++) {
    const item = rawTxList[i]!;
    running += item.type === "credit" ? item.amount : -item.amount;
    result.push({
      id: `tx-${user.id}-${String(i + 1).padStart(3, "0")}`,
      userId: user.id,
      date: item.date,
      description: item.description,
      category: item.category,
      amount: item.amount,
      type: item.type,
      balanceAfter: running,
    });
  }

  // Calibrate final balance to exactly match targetEndBalance
  const lastItem = result[result.length - 1];
  const finalBalance = lastItem ? lastItem.balanceAfter : running;
  const diff = targetEndBalance - finalBalance;
  if (diff !== 0) {
    const isCredit = diff > 0;
    const absDiff = Math.abs(diff);
    running += isCredit ? absDiff : -absDiff;
    result.push({
      id: `tx-${user.id}-${String(result.length + 1).padStart(3, "0")}`,
      userId: user.id,
      date: "2026-11-15",
      description: isCredit
        ? "Interest Credit & Account Adjustment"
        : "Monthly Account Maintenance & Fee",
      category: isCredit ? "Salary" : "Bills",
      amount: absDiff,
      type: isCredit ? "credit" : "debit",
      balanceAfter: running,
    });
  }

  return result;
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
