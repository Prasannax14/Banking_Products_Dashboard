import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJsonBody, sendJson } from '../lib/http.js';
import {
  clearSessionCookie,
  MissingSecretError,
  readAndRefreshSession,
  setSessionCookie,
} from '../lib/session.js';
import { getStore } from '../lib/store.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (req.method === 'GET') {
      const session = readAndRefreshSession(req, res);
      if (!session) {
        sendJson(res, 200, { authenticated: false, userId: null, role: null, exp: null });
        return;
      }
      sendJson(res, 200, {
        authenticated: true,
        userId: session.userId,
        role: session.role,
        exp: session.exp,
      });
      return;
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{ userId?: string }>(req);
      const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
      if (!userId) {
        sendJson(res, 400, { error: 'userId is required' });
        return;
      }

      if (userId === 'staff') {
        const session = setSessionCookie(req, res, { userId: 'staff', role: 'staff' });
        sendJson(res, 200, {
          authenticated: true,
          userId: session.userId,
          role: session.role,
          exp: session.exp,
        });
        return;
      }

      const store = getStore();
      const user = await store.getUser(userId);
      if (!user) {
        sendJson(res, 404, { error: 'Demo user not found' });
        return;
      }

      const session = setSessionCookie(req, res, { userId: user.id, role: 'customer' });
      sendJson(res, 200, {
        authenticated: true,
        userId: session.userId,
        role: session.role,
        exp: session.exp,
      });
      return;
    }

    if (req.method === 'DELETE') {
      clearSessionCookie(req, res);
      sendJson(res, 200, { authenticated: false, userId: null, role: null });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    if (err instanceof MissingSecretError) {
      sendJson(res, 500, { error: err.message });
      return;
    }
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Bad request' });
  }
}
