import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearRateLimits } from '../lib/rateLimit.js';
import { buildSeedTransactions } from '../lib/seedData.js';
import { DEMO_USERS } from '../../src/domain/users.js';
import sessionHandler from '../handlers/session.js';
import summaryHandler from '../handlers/summary.js';
import applicationsHandler from '../handlers/applications.js';
import beneficiariesHandler from '../handlers/beneficiaries.js';
import transfersHandler from '../handlers/transfers.js';
import transactionsHandler from '../handlers/transactions.js';
import cardSettingsHandler from '../handlers/cards/settings.js';
import resetHandler from '../handlers/reset.js';
import assistantHandler from '../handlers/assistant.js';
import staffOverviewHandler from '../handlers/staff/overview.js';

interface MockRes {
  statusCode: number;
  headers: Record<string, string | string[]>;
  body: string;
  writableEnded: boolean;
  setHeader: (name: string, value: string | string[]) => void;
  getHeader: (name: string) => string | string[] | undefined;
  end: (chunk?: string) => void;
}

function createMockReq(
  method: string,
  url: string,
  body?: unknown,
  cookie?: string
): IncomingMessage {
  const req = new EventEmitter() as IncomingMessage & { body?: unknown };
  req.method = method;
  req.url = url;
  req.headers = {};
  if (cookie) req.headers.cookie = cookie;
  if (body !== undefined) req.body = body;
  return req;
}

function createMockRes(): MockRes & ServerResponse {
  const res: MockRes = {
    statusCode: 200,
    headers: {},
    body: '',
    writableEnded: false,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    getHeader(name) {
      return this.headers[name.toLowerCase()];
    },
    end(chunk) {
      if (chunk) this.body += chunk;
      this.writableEnded = true;
    },
  };
  return res as unknown as MockRes & ServerResponse;
}

async function loginAs(userId: string): Promise<string> {
  const req = createMockReq('POST', '/api/session', { userId });
  const res = createMockRes();
  await sessionHandler(req, res);
  expect(res.statusCode).toBe(200);
  const setCookie = res.headers['set-cookie'];
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!raw) throw new Error('Expected Set-Cookie header');
  return raw.split(';')[0] ?? '';
}

describe('Seed data reconciliation', () => {
  it('reconciles 90-day transactions to accounts.availableBalance for all 7 users', () => {
    for (const user of DEMO_USERS) {
      const txs = buildSeedTransactions(user);
      expect(txs.length).toBeGreaterThan(5);
      // Newest transaction is first in array
      expect(txs[0]?.balanceAfter).toBe(user.accounts.availableBalance);
    }
  });
});

describe('API security, role separation, and business logic', () => {
  beforeEach(async () => {
    clearRateLimits();
    // Reset Gowtham & Imran & Karthik
    for (const uid of ['u-001', 'u-005', 'u-007']) {
      const cookie = await loginAs(uid);
      const req = createMockReq('POST', '/api/reset', {}, cookie);
      const res = createMockRes();
      await resetHandler(req, res);
    }
    clearRateLimits();
  });

  it('rejects missing or tampered session cookies with 401', async () => {
    const req1 = createMockReq('GET', '/api/summary');
    const res1 = createMockRes();
    await summaryHandler(req1, res1);
    expect(res1.statusCode).toBe(401);

    const cookie = await loginAs('u-001');
    const tampered = cookie.slice(0, -3) + 'XYZ';
    const req2 = createMockReq('GET', '/api/summary', undefined, tampered);
    const res2 = createMockRes();
    await summaryHandler(req2, res2);
    expect(res2.statusCode).toBe(401);
  });

  it('scopes /api/summary strictly to the session user regardless of query params', async () => {
    const karthikCookie = await loginAs('u-005');
    const req = createMockReq('GET', '/api/summary?user=u-001', undefined, karthikCookie);
    const res = createMockRes();
    await summaryHandler(req, res);
    expect(res.statusCode).toBe(200);
    const data = JSON.parse(res.body) as { user: { id: string; name: string } };
    expect(data.user.id).toBe('u-005');
    expect(data.user.name).toBe('Karthik');
  });

  it('enforces staff vs customer separation', async () => {
    const staffCookie = await loginAs('staff');
    const reqCust = createMockReq('GET', '/api/summary', undefined, staffCookie);
    const resCust = createMockRes();
    await summaryHandler(reqCust, resCust);
    expect(resCust.statusCode).toBe(403);

    const reqStaff = createMockReq('GET', '/api/staff/overview', undefined, staffCookie);
    const resStaff = createMockRes();
    await staffOverviewHandler(reqStaff, resStaff);
    expect(resStaff.statusCode).toBe(200);

    const custCookie = await loginAs('u-001');
    const reqCustToStaff = createMockReq('GET', '/api/staff/overview', undefined, custCookie);
    const resCustToStaff = createMockRes();
    await staffOverviewHandler(reqCustToStaff, resCustToStaff);
    expect(resCustToStaff.statusCode).toBe(403);
  });

  it('enforces server-side eligibility, maxAmount, idempotency, one-open-app, and withdraw', async () => {
    const imranCookie = await loginAs('u-007');
    const reqInelig = createMockReq(
      'POST',
      '/api/applications',
      { productId: 'ln-002', amount: 100000, tenureMonths: 24, purpose: 'Test', idempotencyKey: 'k1' },
      imranCookie
    );
    const resInelig = createMockRes();
    await applicationsHandler(reqInelig, resInelig);
    expect(resInelig.statusCode).toBe(400);

    const gowthamCookie = await loginAs('u-001');
    // Oversized amount > maxAmount for ln-002 (~2.47L)
    const reqOver = createMockReq(
      'POST',
      '/api/applications',
      { productId: 'ln-002', amount: 1000000, tenureMonths: 60, purpose: 'Too high', idempotencyKey: 'k2' },
      gowthamCookie
    );
    const resOver = createMockRes();
    await applicationsHandler(reqOver, resOver);
    expect(resOver.statusCode).toBe(400);

    // Valid application with idempotency
    const reqOk1 = createMockReq(
      'POST',
      '/api/applications',
      { productId: 'ln-002', amount: 150000, tenureMonths: 60, purpose: 'Home repair', idempotencyKey: 'idem-app-1' },
      gowthamCookie
    );
    const resOk1 = createMockRes();
    await applicationsHandler(reqOk1, resOk1);
    expect(resOk1.statusCode).toBe(201);
    const app1 = JSON.parse(resOk1.body).application;

    // Duplicate idempotency key returns same application
    const reqOk2 = createMockReq(
      'POST',
      '/api/applications',
      { productId: 'ln-002', amount: 150000, tenureMonths: 60, purpose: 'Home repair', idempotencyKey: 'idem-app-1' },
      gowthamCookie
    );
    const resOk2 = createMockRes();
    await applicationsHandler(reqOk2, resOk2);
    expect(resOk2.statusCode).toBe(201);
    expect(JSON.parse(resOk2.body).application.id).toBe(app1.id);

    // Second open application for same loan rejected with 409
    const reqDup = createMockReq(
      'POST',
      '/api/applications',
      { productId: 'ln-002', amount: 100000, tenureMonths: 60, purpose: 'Second', idempotencyKey: 'idem-app-2' },
      gowthamCookie
    );
    const resDup = createMockRes();
    await applicationsHandler(reqDup, resDup);
    expect(resDup.statusCode).toBe(409);

    // Withdraw
    const reqWithdraw = createMockReq(
      'PATCH',
      '/api/applications',
      { id: app1.id, action: 'withdraw' },
      gowthamCookie
    );
    const resWithdraw = createMockRes();
    await applicationsHandler(reqWithdraw, resWithdraw);
    expect(resWithdraw.statusCode).toBe(200);
    expect(JSON.parse(resWithdraw.body).application.status).toBe('Withdrawn');
  });

  it('enforces transfer overdraft, daily limit, idempotency, and ledger entry', async () => {
    const gowthamCookie = await loginAs('u-001');
    const benReq = createMockReq('GET', '/api/beneficiaries', undefined, gowthamCookie);
    const benRes = createMockRes();
    await beneficiariesHandler(benReq, benRes);
    const bens = JSON.parse(benRes.body).beneficiaries as Array<{ id: string }>;
    const benId = bens[0]!.id;

    // Overdraft (> 4,85,000, or > daily limit 1,00,000)
    const reqOver = createMockReq(
      'POST',
      '/api/transfers',
      { beneficiaryId: benId, amount: 150000, note: 'Over limit', idempotencyKey: 'trf-1' },
      gowthamCookie
    );
    const resOver = createMockRes();
    await transfersHandler(reqOver, resOver);
    expect(resOver.statusCode).toBe(400);

    // Overdraft below daily limit (Kavya has ₹12,640; ₹20,000 must fail overdraft check)
    const kavyaCookie = await loginAs('u-004');
    const kavyaBenReq = createMockReq('GET', '/api/beneficiaries', undefined, kavyaCookie);
    const kavyaBenRes = createMockRes();
    await beneficiariesHandler(kavyaBenReq, kavyaBenRes);
    const kavyaBenId = (JSON.parse(kavyaBenRes.body).beneficiaries as Array<{ id: string }>)[0]!.id;
    const reqKavyaOver = createMockReq(
      'POST',
      '/api/transfers',
      { beneficiaryId: kavyaBenId, amount: 20000, note: 'Overdraft', idempotencyKey: 'trf-kavya-over' },
      kavyaCookie
    );
    const resKavyaOver = createMockRes();
    await transfersHandler(reqKavyaOver, resKavyaOver);
    expect(resKavyaOver.statusCode).toBe(400);
    expect(resKavyaOver.body).toContain('Insufficient available balance');

    // Valid transfer ₹25,000 with idempotency
    const reqTrf1 = createMockReq(
      'POST',
      '/api/transfers',
      { beneficiaryId: benId, amount: 25000, note: 'Rent', idempotencyKey: 'trf-idem-1' },
      gowthamCookie
    );
    const resTrf1 = createMockRes();
    await transfersHandler(reqTrf1, resTrf1);
    expect(resTrf1.statusCode).toBe(201);
    const trf1 = JSON.parse(resTrf1.body).transfer;
    expect(trf1.balanceAfter).toBe(460000);

    // Replay same idempotency key does NOT double-spend
    const reqTrf2 = createMockReq(
      'POST',
      '/api/transfers',
      { beneficiaryId: benId, amount: 25000, note: 'Rent', idempotencyKey: 'trf-idem-1' },
      gowthamCookie
    );
    const resTrf2 = createMockRes();
    await transfersHandler(reqTrf2, resTrf2);
    expect(resTrf2.statusCode).toBe(201);
    expect(JSON.parse(resTrf2.body).transfer.balanceAfter).toBe(460000);

    // Ledger updated
    const txReq = createMockReq('GET', '/api/transactions', undefined, gowthamCookie);
    const txRes = createMockRes();
    await transactionsHandler(txReq, txRes);
    const txs = JSON.parse(txRes.body).transactions as Array<{ amount: number; reference: string }>;
    expect(txs[0]?.reference).toBe(trf1.reference);
    expect(txs[0]?.amount).toBe(25000);
  });

  it('persists card settings and rate-limits writes at 30/min', async () => {
    const cookie = await loginAs('u-001');
    const reqSet = createMockReq(
      'POST',
      '/api/cards/settings',
      { frozen: true, internationalEnabled: false, perTransactionLimit: 25000 },
      cookie
    );
    const resSet = createMockRes();
    await cardSettingsHandler(reqSet, resSet);
    expect(resSet.statusCode).toBe(200);
    expect(JSON.parse(resSet.body).settings.frozen).toBe(true);

    // Exhaust remaining 29 writes -> 31st should return 429
    let got429 = false;
    for (let i = 0; i < 31; i += 1) {
      const r = createMockReq('POST', '/api/cards/settings', { frozen: i % 2 === 0 }, cookie);
      const s = createMockRes();
      await cardSettingsHandler(r, s);
      if (s.statusCode === 429) {
        got429 = true;
        expect(s.headers['retry-after']).toBeDefined();
        break;
      }
    }
    expect(got429).toBe(true);
  });

  it('assistant returns offline answer when ANTHROPIC_API_KEY is unset and enforces 10/hr limit', async () => {
    const prevKey = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      const cookie = await loginAs('u-001');
      const req = createMockReq('POST', '/api/assistant', { question: 'What is my balance?' }, cookie);
      const res = createMockRes();
      await assistantHandler(req, res);
      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res.body) as { answer: string; mode: string };
      expect(data.mode).toBe('offline');
      expect(data.answer).toContain('Offline answer');
      expect(data.answer).toContain('₹4,85,000');

      let got429 = false;
      for (let i = 0; i < 11; i += 1) {
        const r = createMockReq('POST', '/api/assistant', { question: 'Balance?' }, cookie);
        const s = createMockRes();
        await assistantHandler(r, s);
        if (s.statusCode === 429) {
          got429 = true;
          break;
        }
      }
      expect(got429).toBe(true);
    } finally {
      if (prevKey !== undefined) process.env.ANTHROPIC_API_KEY = prevKey;
    }
  });
});
