import type { IncomingMessage, ServerResponse } from 'node:http';
import { enforceWriteRateLimit, readJsonBody, requireSession, sendJson } from '../lib/http.js';
import { DomainError, getStore } from '../lib/store.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const session = requireSession(req, res, 'customer');
  if (!session) return;
  if (!enforceWriteRateLimit(res, session.userId)) return;

  try {
    const body = await readJsonBody<{
      beneficiaryId?: string;
      amount?: number;
      note?: string;
      idempotencyKey?: string;
    }>(req);

    if (!body.beneficiaryId || typeof body.amount !== 'number') {
      sendJson(res, 400, { error: 'beneficiaryId and amount are required' });
      return;
    }

    const idempotencyKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim().length > 0
        ? body.idempotencyKey.trim()
        : `${session.userId}-${body.beneficiaryId}-${Date.now()}`;

    const transfer = await getStore().createTransfer({
      userId: session.userId,
      beneficiaryId: body.beneficiaryId,
      amount: body.amount,
      note: typeof body.note === 'string' ? body.note.slice(0, 120) : '',
      idempotencyKey,
    });

    sendJson(res, 201, { transfer });
  } catch (err) {
    if (err instanceof DomainError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Bad request' });
  }
}
