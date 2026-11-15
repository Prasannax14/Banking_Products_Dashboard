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
import { resetInMemoryStore } from "./db.js";
import {
  handleGetSession,
  handlePostSession,
  handleDeleteSession,
  handleGetUsersMe,
  handleGetProducts,
  handleGetSummary,
  handlePostReset,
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
});
