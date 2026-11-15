import { describe, it, expect, beforeEach } from "vitest";
import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  signSession,
  verifySession,
  serializeSessionCookie,
  SESSION_COOKIE_NAME,
} from "./session.js";
import { resetRateLimits } from "./rateLimit.js";
import { resetInMemoryStore, getUserById } from "./db.js";
import {
  handleGetSession,
  handlePostSession,
  handleDeleteSession,
  handleGetUsersMe,
  handleGetProducts,
  handleGetSummary,
  handlePostReset,
  handleGetApplications,
  handlePostApplications,
  handleAdvanceApplication,
  handleGetTransactions,
  handleGetBeneficiaries,
  handlePostBeneficiaries,
  handleGetTransfers,
  handlePostTransfers,
  handleGetCardSettings,
  handlePostCardSettings,
  handleApiRequest,
} from "./handlers.js";

// Lightweight mock request and response utilities
interface MockResponse extends Partial<ServerResponse> {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  status: (code: number) => MockResponse;
  json: (data: any) => MockResponse;
  getJson: () => any;
}

function createMockReq(options: {
  method?: string;
  url?: string;
  headers?: Record<string, string>;
  body?: unknown;
}): IncomingMessage {
  const req = new EventEmitter() as any;
  req.method = options.method || "GET";
  req.url = options.url || "/";
  req.headers = options.headers || {};
  req.body = options.body;
  return req;
}

function createMockRes(): MockResponse {
  return {
    statusCode: 200,
    headers: {},
    body: "",
    writeHead(status: number, headers?: any) {
      this.statusCode = status;
      if (headers) {
        for (const [k, v] of Object.entries(headers)) {
          this.headers[k.toLowerCase()] = String(v);
        }
      }
      return this as any;
    },
    setHeader(key: string, value: any) {
      this.headers[key.toLowerCase()] = String(value);
      return this as any;
    },
    getHeader(key: string) {
      return this.headers[key.toLowerCase()];
    },
    end(chunk?: any) {
      if (chunk) this.body = typeof chunk === "string" ? chunk : chunk.toString();
      return this as any;
    },
    status(code: number) {
      this.statusCode = code;
      return this as any;
    },
    json(data: any) {
      this.body = JSON.stringify(data);
      return this as any;
    },
    getJson() {
      return this.body ? JSON.parse(this.body) : null;
    },
  };
}

describe("Phase 10: Backend and Session Security", () => {
  beforeEach(() => {
    resetRateLimits();
    resetInMemoryStore();
  });

  describe("Session Sign, Verify and Tamper Rejection", () => {
    it("signs and successfully verifies a valid session token", () => {
      const token = signSession("usr-001");
      const verified = verifySession(token);
      expect(verified).not.toBeNull();
      expect(verified?.userId).toBe("usr-001");
    });

    it("rejects tampered session tokens", () => {
      const token = signSession("usr-001");
      const parts = token.split(".");
      expect(parts.length).toBe(3);

      // Attempt 1: Tampered user id
      const tamperedUser = `usr-002.${parts[1]}.${parts[2]}`;
      expect(verifySession(tamperedUser)).toBeNull();

      // Attempt 2: Tampered expiration
      const tamperedExpiry = `${parts[0]}.${Date.now() + 9999999}.${parts[2]}`;
      expect(verifySession(tamperedExpiry)).toBeNull();

      // Attempt 3: Tampered signature string
      const tamperedSignature = `${parts[0]}.${parts[1]}.badsignature1234567890`;
      expect(verifySession(tamperedSignature)).toBeNull();
    });

    it("rejects expired session tokens", () => {
      // Create a token that expired 10 seconds ago
      const token = signSession("usr-001", undefined, -10000);
      expect(verifySession(token)).toBeNull();
    });

    it("rejects malformed or empty tokens", () => {
      expect(verifySession(null)).toBeNull();
      expect(verifySession("")).toBeNull();
      expect(verifySession("invalid.format")).toBeNull();
    });
  });

  describe("Authentication Guard (401 Without Session Cookie)", () => {
    it("returns 401 on GET /api/users/me when cookie is missing", async () => {
      const req = createMockReq({ url: "/api/users/me" });
      const res = createMockRes();
      await handleGetUsersMe(req, res as any);

      expect(res.statusCode).toBe(401);
      expect(res.getJson().error).toMatch(/Unauthorized/i);
    });

    it("returns 401 on GET /api/summary when cookie is missing", async () => {
      const req = createMockReq({ url: "/api/summary" });
      const res = createMockRes();
      await handleGetSummary(req, res as any);

      expect(res.statusCode).toBe(401);
      expect(res.getJson().error).toMatch(/Unauthorized/i);
    });

    it("returns 401 on POST /api/reset when cookie is missing", async () => {
      const req = createMockReq({ method: "POST", url: "/api/reset" });
      const res = createMockRes();
      await handlePostReset(req, res as any);

      expect(res.statusCode).toBe(401);
      expect(res.getJson().error).toMatch(/Unauthorized/i);
    });

    it("returns 401 when cookie signature is tampered", async () => {
      const validCookie = serializeSessionCookie("usr-001");
      const tamperedCookie = validCookie.replace("usr-001", "usr-002");

      const req = createMockReq({
        url: "/api/users/me",
        headers: { cookie: tamperedCookie },
      });
      const res = createMockRes();
      await handleGetUsersMe(req, res as any);

      expect(res.statusCode).toBe(401);
    });
  });

  describe("User Data Isolation (A user can NEVER read another user's data)", () => {
    it("strictly returns session user's data and ignores client-provided user IDs", async () => {
      // User 1 (Gowtham) logs in
      const cookieUser1 = serializeSessionCookie("u-001");

      // User 1 tries to query User 2's data via query param or spoofed header
      const req = createMockReq({
        url: "/api/users/me?userId=u-002",
        headers: { cookie: cookieUser1 },
      });
      const res = createMockRes();
      await handleGetUsersMe(req, res as any);

      expect(res.statusCode).toBe(200);
      const json = res.getJson();
      expect(json.user.id).toBe("u-001");
      expect(json.user.name).toBe("Gowtham");
      expect(json.user.id).not.toBe("u-002");
    });

    it("strictly scopes summary to authenticated session user", async () => {
      // User 2 (Divya) logs in
      const cookieUser2 = serializeSessionCookie("u-002");

      const req = createMockReq({
        url: "/api/summary?userId=u-001",
        headers: { cookie: cookieUser2 },
      });
      const res = createMockRes();
      await handleGetSummary(req, res as any);

      expect(res.statusCode).toBe(200);
      const summary = res.getJson();
      expect(summary.user.id).toBe("u-002");
      expect(summary.user.name).toBe("Divya");
    });
  });

  describe("Rate Limiting (429 on write endpoints)", () => {
    it("permits up to 30 write requests per minute, then returns 429 with Retry-After header", async () => {
      const cookie = serializeSessionCookie("u-001");

      // Run 30 reset requests (allowed limit)
      for (let i = 0; i < 30; i++) {
        const req = createMockReq({
          method: "POST",
          url: "/api/reset",
          headers: { cookie },
        });
        const res = createMockRes();
        await handlePostReset(req, res as any);
        expect(res.statusCode).toBe(200);
      }

      // 31st request must trigger 429
      const blockedReq = createMockReq({
        method: "POST",
        url: "/api/reset",
        headers: { cookie },
      });
      const blockedRes = createMockRes();
      await handlePostReset(blockedReq, blockedRes as any);

      expect(blockedRes.statusCode).toBe(429);
      expect(blockedRes.headers["retry-after"]).toBeDefined();
      expect(Number(blockedRes.headers["retry-after"])).toBeGreaterThan(0);
      expect(blockedRes.getJson().error).toMatch(/Too many/i);
    });
  });

  describe("Session Lifecycle & Public Endpoints", () => {
    it("GET /api/session returns active user when authenticated and null when not", async () => {
      // Unauthenticated
      const unauthReq = createMockReq({ url: "/api/session" });
      const unauthRes = createMockRes();
      await handleGetSession(unauthReq, unauthRes as any);
      expect(unauthRes.statusCode).toBe(200);
      expect(unauthRes.getJson().authenticated).toBe(false);
      expect(unauthRes.getJson().user).toBeNull();

      // Authenticated with valid cookie
      const cookie = serializeSessionCookie("u-001");
      const authReq = createMockReq({
        url: "/api/session",
        headers: { cookie },
      });
      const authRes = createMockRes();
      await handleGetSession(authReq, authRes as any);
      expect(authRes.statusCode).toBe(200);
      expect(authRes.getJson().authenticated).toBe(true);
      expect(authRes.getJson().user.id).toBe("u-001");
      expect(authRes.headers["set-cookie"]).toBeDefined();
    });

    it("POST /api/session logs in demo user and returns Set-Cookie header", async () => {
      const req = createMockReq({
        method: "POST",
        url: "/api/session",
        body: { userId: "u-002" },
      });
      const res = createMockRes();
      await handlePostSession(req, res as any);

      expect(res.statusCode).toBe(200);
      const json = res.getJson();
      expect(json.ok).toBe(true);
      expect(json.user.id).toBe("u-002");
      expect(res.headers["set-cookie"]).toContain(SESSION_COOKIE_NAME);
      expect(res.headers["set-cookie"]).toContain("HttpOnly");
      expect(res.headers["set-cookie"]).toContain("SameSite=Lax");
    });

    it("DELETE /api/session clears session cookie", async () => {
      const req = createMockReq({
        method: "DELETE",
        url: "/api/session",
      });
      const res = createMockRes();
      await handleDeleteSession(req, res as any);

      expect(res.statusCode).toBe(200);
      expect(res.headers["set-cookie"]).toContain("Max-Age=0");
    });

    it("GET /api/products returns catalog without session", async () => {
      const req = createMockReq({ url: "/api/products" });
      const res = createMockRes();
      await handleGetProducts(req, res as any);

      expect(res.statusCode).toBe(200);
      const catalog = res.getJson();
      expect(catalog.bank.name).toBe("Prasanna");
      expect(catalog.products.length).toBeGreaterThan(0);
    });

    it("Central router dispatches properly", async () => {
      const req = createMockReq({ url: "/api/products" });
      const res = createMockRes();
      const handled = await handleApiRequest(req, res as any);
      expect(handled).toBe(true);
      expect(res.statusCode).toBe(200);
    });
  });

  describe("Phase 11: Loan Applications and Lifecycle State Machine", () => {
    it("submits an eligible loan application (happy path)", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "POST",
        url: "/api/applications",
        headers: { cookie, "idempotency-key": "app-test-key-1" },
        body: {
          productId: "ln-002",
          amount: 200000,
          tenureMonths: 36,
          purpose: "Asset acquisition",
          employerName: "Tech Corp",
          uploadedDocuments: ["Last 3 months payslips"],
        },
      });
      const res = createMockRes();
      await handlePostApplications(req, res as any);

      expect(res.statusCode).toBe(201);
      const data = res.getJson();
      expect(data.ok).toBe(true);
      expect(data.application.id).toMatch(/^app-\d{8}-[A-F0-9]+$/);
      expect(data.application.status).toBe("Submitted");
      expect(data.application.step).toBe(1);
      expect(data.application.amount).toBe(200000);
      expect(data.application.estimatedEmi).toBeGreaterThan(0);

      // Verify GET /api/applications returns the submitted application
      const listReq = createMockReq({ url: "/api/applications", headers: { cookie } });
      const listRes = createMockRes();
      await handleGetApplications(listReq, listRes as any);
      expect(listRes.statusCode).toBe(200);
      const apps = listRes.getJson();
      expect(Array.isArray(apps)).toBe(true);
      expect(apps.length).toBeGreaterThan(0);
      expect(apps[0].id).toBe(data.application.id);
    });

    it("rejects application with 422 when server eligibility fails", async () => {
      // User u-007 (Imran) has KYC Pending, not eligible for loans
      const cookie = serializeSessionCookie("u-007");
      const req = createMockReq({
        method: "POST",
        url: "/api/applications",
        headers: { cookie },
        body: {
          productId: "ln-002",
          amount: 100000,
          tenureMonths: 24,
        },
      });
      const res = createMockRes();
      await handlePostApplications(req, res as any);

      expect(res.statusCode).toBe(422);
      const data = res.getJson();
      expect(data.error).toMatch(/Server-side eligibility check failed/i);
      expect(data.reason).toMatch(/KYC/i);
    });

    it("rejects application with 422 when amount exceeds pre-approved limit", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "POST",
        url: "/api/applications",
        headers: { cookie },
        body: {
          productId: "ln-002",
          amount: 99000000, // 9.9 Crore, exceeds capacity
          tenureMonths: 36,
        },
      });
      const res = createMockRes();
      await handlePostApplications(req, res as any);

      expect(res.statusCode).toBe(422);
      expect(res.getJson().error).toMatch(/exceeds/i);
    });

    it("enforces idempotency: same Idempotency-Key returns existing application", async () => {
      const cookie = serializeSessionCookie("u-001");
      const idemKey = "idempotent-unique-test-key-999";

      // First submission
      const req1 = createMockReq({
        method: "POST",
        url: "/api/applications",
        headers: { cookie, "idempotency-key": idemKey },
        body: {
          productId: "ln-002",
          amount: 200000,
          tenureMonths: 24,
        },
      });
      const res1 = createMockRes();
      await handlePostApplications(req1, res1 as any);
      expect(res1.statusCode).toBe(201);
      const app1 = res1.getJson().application;

      // Duplicate submission with same key
      const req2 = createMockReq({
        method: "POST",
        url: "/api/applications",
        headers: { cookie, "idempotency-key": idemKey },
        body: {
          productId: "ln-002",
          amount: 200000,
          tenureMonths: 24,
        },
      });
      const res2 = createMockRes();
      await handlePostApplications(req2, res2 as any);
      expect(res2.statusCode).toBe(200);
      const res2Json = res2.getJson();
      expect(res2Json.idempotent).toBe(true);
      expect(res2Json.application.id).toBe(app1.id);
    });

    it("fast-forwards application through lifecycle to Approved and updates user holdings", async () => {
      const cookie = serializeSessionCookie("u-001");

      // 1. Submit application for ln-002 (Personal Loan)
      const subReq = createMockReq({
        method: "POST",
        url: "/api/applications",
        headers: { cookie },
        body: {
          productId: "ln-002",
          amount: 200000,
          tenureMonths: 36,
        },
      });
      const subRes = createMockRes();
      await handlePostApplications(subReq, subRes as any);
      expect(subRes.statusCode).toBe(201);
      const appId = subRes.getJson().application.id;

      // 2. Advance to "Under review"
      const adv1Req = createMockReq({
        method: "POST",
        url: "/api/applications/advance",
        headers: { cookie },
        body: { applicationId: appId },
      });
      const adv1Res = createMockRes();
      await handleAdvanceApplication(adv1Req, adv1Res as any);
      expect(adv1Res.statusCode).toBe(200);
      expect(adv1Res.getJson().application.status).toBe("Under review");
      expect(adv1Res.getJson().application.step).toBe(2);

      // Verify holdings NOT yet active for ln-002
      let user = (await getUserById("u-001"))!;
      expect(user.holdings?.["ln-002"]).toBeUndefined();

      // 3. Advance to "Approved"
      const adv2Req = createMockReq({
        method: "POST",
        url: "/api/applications/advance",
        headers: { cookie },
        body: { applicationId: appId },
      });
      const adv2Res = createMockRes();
      await handleAdvanceApplication(adv2Req, adv2Res as any);
      expect(adv2Res.statusCode).toBe(200);
      const adv2Data = adv2Res.getJson();
      expect(adv2Data.application.status).toBe("Approved");
      expect(adv2Data.application.step).toBe(3);
      expect(adv2Data.application.sanctionedAccountNumber).toBeDefined();

      // Verify user holding is now ACTIVE for ln-002!
      user = (await getUserById("u-001"))!;
      expect(user.holdings?.["ln-002"]).toBe("Active");
    });
  });

  describe("Transactions API (GET /api/transactions)", () => {
    it("returns 401 when no session cookie is provided", async () => {
      const req = createMockReq({
        method: "GET",
        url: "/api/transactions",
      });
      const res = createMockRes();
      await handleGetTransactions(req, res as any);
      expect(res.statusCode).toBe(401);
      expect(res.getJson().error).toMatch(/unauthorized/i);
    });

    it("returns 200 with deterministic transactions list for session user", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "GET",
        url: "/api/transactions",
        headers: { cookie },
      });
      const res = createMockRes();
      await handleGetTransactions(req, res as any);
      expect(res.statusCode).toBe(200);

      const txs = res.getJson();
      expect(Array.isArray(txs)).toBe(true);
      expect(txs.length).toBeGreaterThanOrEqual(20);

      // Gowtham's transactions
      expect(txs.every((t: any) => t.userId === "u-001")).toBe(true);
      expect(txs[0].balanceAfter).toBe(485000); // Most recent transaction matches ending balance
    });

    it("strictly isolates user transactions: a user never sees another user's ledger", async () => {
      const cookieKavya = serializeSessionCookie("u-004");
      const req = createMockReq({
        method: "GET",
        url: "/api/transactions",
        headers: { cookie: cookieKavya },
      });
      const res = createMockRes();
      await handleGetTransactions(req, res as any);
      expect(res.statusCode).toBe(200);

      const txs = res.getJson();
      expect(txs.every((t: any) => t.userId === "u-004")).toBe(true);
      expect(txs.some((t: any) => t.userId === "u-001")).toBe(false);
    });
  });

  describe("Beneficiaries API (GET & POST /api/beneficiaries)", () => {
    it("returns 401 when no session cookie is provided", async () => {
      const req = createMockReq({ method: "GET", url: "/api/beneficiaries" });
      const res = createMockRes();
      await handleGetBeneficiaries(req, res as any);
      expect(res.statusCode).toBe(401);
    });

    it("returns seeded beneficiaries for session user", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "GET",
        url: "/api/beneficiaries",
        headers: { cookie },
      });
      const res = createMockRes();
      await handleGetBeneficiaries(req, res as any);
      expect(res.statusCode).toBe(200);
      const list = res.getJson();
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list[0].name).toBe("Ramesh Sharma");
    });

    it("creates a new beneficiary with validation", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "POST",
        url: "/api/beneficiaries",
        headers: { cookie },
        body: {
          name: "Anita Desai",
          accountNumber: "55443322110099",
          ifsc: "SBIN0001234",
          bankName: "State Bank of India",
        },
      });
      const res = createMockRes();
      await handlePostBeneficiaries(req, res as any);
      expect(res.statusCode).toBe(201);
      expect(res.getJson().name).toBe("Anita Desai");
    });

    it("rejects invalid beneficiary format with 422", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "POST",
        url: "/api/beneficiaries",
        headers: { cookie },
        body: {
          name: "A",
          accountNumber: "123", // too short
          ifsc: "INVALID",
        },
      });
      const res = createMockRes();
      await handlePostBeneficiaries(req, res as any);
      expect(res.statusCode).toBe(422);
    });
  });

  describe("Fund Transfers API (POST /api/transfers)", () => {
    it("returns transfer history via handleGetTransfers", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "GET",
        url: "/api/transfers",
        headers: { cookie },
      });
      const res = createMockRes();
      await handleGetTransfers(req, res as any);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.getJson())).toBe(true);
    });

    it("rejects request without session with 401", async () => {
      const req = createMockReq({ method: "POST", url: "/api/transfers" });
      const res = createMockRes();
      await handlePostTransfers(req, res as any);
      expect(res.statusCode).toBe(401);
    });

    it("requires Idempotency-Key header", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "POST",
        url: "/api/transfers",
        headers: { cookie },
        body: {
          beneficiaryName: "Ramesh Sharma",
          accountNumber: "98765432101234",
          ifsc: "PRAS0001234",
          amount: 5000,
        },
      });
      const res = createMockRes();
      await handlePostTransfers(req, res as any);
      expect(res.statusCode).toBe(400);
      expect(res.getJson().error).toMatch(/Idempotency-Key/i);
    });

    it("rejects overdraft attempt with 422 (overdraft is impossible)", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "POST",
        url: "/api/transfers",
        headers: { cookie, "idempotency-key": "overdraft-test-key-1" },
        body: {
          beneficiaryName: "Ramesh Sharma",
          accountNumber: "98765432101234",
          ifsc: "PRAS0001234",
          amount: 999999999, // 99 Crore, exceeds available balance
        },
      });
      const res = createMockRes();
      await handlePostTransfers(req, res as any);
      expect(res.statusCode).toBe(422);
      expect(res.getJson().error).toMatch(/insufficient/i);
    });

    it("executes transfer, debits balance, and writes debit transaction", async () => {
      const cookie = serializeSessionCookie("u-001");
      const userBefore = (await getUserById("u-001"))!;
      const startBalance = userBefore.accounts?.availableBalance ?? 0;
      const transferAmt = 15000;

      const req = createMockReq({
        method: "POST",
        url: "/api/transfers",
        headers: { cookie, "idempotency-key": "valid-transfer-key-123" },
        body: {
          beneficiaryName: "Ramesh Sharma",
          accountNumber: "98765432101234",
          ifsc: "PRAS0001234",
          amount: transferAmt,
          remark: "Office rent contribution",
        },
      });
      const res = createMockRes();
      await handlePostTransfers(req, res as any);
      expect(res.statusCode).toBe(201);

      const data = res.getJson();
      expect(data.updatedBalance).toBe(startBalance - transferAmt);
      expect(data.transfer.referenceNumber).toMatch(/^TRF-/);

      // Verify balance in db
      const userAfter = (await getUserById("u-001"))!;
      expect(userAfter.accounts?.availableBalance).toBe(startBalance - transferAmt);
    });

    it("enforces idempotency: duplicate submission does not double debit", async () => {
      const cookie = serializeSessionCookie("u-001");
      const idemKey = "repeat-transfer-key-456";
      const transferAmt = 5000;

      const userBefore = (await getUserById("u-001"))!;
      const startBalance = userBefore.accounts?.availableBalance ?? 0;

      // 1st request
      const req1 = createMockReq({
        method: "POST",
        url: "/api/transfers",
        headers: { cookie, "idempotency-key": idemKey },
        body: {
          beneficiaryName: "Ramesh Sharma",
          accountNumber: "98765432101234",
          ifsc: "PRAS0001234",
          amount: transferAmt,
        },
      });
      const res1 = createMockRes();
      await handlePostTransfers(req1, res1 as any);
      expect(res1.statusCode).toBe(201);

      // 2nd request with exact same idempotency key
      const req2 = createMockReq({
        method: "POST",
        url: "/api/transfers",
        headers: { cookie, "idempotency-key": idemKey },
        body: {
          beneficiaryName: "Ramesh Sharma",
          accountNumber: "98765432101234",
          ifsc: "PRAS0001234",
          amount: transferAmt,
        },
      });
      const res2 = createMockRes();
      await handlePostTransfers(req2, res2 as any);
      expect(res2.statusCode).toBe(201); // Replay returns original transfer

      // Crucial: balance was ONLY debited ONCE!
      const userAfter = (await getUserById("u-001"))!;
      expect(userAfter.accounts?.availableBalance).toBe(startBalance - transferAmt);
    });
  });

  describe("Card Controls API (/api/cards/settings)", () => {
    it("fetches default card settings for session user", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "GET",
        url: "/api/cards/settings",
        headers: { cookie },
      });
      const res = createMockRes();
      await handleGetCardSettings(req, res as any);
      expect(res.statusCode).toBe(200);

      const settings = res.getJson();
      expect(settings.isFrozen).toBe(false);
      expect(settings.internationalAllowed).toBe(false);
      expect(settings.transactionLimit).toBe(50000);
    });

    it("persists card freeze and limits", async () => {
      const cookie = serializeSessionCookie("u-001");
      const req = createMockReq({
        method: "POST",
        url: "/api/cards/settings",
        headers: { cookie },
        body: {
          isFrozen: true,
          internationalAllowed: true,
          transactionLimit: 75000,
        },
      });
      const res = createMockRes();
      await handlePostCardSettings(req, res as any);
      expect(res.statusCode).toBe(200);

      const updated = res.getJson();
      expect(updated.isFrozen).toBe(true);
      expect(updated.internationalAllowed).toBe(true);
      expect(updated.transactionLimit).toBe(75000);

      // Verify persistent read back
      const readReq = createMockReq({
        method: "GET",
        url: "/api/cards/settings",
        headers: { cookie },
      });
      const readRes = createMockRes();
      await handleGetCardSettings(readReq, readRes as any);
      expect(readRes.getJson().isFrozen).toBe(true);
    });
  });
});
