import fs from 'node:fs';
import path from 'node:path';
import { neon, Pool } from '@neondatabase/serverless';
import { DEMO_USERS } from '../src/domain/users.js';
import { buildSeedBeneficiaries, buildSeedCardSettings, buildSeedTransactions } from '../server/lib/seedData.js';

async function main() {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) {
    console.error('DATABASE_URL is not set. Set DATABASE_URL to run db:seed.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: dbUrl });
  const schemaPath = path.join(process.cwd(), 'db', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schema);
  await pool.end();
  const sql = neon(dbUrl);

  for (const user of DEMO_USERS) {
    await sql`
      INSERT INTO users (id, name, age, city, employment, monthly_income, credit_score, existing_emi, kyc, masked_pan, customer_since_years, card_due_in_days)
      VALUES (${user.id}, ${user.name}, ${user.age}, ${user.city}, ${user.employment}, ${user.monthlyIncome}, ${user.creditScore}, ${user.existingEmi}, ${user.kyc}, ${user.maskedPan}, ${user.customerSinceYears}, ${user.cardDueInDays ?? null})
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
        card_due_in_days = EXCLUDED.card_due_in_days
    `;

    await sql`
      INSERT INTO accounts (user_id, available_balance, fixed_deposits, investments, credit_limit, credit_used)
      VALUES (${user.id}, ${user.accounts.availableBalance}, ${user.accounts.fixedDeposits ?? 0}, ${user.accounts.investments ?? 0}, ${user.accounts.creditLimit ?? null}, ${user.accounts.creditUsed ?? null})
      ON CONFLICT (user_id) DO UPDATE SET
        available_balance = EXCLUDED.available_balance,
        fixed_deposits = EXCLUDED.fixed_deposits,
        investments = EXCLUDED.investments,
        credit_limit = EXCLUDED.credit_limit,
        credit_used = EXCLUDED.credit_used
    `;

    await sql`DELETE FROM holdings WHERE user_id = ${user.id}`;
    for (const [pid, status] of Object.entries(user.holdings)) {
      await sql`INSERT INTO holdings (user_id, product_id, status) VALUES (${user.id}, ${pid}, ${status})`;
    }

    await sql`DELETE FROM loans WHERE user_id = ${user.id}`;
    for (const [lid, loan] of Object.entries(user.loans)) {
      await sql`
        INSERT INTO loans (user_id, loan_id, outstanding, emi, remaining_months, due_in_days)
        VALUES (${user.id}, ${lid}, ${loan.outstanding}, ${loan.emi}, ${loan.remainingMonths}, ${loan.dueInDays})
      `;
    }

    await sql`DELETE FROM beneficiaries WHERE user_id = ${user.id}`;
    for (const ben of buildSeedBeneficiaries(user)) {
      await sql`
        INSERT INTO beneficiaries (id, user_id, name, account_number, ifsc, bank_name)
        VALUES (${ben.id}, ${ben.userId}, ${ben.name}, ${ben.accountNumber}, ${ben.ifsc}, ${ben.bankName})
      `;
    }

    await sql`DELETE FROM transactions WHERE user_id = ${user.id}`;
    for (const tx of buildSeedTransactions(user)) {
      await sql`
        INSERT INTO transactions (id, user_id, date, description, category, type, amount, balance_after, reference)
        VALUES (${tx.id}, ${tx.userId}, ${tx.date}, ${tx.description}, ${tx.category}, ${tx.type}, ${tx.amount}, ${tx.balanceAfter}, ${tx.reference ?? null})
      `;
    }

    const cs = buildSeedCardSettings(user);
    await sql`
      INSERT INTO card_settings (user_id, frozen, international_enabled, per_transaction_limit)
      VALUES (${user.id}, ${cs.frozen}, ${cs.internationalEnabled}, ${cs.perTransactionLimit})
      ON CONFLICT (user_id) DO NOTHING
    `;
  }

  console.log(`Seeded ${DEMO_USERS.length} users successfully.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
