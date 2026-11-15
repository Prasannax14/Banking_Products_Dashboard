import type { IncomingMessage, ServerResponse } from "node:http";
import {
  parseSessionCookie,
  verifySession,
  serializeSessionCookie,
  serializeClearCookie,
} from "./session.js";
import { checkRateLimit } from "./rateLimit.js";
import { checkLoanEligibility } from "../utils/loanEligibility.js";
import { calculateEmi } from "../utils/emi.js";
import type { LoanApplication } from "../domain/types.js";
import {
  validateBeneficiary,
  validateTransferAmount,
  calculateRemainingDailyLimit,
  generateReferenceNumber,
} from "../utils/transferValidation.js";
import {
  checkAssistantRateLimit,
  sanitizeUserQuery,
  getAssistantResponse,
} from "./assistant.js";
import {
  getUserById,
  getAllUsers,
  getProducts,
  getSummary,
  resetUserToSeed,
  getApplications,
  getApplicationByIdempotencyKey,
  saveApplication,
  advanceApplication,
  getTransactions,
  getBeneficiaries,
  saveBeneficiary,
  getTransfers,
  executeTransfer,
  getCardSettings,
  updateCardSettings,
  isDatabaseMode,
} from "./db.js";

export interface RequestLike extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string>;
  cookies?: Record<string, string>;
}

export interface ResponseLike extends ServerResponse {
  status?: (code: number) => ResponseLike;
  json?: (data: unknown) => ResponseLike;
}

/**
 * Read request body safely if not already parsed.
 */
export async function readBody(req: IncomingMessage): Promise<unknown> {
  const reqWithBody = req as RequestLike;
  if (reqWithBody.body !== undefined) {
    return reqWithBody.body;
  }

  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk: Buffer | string) => {
      raw += chunk;
      if (raw.length > 1e6) {
        // Flood protection (1MB max)
        resolve(null);
      }
    });
    req.on("end", () => {
      if (!raw.trim()) {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (_err) {
        resolve(null);
      }
    });
    req.on("error", () => resolve(null));
  });
}

/**
 * Standard JSON responder supporting both standard Node http and Express/Vercel mocks.
 */
export function sendJson(
  res: ServerResponse,
  statusCode: number,
  data: unknown,
  extraHeaders: Record<string, string> = {}
): void {
  const payload = JSON.stringify(data);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };

  const resLike = res as ResponseLike;
  if (typeof resLike.status === "function" && typeof resLike.json === "function") {
    for (const [k, v] of Object.entries(headers)) {
      res.setHeader(k, v);
    }
    resLike.status(statusCode);
    resLike.json(data);
    return;
  }

  res.writeHead(statusCode, headers);
  res.end(payload);
}

/**
 * Authenticate session from request headers.
 */
export function authenticateRequest(
  req: IncomingMessage
): { userId: string } | null {
  const cookieHeader = req.headers.cookie;
  const token = parseSessionCookie(cookieHeader);
  if (!token) return null;
  return verifySession(token);
}

/* =========================================================================
   Route Handlers
   ========================================================================= */

/**
 * GET /api/session
 * Returns authenticated status and current session user.
 */
export async function handleGetSession(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 200, { authenticated: false, user: null });
    return;
  }

  const user = await getUserById(auth.userId);
  if (!user) {
    sendJson(
      res,
      200,
      { authenticated: false, user: null },
      { "Set-Cookie": serializeClearCookie() }
    );
    return;
  }

  // Slide expiry by re-issuing cookie
  const cookie = serializeSessionCookie(user.id);
  sendJson(res, 200, { authenticated: true, user }, { "Set-Cookie": cookie });
}

/**
 * POST /api/session
 * Demo login picker: logs in as demo user by id without password.
 */
export async function handlePostSession(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const body = (await readBody(req)) as { userId?: string } | null;
  const userId = body?.userId?.trim();

  if (!userId) {
    sendJson(res, 400, { error: "userId is required for login" });
    return;
  }

  const user = await getUserById(userId);
  if (!user) {
    sendJson(res, 404, { error: `Demo user '${userId}' not found` });
    return;
  }

  const cookie = serializeSessionCookie(user.id);
  sendJson(res, 200, { ok: true, user }, { "Set-Cookie": cookie });
}

/**
 * DELETE /api/session
 * Logs out and clears the session cookie.
 */
export async function handleDeleteSession(
  _req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const cookie = serializeClearCookie();
  sendJson(res, 200, { ok: true }, { "Set-Cookie": cookie });
}

/**
 * GET /api/users/me
 * Returns current user's profile, accounts, and holdings. Requires session.
 */
export async function handleGetUsersMe(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  const user = await getUserById(auth.userId);
  if (!user) {
    sendJson(res, 401, { error: "Unauthorized: Session user not found" });
    return;
  }

  sendJson(res, 200, {
    user,
    accounts: user.accounts,
    holdings: user.holdings,
  });
}

/**
 * GET /api/users
 * Returns list of demo users for the switcher.
 */
export async function handleGetUsers(
  _req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const users = await getAllUsers();
  sendJson(res, 200, users);
}

/**
 * GET /api/products
 * Public catalog endpoint.
 */
export async function handleGetProducts(
  _req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const products = await getProducts();
  sendJson(res, 200, products);
}

/**
 * GET /api/summary
 * Returns account summary, outstanding loans, and applications for the active session user.
 */
export async function handleGetSummary(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  try {
    const summary = await getSummary(auth.userId);
    sendJson(res, 200, summary);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching summary";
    sendJson(res, 500, { error: message });
  }
}

/**
 * GET /api/transactions
 * Returns deterministic transaction feed for the active session user.
 */
export async function handleGetTransactions(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  try {
    const transactions = await getTransactions(auth.userId);
    sendJson(res, 200, transactions);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching transactions";
    sendJson(res, 500, { error: message });
  }
}

/**
 * GET /api/beneficiaries
 */
export async function handleGetBeneficiaries(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }
  const list = await getBeneficiaries(auth.userId);
  sendJson(res, 200, list);
}

/**
 * POST /api/beneficiaries
 */
export async function handlePostBeneficiaries(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }
  const rateLimit = checkRateLimit(auth.userId);
  if (!rateLimit.allowed) {
    sendJson(
      res,
      429,
      { error: "Too many write requests. Please try again later." },
      { "Retry-After": String(rateLimit.retryAfter) }
    );
    return;
  }

  const body = (await readBody(req)) as {
    name?: string;
    accountNumber?: string;
    ifsc?: string;
    bankName?: string;
  };
  const val = validateBeneficiary(
    body?.name || "",
    body?.accountNumber || "",
    body?.ifsc || ""
  );
  if (!val.isValid) {
    sendJson(res, 422, { error: "Invalid beneficiary details", details: val.errors });
    return;
  }

  const saved = await saveBeneficiary(auth.userId, {
    name: body!.name!,
    accountNumber: body!.accountNumber!,
    ifsc: body!.ifsc!,
    bankName: body?.bankName,
  });
  sendJson(res, 201, saved);
}

/**
 * GET /api/transfers
 */
export async function handleGetTransfers(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }
  const list = await getTransfers(auth.userId);
  sendJson(res, 200, list);
}

/**
 * POST /api/transfers
 * Runs in DB transaction, enforces idempotency, validates daily limit, overdraft prevention.
 */
export async function handlePostTransfers(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  const rateLimit = checkRateLimit(auth.userId);
  if (!rateLimit.allowed) {
    sendJson(
      res,
      429,
      { error: "Too many write requests. Please try again later." },
      { "Retry-After": String(rateLimit.retryAfter) }
    );
    return;
  }

  const headers = req.headers || {};
  const rawIdem = headers["idempotency-key"] || (req as RequestLike).headers?.["idempotency-key"];
  const idempotencyKey = typeof rawIdem === "string" ? rawIdem.trim() : "";
  if (!idempotencyKey) {
    sendJson(res, 400, {
      error: "Bad Request: Idempotency-Key header is required for fund transfers.",
    });
    return;
  }

  const body = (await readBody(req)) as {
    beneficiaryName?: string;
    accountNumber?: string;
    ifsc?: string;
    amount?: number;
    remark?: string;
  };

  if (!body) {
    sendJson(res, 400, { error: "Bad Request: Missing request payload" });
    return;
  }

  const benVal = validateBeneficiary(
    body.beneficiaryName || "",
    body.accountNumber || "",
    body.ifsc || ""
  );
  if (!benVal.isValid) {
    sendJson(res, 422, { error: "Invalid beneficiary details", details: benVal.errors });
    return;
  }

  const user = await getUserById(auth.userId);
  if (!user) {
    sendJson(res, 404, { error: "User not found" });
    return;
  }

  const amount = Number(body.amount);
  const pastTransfers = await getTransfers(auth.userId);
  const remainingDailyLimit = calculateRemainingDailyLimit(pastTransfers);

  const availableBalance = user.accounts?.availableBalance ?? 0;
  const amtVal = validateTransferAmount(amount, availableBalance, remainingDailyLimit);
  if (!amtVal.isValid) {
    sendJson(res, 422, { error: amtVal.error });
    return;
  }

  const referenceNumber = generateReferenceNumber();

  try {
    const result = await executeTransfer(auth.userId, {
      beneficiaryName: body.beneficiaryName!,
      accountNumber: body.accountNumber!,
      ifsc: body.ifsc!,
      amount,
      remark: body.remark,
      idempotencyKey,
      referenceNumber,
    });

    sendJson(res, 201, result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Transfer execution failed";
    sendJson(res, 422, { error: message });
  }
}

/**
 * GET /api/cards/settings
 */
export async function handleGetCardSettings(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  const settings = await getCardSettings(auth.userId);
  sendJson(res, 200, settings);
}

/**
 * POST /api/cards/settings
 */
export async function handlePostCardSettings(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  const body = (await readBody(req)) as {
    isFrozen?: boolean;
    internationalAllowed?: boolean;
    transactionLimit?: number;
  };

  const updated = await updateCardSettings(auth.userId, body || {});
  sendJson(res, 200, updated);
}

/**
 * POST /api/reset
 * Resets current user data to seed. Rate limited to 30 writes/min.
 */
export async function handlePostReset(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  // Rate limiting check
  const rateLimit = checkRateLimit(`reset:${auth.userId}`);
  if (!rateLimit.allowed) {
    sendJson(
      res,
      429,
      { error: "Too many write requests. Please try again later." },
      { "Retry-After": String(rateLimit.retryAfter ?? 60) }
    );
    return;
  }

  await resetUserToSeed(auth.userId);
  const refreshedUser = await getUserById(auth.userId);

  sendJson(res, 200, {
    ok: true,
    message: "User data reset to deterministic seed state",
    user: refreshedUser,
  });
}

/**
 * GET /api/applications
 * Returns active applications for the session user.
 */
export async function handleGetApplications(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  const applications = await getApplications(auth.userId);
  sendJson(res, 200, applications);
}

/**
 * POST /api/applications
 * Server-side underwriting and application creation.
 * Idempotent via Idempotency-Key header.
 */
export async function handlePostApplications(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  // Rate limiting per session
  const rateLimit = checkRateLimit(`apply:${auth.userId}`, 30);
  if (!rateLimit.allowed) {
    sendJson(
      res,
      429,
      { error: "Too many write requests. Please try again later." },
      { "Retry-After": String(rateLimit.retryAfter ?? 60) }
    );
    return;
  }

  const idempotencyKey = (
    req.headers["idempotency-key"] ||
    req.headers["x-idempotency-key"] ||
    ""
  ).toString().trim();

  // Check idempotency cache
  if (idempotencyKey) {
    const existing = await getApplicationByIdempotencyKey(idempotencyKey, auth.userId);
    if (existing) {
      sendJson(res, 200, { ok: true, application: existing, idempotent: true });
      return;
    }
  }

  const body = (await readBody(req)) as {
    productId?: string;
    amount?: number;
    tenureMonths?: number;
    purpose?: string;
    employerName?: string;
    uploadedDocuments?: string[];
  } | null;

  if (!body || !body.productId || typeof body.amount !== "number" || typeof body.tenureMonths !== "number") {
    sendJson(res, 400, {
      error: "Missing required fields: productId, amount, and tenureMonths are required.",
    });
    return;
  }

  const user = await getUserById(auth.userId);
  if (!user) {
    sendJson(res, 401, { error: "User profile not found" });
    return;
  }

  const productsCatalog = await getProducts();
  const product = productsCatalog.products.find((p) => p.id === body.productId);
  if (!product || product.category !== "loan") {
    sendJson(res, 400, { error: "Selected product is not an applicable loan." });
    return;
  }

  // Strict server-side eligibility check
  const eligibility = checkLoanEligibility(user, product);
  if (eligibility.result !== "eligible") {
    const failingCheck = eligibility.checks.find((c) => !c.pass);
    sendJson(res, 422, {
      error: "Server-side eligibility check failed: Not qualified for this loan.",
      result: eligibility.result,
      reason: failingCheck?.detail || "Eligibility requirements not met.",
      failingCheck,
    });
    return;
  }

  const minAmount = product.eligibility?.minLoanAmount ?? 50000;
  if (body.amount < minAmount) {
    sendJson(res, 422, {
      error: `Requested amount Rs ${body.amount} is below product minimum of Rs ${minAmount}.`,
      minAmount,
    });
    return;
  }

  const maxAmount = eligibility.maxAmount ?? 0;
  if (body.amount > maxAmount) {
    sendJson(res, 422, {
      error: `Requested amount Rs ${body.amount} exceeds pre-approved limit of Rs ${maxAmount}.`,
      maxAmount,
    });
    return;
  }

  const maxTenure = product.eligibility?.tenureMonths ?? 240;
  if (body.tenureMonths > maxTenure || body.tenureMonths < 12) {
    sendJson(res, 422, {
      error: `Requested tenure ${body.tenureMonths}m is outside allowed range (12m - ${maxTenure}m).`,
      maxTenure,
    });
    return;
  }

  const rate = eligibility.indicativeRate ?? 8.0;
  const emiCalc = calculateEmi(body.amount, rate, body.tenureMonths);

  const now = new Date();
  const yyyymmdd = now.toISOString().slice(0, 10).replace(/-/g, "");
  const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString(16).toUpperCase();
  const appId = `app-${yyyymmdd}-${randomSuffix}`;

  const application: LoanApplication = {
    id: appId,
    idempotencyKey: idempotencyKey || `auto-${Date.now()}-${randomSuffix}`,
    userId: user.id,
    productId: product.id,
    productName: product.name,
    amount: body.amount,
    tenureMonths: body.tenureMonths,
    purpose: body.purpose?.trim(),
    employerName: body.employerName?.trim(),
    indicativeRate: rate,
    estimatedEmi: emiCalc.emi,
    status: "Submitted",
    step: 1,
    submittedAt: now.toISOString(),
    updatedAt: now.toISOString(),
    uploadedDocuments: body.uploadedDocuments || [],
  };

  await saveApplication(application);
  sendJson(res, 201, { ok: true, application });
}

/**
 * POST /api/applications/advance
 * Fast-forwards an application through review and approval lifecycle.
 */
export async function handleAdvanceApplication(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  const body = (await readBody(req)) as { applicationId?: string } | null;
  const appId = body?.applicationId?.trim();
  if (!appId) {
    sendJson(res, 400, { error: "applicationId is required" });
    return;
  }

  try {
    const result = await advanceApplication(appId, auth.userId);
    sendJson(res, 200, {
      ok: true,
      application: result.application,
      user: result.user,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error advancing application";
    sendJson(res, 404, { error: msg });
  }
}

/**
 * POST /api/assistant
 * "Ask Prasanna" AI Assistant endpoint with session context, prompt sanitization,
 * rate limiting (10 queries/hr), and offline fallback.
 */
export async function handlePostAssistant(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const auth = authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: "Unauthorized: Active session required" });
    return;
  }

  const rateCheck = checkAssistantRateLimit(auth.userId);
  if (!rateCheck.allowed) {
    sendJson(
      res,
      429,
      {
        error: "Rate limit reached: Maximum 10 messages per hour. Please try again later.",
      },
      { "Retry-After": "3600" }
    );
    return;
  }

  const body = (await readBody(req)) as { message?: unknown } | null;
  const validation = sanitizeUserQuery(body?.message);

  if (!validation.isValid) {
    sendJson(res, 400, { error: validation.error || "Invalid message" });
    return;
  }

  const user = await getUserById(auth.userId);
  if (!user) {
    sendJson(res, 404, { error: "Session user not found" });
    return;
  }

  const productsResp = await getProducts();
  const response = await getAssistantResponse(
    validation.sanitized,
    user,
    productsResp.products
  );

  sendJson(res, 200, {
    reply: response.reply,
    isFallback: response.isFallback,
    remainingQueries: rateCheck.remaining,
  });
}

/**
 * GET /api/health
 * Observability endpoint returning uptime, database status, memory usage, and version.
 */
export async function handleGetHealth(
  _req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const dbStatus = isDatabaseMode() ? "connected" : "fallback_in_memory";
  sendJson(res, 200, {
    status: "ok",
    uptime: Math.floor(process.uptime()),
    database: dbStatus,
    memory: process.memoryUsage(),
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
}

/**
 * Central API dispatcher for Vite middleware and serverless routes.
 */
export async function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse
): Promise<boolean> {
  const urlObj = new URL(req.url || "/", "http://localhost");
  const pathname = urlObj.pathname;
  const method = (req.method || "GET").toUpperCase();

  // Strip trailing slash
  const cleanPath = pathname.length > 1 && pathname.endsWith("/")
    ? pathname.slice(0, -1)
    : pathname;

  if (cleanPath === "/api/session") {
    if (method === "GET") {
      await handleGetSession(req, res);
      return true;
    }
    if (method === "POST") {
      await handlePostSession(req, res);
      return true;
    }
    if (method === "DELETE") {
      await handleDeleteSession(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/users/me") {
    if (method === "GET") {
      await handleGetUsersMe(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/users") {
    if (method === "GET") {
      await handleGetUsers(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/products") {
    if (method === "GET") {
      await handleGetProducts(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/summary") {
    if (method === "GET") {
      await handleGetSummary(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/transactions") {
    if (method === "GET") {
      await handleGetTransactions(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/beneficiaries") {
    if (method === "GET") {
      await handleGetBeneficiaries(req, res);
      return true;
    }
    if (method === "POST") {
      await handlePostBeneficiaries(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/transfers") {
    if (method === "GET") {
      await handleGetTransfers(req, res);
      return true;
    }
    if (method === "POST") {
      await handlePostTransfers(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/cards/settings") {
    if (method === "GET") {
      await handleGetCardSettings(req, res);
      return true;
    }
    if (method === "POST") {
      await handlePostCardSettings(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/reset") {
    if (method === "POST") {
      await handlePostReset(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/applications/advance") {
    if (method === "POST") {
      await handleAdvanceApplication(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/assistant") {
    if (method === "POST") {
      await handlePostAssistant(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/applications") {
    if (method === "GET") {
      await handleGetApplications(req, res);
      return true;
    }
    if (method === "POST") {
      await handlePostApplications(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  if (cleanPath === "/api/health") {
    if (method === "GET") {
      await handleGetHealth(req, res);
      return true;
    }
    sendJson(res, 405, { error: "Method not allowed" });
    return true;
  }

  return false;
}
