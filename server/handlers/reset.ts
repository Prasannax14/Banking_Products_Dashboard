import type { IncomingMessage, ServerResponse } from 'node:http';
import { enforceWriteRateLimit, requireSession, sendJson } from '../lib/http.js';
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
    const user = await getStore().resetUser(session.userId);
    sendJson(res, 200, { ok: true, user });
  } catch (err) {
    if (err instanceof DomainError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    sendJson(res, 500, { error: 'Failed to reset user data' });
  }
}
