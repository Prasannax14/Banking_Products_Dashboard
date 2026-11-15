import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "@neondatabase/serverless";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Mulberry32 deterministic PRNG
function createPrng(seed = 42) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function runSeed() {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  // Load seed data from public json files
  const usersPath = path.resolve(__dirname, "../public/api/users.json");
  const productsPath = path.resolve(__dirname, "../public/api/products.json");
  const schemaPath = path.resolve(__dirname, "./schema.sql");

  const users = JSON.parse(fs.readFileSync(usersPath, "utf-8"));
  const productsData = JSON.parse(fs.readFileSync(productsPath, "utf-8"));

  if (!databaseUrl || !databaseUrl.startsWith("postgres")) {
    console.log("-------------------------------------------------------------------");
    console.log("ℹ️  DATABASE_URL is not configured.");
    console.log("ℹ️  Prasanna Banking runs in deterministic IN-MEMORY / STATIC mode.");
    console.log(`ℹ️  Validated ${users.length} demo users and ${productsData.products.length} products.`);
    console.log("ℹ️  Deterministic PRNG seed: 42 (Mulberry32).");
    console.log("ℹ️  All tests, CI and local preview work without external services.");
    console.log("-------------------------------------------------------------------");
    return;
  }

  console.log("Connecting to Neon PostgreSQL database...");
  const pool = new Pool({ connectionString: databaseUrl });

  try {
    const schemaSql = fs.readFileSync(schemaPath, "utf-8");
    console.log("Applying schema migrations from db/schema.sql...");
    await pool.query(schemaSql);

    console.log("Seeding users, accounts, holdings, and card settings...");
    for (const user of users) {
      // 1. Insert / update user
      await pool.query(
        `INSERT INTO users (id, name, age, city, employment, monthly_income, credit_score, existing_emi, kyc, masked_pan, customer_since_years)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           age = EXCLUDED.age,
           city = EXCLUDED.city,
           employment = EXCLUDED.employment,
           monthly_income = EXCLUDED.monthly_income,
           credit_score = EXCLUDED.credit_score,
           existing_emi = EXCLUDED.existing_emi,
           kyc = EXCLUDED.kyc,
           masked_pan = EXCLUDED.masked_pan,
           customer_since_years = EXCLUDED.customer_since_years,
           updated_at = CURRENT_TIMESTAMP`,
        [
          user.id,
          user.name,
          user.age,
          user.city,
          user.employment,
          user.monthlyIncome,
          user.creditScore,
          user.existingEmi,
          user.kyc,
          user.maskedPan,
          user.customerSinceYears,
        ]
      );

      // 2. Insert accounts
      const acc = user.accounts || {
        availableBalance: 50000,
        fixedDeposits: 0,
        investments: 0,
        creditLimit: 0,
        creditUsed: 0,
      };
      await pool.query(
        `INSERT INTO accounts (user_id, available_balance, fixed_deposits, investments, credit_limit, credit_used)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO UPDATE SET
           available_balance = EXCLUDED.available_balance,
           fixed_deposits = EXCLUDED.fixed_deposits,
           investments = EXCLUDED.investments,
           credit_limit = EXCLUDED.credit_limit,
           credit_used = EXCLUDED.credit_used,
           updated_at = CURRENT_TIMESTAMP`,
        [
          user.id,
          acc.availableBalance ?? 0,
          acc.fixedDeposits ?? 0,
          acc.investments ?? 0,
          acc.creditLimit ?? 0,
          acc.creditUsed ?? 0,
        ]
      );

      // 3. Clear and reseed holdings
      await pool.query(`DELETE FROM holdings WHERE user_id = $1`, [user.id]);
      if (user.holdings) {
        for (const [productId, status] of Object.entries(user.holdings)) {
          await pool.query(
            `INSERT INTO holdings (user_id, product_id, status) VALUES ($1, $2, $3)`,
            [user.id, productId, status]
          );
        }
      }

      // 4. Beneficiaries
      await pool.query(`DELETE FROM beneficiaries WHERE user_id = $1`, [user.id]);
      await pool.query(
        `INSERT INTO beneficiaries (id, user_id, name, account_number, ifsc, bank_name)
         VALUES ($1, $2, $3, $4, $5, $6), ($7, $8, $9, $10, $11, $12)`,
        [
          `ben-${user.id}-1`,
          user.id,
          "Ramesh Sharma",
          "98765432101234",
          "PRAS0001234",
          "Prasanna Bank - Chennai Main",
          `ben-${user.id}-2`,
          user.id,
          "Priya Sundaram",
          "11223344556677",
          "HDFC0000456",
          "HDFC Bank - Indiranagar",
        ]
      );

      // 5. Card settings
      await pool.query(
        `INSERT INTO card_settings (user_id, is_frozen, international_allowed, transaction_limit)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id) DO UPDATE SET
           is_frozen = EXCLUDED.is_frozen,
           international_allowed = EXCLUDED.international_allowed,
           transaction_limit = EXCLUDED.transaction_limit,
           updated_at = CURRENT_TIMESTAMP`,
        [user.id, false, false, 50000]
      );

      // 6. Generate ~90 days deterministic transactions
      await pool.query(`DELETE FROM transactions WHERE user_id = $1`, [user.id]);
      const prng = createPrng(user.id.charCodeAt(user.id.length - 1) * 100 + 42);
      const rawTxList = [];

      // Salary credits
      if (user.monthlyIncome > 0) {
        rawTxList.push({
          date: "2026-11-01",
          description: `Monthly Salary Credit - ${user.employment === "Salaried" ? "Employer Corp" : "Client Retainer"}`,
          category: "Salary",
          amount: user.monthlyIncome,
          type: "credit",
        });
        rawTxList.push({
          date: "2026-10-01",
          description: `Monthly Salary Credit - ${user.employment === "Salaried" ? "Employer Corp" : "Client Retainer"}`,
          category: "Salary",
          amount: user.monthlyIncome,
          type: "credit",
        });
        rawTxList.push({
          date: "2026-09-01",
          description: `Monthly Salary Credit - ${user.employment === "Salaried" ? "Employer Corp" : "Client Retainer"}`,
          category: "Salary",
          amount: user.monthlyIncome,
          type: "credit",
        });
      }

      // Existing EMI auto-debit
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

      // Expenses
      const categories = ["Food", "Groceries", "Transport", "Bills", "Shopping", "Health"];
      for (let d = 89; d >= 1; d--) {
        if (prng() < 0.4) {
          const cat = categories[Math.floor(prng() * categories.length)] || "Food";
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

      rawTxList.sort((a, b) => a.date.localeCompare(b.date));

      let totalCredits = 0;
      let totalDebits = 0;
      for (const t of rawTxList) {
        if (t.type === "credit") totalCredits += t.amount;
        else totalDebits += t.amount;
      }

      const targetEndBalance = acc.availableBalance ?? 50000;
      let rolling = Math.max(10000, targetEndBalance - totalCredits + totalDebits);

      for (let i = 0; i < rawTxList.length; i++) {
        const item = rawTxList[i];
        if (item.type === "credit") rolling += item.amount;
        else rolling -= item.amount;

        await pool.query(
          `INSERT INTO transactions (id, user_id, date, description, category, amount, type, balance_after)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            `tx-${user.id}-${String(i + 1).padStart(3, "0")}`,
            user.id,
            item.date,
            item.description,
            item.category,
            item.amount,
            item.type,
            rolling,
          ]
        );
      }
    }

    console.log("Database seeded successfully with deterministic data!");
  } catch (err) {
    console.error("Database seeding failed:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Auto-run if executed directly
if (process.argv[1] && process.argv[1].endsWith("seed.js")) {
  runSeed().catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
  });
}
