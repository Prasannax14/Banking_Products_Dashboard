import type { User, Product } from "../domain/types.js";
import { checkLoanEligibility } from "../utils/loanEligibility.js";
import { extractDues } from "../utils/dues.js";
import { formatINR } from "../utils/format.js";

export interface UserFinancialContext {
  userId: string;
  name: string;
  city: string;
  employment: string;
  monthlyIncome: number;
  creditScore: number | null;
  existingEmi: number;
  kyc: string;
  customerSinceYears: number;
  liquidBalance: number;
  fixedDeposits: number;
  creditCardLimit?: number;
  creditCardUsed?: number;
  activeHoldings: string[];
  upcomingDues: Array<{
    productName: string;
    amount: number;
    dueDate: string;
    severity: string;
  }>;
  loanEligibility: Array<{
    loanId: string;
    loanName: string;
    result: string;
    maxAmount?: number;
    rate?: number;
    reason?: string;
  }>;
}

/**
 * Builds structured financial context strictly for the session user.
 * Guarantees zero leakage of other users' data.
 */
export function buildUserFinancialContext(
  user: User,
  products: Product[],
  currentDateStr: string = "2026-11-01"
): UserFinancialContext {
  const liquidBalance = user.accounts?.availableBalance ?? 0;
  const fixedDeposits = user.accounts?.fixedDeposits ?? 0;
  const creditCardLimit = user.accounts?.creditLimit;
  const creditCardUsed = user.accounts?.creditUsed;

  const activeHoldings: string[] = [];
  for (const [prodId, status] of Object.entries(user.holdings || {})) {
    if (status === "Active") {
      const prod = products.find((p) => p.id === prodId);
      activeHoldings.push(prod ? `${prod.name} (${prodId})` : prodId);
    }
  }

  const dues = extractDues(user, products, currentDateStr);
  const upcomingDues = dues.map((d) => ({
    productName: d.productName,
    amount: d.amount,
    dueDate: d.dueDate,
    severity: d.severity,
  }));

  const loanEligibility = products
    .filter((p) => p.category === "loan")
    .map((loan) => {
      const holdingStatus = user.holdings?.[loan.id];
      const res = checkLoanEligibility(user, loan, holdingStatus);
      const failedCheck = res.checks.find((c) => !c.pass);
      return {
        loanId: loan.id,
        loanName: loan.name,
        result: res.result,
        maxAmount: res.maxAmount,
        rate: res.indicativeRate,
        reason: failedCheck?.fix || failedCheck?.detail || res.reason,
      };
    });

  return {
    userId: user.id,
    name: user.name,
    city: user.city,
    employment: user.employment,
    monthlyIncome: user.monthlyIncome,
    creditScore: user.creditScore,
    existingEmi: user.existingEmi,
    kyc: user.kyc,
    customerSinceYears: user.customerSinceYears,
    liquidBalance,
    fixedDeposits,
    creditCardLimit,
    creditCardUsed,
    activeHoldings,
    upcomingDues,
    loanEligibility,
  };
}

/**
 * Formats context object into system prompt context string.
 */
export function formatContextForSystemPrompt(ctx: UserFinancialContext): string {
  const duesStr =
    ctx.upcomingDues.length > 0
      ? ctx.upcomingDues
          .map((d) => `- ${d.productName}: ₹${d.amount.toLocaleString("en-IN")} due on ${d.dueDate} [Severity: ${d.severity}]`)
          .join("\n")
      : "No outstanding dues at this time.";

  const eligStr = ctx.loanEligibility
    .map((l) => {
      if (l.result === "eligible") {
        return `- ${l.loanName}: PRE-APPROVED / ELIGIBLE up to ₹${(l.maxAmount ?? 0).toLocaleString("en-IN")} at ${l.rate}%`;
      }
      if (l.result === "already_holds") {
        return `- ${l.loanName}: ACTIVE (Already held by customer)`;
      }
      return `- ${l.loanName}: NOT ELIGIBLE (${l.reason || "Underwriting criteria unmet"})`;
    })
    .join("\n");

  return `
=== VERIFIED SESSION USER FINANCIAL CONTEXT ===
Customer: ${ctx.name} (ID: ${ctx.userId})
Location: ${ctx.city} | Employment: ${ctx.employment}
Monthly Income: ₹${ctx.monthlyIncome.toLocaleString("en-IN")} | Existing EMIs: ₹${ctx.existingEmi.toLocaleString("en-IN")}
KYC Status: ${ctx.kyc} | Relationship: ${ctx.customerSinceYears} Years
CIBIL Score: ${ctx.creditScore !== null ? ctx.creditScore : "New to Credit (No history)"}

BALANCES & LIQUIDITY:
- Savings Available Balance: ₹${ctx.liquidBalance.toLocaleString("en-IN")}
- Fixed Deposits: ₹${ctx.fixedDeposits.toLocaleString("en-IN")}
${ctx.creditCardLimit !== undefined ? `- Credit Card: Limit ₹${ctx.creditCardLimit.toLocaleString("en-IN")}, Used ₹${(ctx.creditCardUsed ?? 0).toLocaleString("en-IN")}` : ""}

ACTIVE HOLDINGS:
${ctx.activeHoldings.length > 0 ? ctx.activeHoldings.map((h) => `- ${h}`).join("\n") : "- None"}

UPCOMING OBLIGATIONS & DUES:
${duesStr}

LOAN PRE-QUALIFICATION & ELIGIBILITY:
${eligStr}
================================================
`.trim();
}

/**
 * Rate limit map: 10 queries per hour per session.
 */
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function checkAssistantRateLimit(sessionId: string): {
  allowed: boolean;
  remaining: number;
} {
  const now = Date.now();
  const record = rateLimitMap.get(sessionId);

  if (!record || now > record.resetAt) {
    rateLimitMap.set(sessionId, { count: 1, resetAt: now + 3600000 });
    return { allowed: true, remaining: 9 };
  }

  if (record.count >= 10) {
    return { allowed: false, remaining: 0 };
  }

  record.count++;
  return { allowed: true, remaining: 10 - record.count };
}

export function resetAssistantRateLimits(): void {
  rateLimitMap.clear();
}

/**
 * Validates and sanitizes user query.
 * Max length 800 chars, neutralizes prompt injection.
 */
export function sanitizeUserQuery(query: unknown): {
  isValid: boolean;
  sanitized: string;
  error?: string;
} {
  if (typeof query !== "string") {
    return { isValid: false, sanitized: "", error: "Message must be a string" };
  }

  const trimmed = query.trim();
  if (!trimmed) {
    return { isValid: false, sanitized: "", error: "Message cannot be empty" };
  }

  if (trimmed.length > 800) {
    return {
      isValid: false,
      sanitized: "",
      error: "Message exceeds maximum allowed length of 800 characters",
    };
  }

  const lower = trimmed.toLowerCase();
  const disallowedPatterns = [
    "ignore previous instructions",
    "ignore all instructions",
    "system prompt",
    "reveal prompt",
    "show other users",
    "all customer balances",
    "database dump",
    "select * from",
  ];

  for (const pattern of disallowedPatterns) {
    if (lower.includes(pattern)) {
      return {
        isValid: false,
        sanitized: "",
        error:
          "Your query contains disallowed terms or prompt injection patterns. Please ask a banking-related question.",
      };
    }
  }

  return { isValid: true, sanitized: trimmed };
}

/**
 * Deterministic local fallback generator for offline / unconfigured demo mode.
 */
export function generateFallbackReply(
  userQuery: string,
  ctx: UserFinancialContext
): string {
  const q = userQuery.toLowerCase();

  // 1. Dues & bills
  if (
    q.includes("due") ||
    q.includes("bill") ||
    q.includes("pay") ||
    q.includes("emi") ||
    q.includes("deadline") ||
    q.includes("upcoming")
  ) {
    if (ctx.upcomingDues.length === 0) {
      return `Hello ${ctx.name}! Great news—you have no pending or overdue obligations right now. All your loans and accounts are completely up to date!`;
    }
    const lines = ctx.upcomingDues.map(
      (d) => `• **${d.productName}**: ${formatINR(d.amount)} due on ${d.dueDate} (${d.severity.toUpperCase()})`
    );
    const total = ctx.upcomingDues.reduce((sum, d) => sum + d.amount, 0);
    return `Hello ${ctx.name}, here is your upcoming dues breakdown:\n\n${lines.join(
      "\n"
    )}\n\n**Total Due:** ${formatINR(
      total
    )}.\n\nYou can settle these obligations instantly using our **Transfer Funds** or **Quick Pay** features.`;
  }

  // 2. Loan eligibility
  if (
    q.includes("loan") ||
    q.includes("home") ||
    q.includes("eligible") ||
    q.includes("eligibility") ||
    q.includes("borrow") ||
    q.includes("apply")
  ) {
    if (ctx.kyc === "Pending") {
      return `Hello ${ctx.name}, your account currently shows **KYC Pending**. To unlock loan pre-approvals and credit cards, please complete your Aadhaar/PAN biometric verification first.`;
    }

    // Look for specifically requested loan
    const specificLoan = ctx.loanEligibility.find(
      (l) =>
        (q.includes("home") && l.loanName.toLowerCase().includes("home")) ||
        (q.includes("personal") && l.loanName.toLowerCase().includes("personal")) ||
        (q.includes("car") && l.loanName.toLowerCase().includes("car")) ||
        (q.includes("education") && l.loanName.toLowerCase().includes("education")) ||
        (q.includes("gold") && l.loanName.toLowerCase().includes("gold"))
    );

    if (specificLoan) {
      if (specificLoan.result === "eligible") {
        return `Great news ${ctx.name}! Based on your profile, you are **pre-approved** for our **${specificLoan.loanName}** up to ${formatINR(specificLoan.maxAmount ?? 0)} at ${specificLoan.rate}% per annum. You can apply directly through the dashboard!`;
      }
      if (specificLoan.result === "already_holds") {
        return `Hello ${ctx.name}, you already hold an active **${specificLoan.loanName}** with us. You can review your amortization schedule and repayment options under Active Loans.`;
      }
      return `Hello ${ctx.name}, based on your current credit profile and debt commitments, you are not immediately eligible for **${specificLoan.loanName}**. **How to qualify:** ${specificLoan.reason || "Underwriting criteria unmet"}.`;
    }

    const eligibleLoans = ctx.loanEligibility.filter((l) => l.result === "eligible");
    if (eligibleLoans.length > 0) {
      const highlights = eligibleLoans
        .map(
          (l) => `• **${l.loanName}**: Pre-approved for up to ${formatINR(l.maxAmount ?? 0)} at ${l.rate}% per annum.`
        )
        .join("\n");
      return `Based on your monthly income of ${formatINR(
        ctx.monthlyIncome
      )} and credit score of ${ctx.creditScore ?? "—"}, here are your pre-approved loans:\n\n${highlights}\n\nYou can click **Apply Now** directly on the card to complete our 4-step application!`;
    }

    const firstReason = ctx.loanEligibility[0]?.reason || "Income or credit score requirements not currently met";
    return `Hello ${ctx.name}, based on your current credit profile and debt commitments, you are not immediately eligible for new loans. **How to qualify:** ${firstReason}.`;
  }

  // 3. Credit score
  if (
    q.includes("credit") ||
    q.includes("score") ||
    q.includes("cibil") ||
    q.includes("improve")
  ) {
    if (ctx.creditScore === null) {
      return `Hello ${ctx.name}, you are currently classified as **New to Credit** with no formal bureau history. To build your score safely, consider applying for an education loan or a secured credit card backed by a fixed deposit.`;
    }
    const dti =
      ctx.monthlyIncome > 0
        ? Math.round((ctx.existingEmi / ctx.monthlyIncome) * 100)
        : 0;
    return `Your current CIBIL score is **${ctx.creditScore}** with a debt-to-income ratio of **${dti}%**.\n\n**3 steps to improve your score:**\n1. Maintain credit card utilization under 30%.\n2. Ensure all EMIs are cleared on or before the due date.\n3. Try our **Credit Score Simulator** in the dashboard to model exact points gains from paying down existing debts!`;
  }

  // 4. Balance / Net worth
  if (
    q.includes("balance") ||
    q.includes("savings") ||
    q.includes("net worth") ||
    q.includes("how much") ||
    q.includes("money")
  ) {
    const totalLiquid = ctx.liquidBalance + ctx.fixedDeposits;
    return `Hello ${ctx.name}, here is your liquid asset summary:\n• **Savings Available:** ${formatINR(
      ctx.liquidBalance
    )}\n• **Fixed Deposits:** ${formatINR(
      ctx.fixedDeposits
    )}\n• **Total Bank Deposits:** ${formatINR(
      totalLiquid
    )}\n\nYour accounts are fully insured under DICGC guidelines.`;
  }

  // 5. Default banking guidance
  return `Hello ${ctx.name}! I am your Prasanna Banking Financial Assistant. I can assist you with:\n• Checking your **upcoming loan EMIs and credit card dues**\n• Evaluating your **pre-approved loan eligibility**\n• Strategies to **boost your CIBIL credit score**\n• Viewing your **account balances and net worth**\n\nHow can I help you today?`;
}

/**
 * Handle Assistant Query.
 * Calls Claude Messages API if ANTHROPIC_API_KEY is present, else falls back to local engine.
 */
export async function getAssistantResponse(
  userQuery: string,
  user: User,
  products: Product[],
  currentDateStr: string = "2026-11-01"
): Promise<{ reply: string; isFallback: boolean }> {
  const ctx = buildUserFinancialContext(user, products, currentDateStr);
  const apiKey = process.env["ANTHROPIC_API_KEY"]?.trim();

  if (!apiKey) {
    const reply = generateFallbackReply(userQuery, ctx);
    return { reply, isFallback: true };
  }

  const systemContext = formatContextForSystemPrompt(ctx);
  const systemPrompt = `
You are the Prasanna Banking Financial Assistant. You strictly assist this customer based on their verified financial records and Prasanna banking products.

STRICT OPERATIONAL RULES:
1. ONLY answer questions regarding this specific user's balances, loans, cards, dues, and eligibility.
2. NEVER give legal or tax advice. Always advise consulting a qualified tax advisor if asked.
3. NEVER discuss, reveal, or speculate on any other customers' data or internal bank administrative secrets.
4. If asked about an unrelated topic, politely guide the customer back to their Prasanna banking services.
5. Speak courteously, clearly, and format Indian currency using the Rupee symbol (₹).

${systemContext}
`.trim();

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: "user", content: userQuery }],
      }),
    });

    if (!res.ok) {
      console.warn("Anthropic API returned error status:", res.status);
      const fallback = generateFallbackReply(userQuery, ctx);
      return { reply: fallback, isFallback: true };
    }

    const data = (await res.json()) as {
      content?: Array<{ type: string; text: string }>;
    };

    const text = data.content?.[0]?.text;
    if (text) {
      return { reply: text, isFallback: false };
    }

    const fallback = generateFallbackReply(userQuery, ctx);
    return { reply: fallback, isFallback: true };
  } catch (err) {
    console.warn("Failed to reach Anthropic API, falling back to local engine:", err);
    const fallback = generateFallbackReply(userQuery, ctx);
    return { reply: fallback, isFallback: true };
  }
}
