import type { IncomingMessage, ServerResponse } from 'node:http';
import { enforceWriteRateLimit, readJsonBody, requireSession, sendJson } from '../lib/http.js';
import { DomainError, getStore } from '../lib/store.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const session = requireSession(req, res, 'customer');
  if (!session) return;

  const store = getStore();

  try {
    if (req.method === 'GET') {
      const applications = await store.getApplications(session.userId);
      sendJson(res, 200, { applications });
      return;
    }

    if (!enforceWriteRateLimit(res, session.userId)) return;

    if (req.method === 'POST') {
      const body = await readJsonBody<{
        productId?: string;
        amount?: number;
        tenureMonths?: number;
        purpose?: string;
        idempotencyKey?: string;
      }>(req);

      if (!body.productId || typeof body.amount !== 'number' || typeof body.tenureMonths !== 'number') {
        sendJson(res, 400, { error: 'productId, amount, and tenureMonths are required' });
        return;
      }
      const idempotencyKey =
        typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim().length > 0
          ? body.idempotencyKey.trim()
          : `${session.userId}-${body.productId}-${Date.now()}`;

      const application = await store.createApplication({
        userId: session.userId,
        productId: body.productId,
        amount: body.amount,
        tenureMonths: body.tenureMonths,
        purpose: typeof body.purpose === 'string' ? body.purpose : '',
        idempotencyKey,
      });

      sendJson(res, 201, { application });
      return;
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody<{ id?: string; action?: 'fast_forward' | 'withdraw' }>(req);
      if (!body.id || (body.action !== 'fast_forward' && body.action !== 'withdraw')) {
        sendJson(res, 400, { error: 'id and action (fast_forward | withdraw) are required' });
        return;
      }
      const application = await store.advanceApplication(session.userId, body.id, body.action);
      sendJson(res, 200, { application });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    if (err instanceof DomainError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Bad request' });
  }
}
