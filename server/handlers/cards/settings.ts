import type { IncomingMessage, ServerResponse } from 'node:http';
import { enforceWriteRateLimit, readJsonBody, requireSession, sendJson } from '../../lib/http.js';
import { DomainError, getStore } from '../../lib/store.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const session = requireSession(req, res, 'customer');
  if (!session) return;

  const store = getStore();

  try {
    if (req.method === 'GET') {
      const settings = await store.getCardSettings(session.userId);
      sendJson(res, 200, { settings });
      return;
    }

    if (req.method === 'POST') {
      if (!enforceWriteRateLimit(res, session.userId)) return;
      const body = await readJsonBody<{
        frozen?: boolean;
        internationalEnabled?: boolean;
        perTransactionLimit?: number;
      }>(req);

      const settings = await store.updateCardSettings(session.userId, {
        frozen: body.frozen,
        internationalEnabled: body.internationalEnabled,
        perTransactionLimit: body.perTransactionLimit,
      });
      sendJson(res, 200, { settings });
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
