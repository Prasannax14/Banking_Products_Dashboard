import type { IncomingMessage, ServerResponse } from "node:http";
import {
  handleGetSession,
  handlePostSession,
  handleDeleteSession,
  sendJson,
} from "./banking-dashboard/src/server/handlers.js";

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || "GET").toUpperCase();
  if (method === "GET") {
    return handleGetSession(req, res);
  }
  if (method === "POST") {
    return handlePostSession(req, res);
  }
  if (method === "DELETE") {
    return handleDeleteSession(req, res);
  }
  sendJson(res, 405, { error: "Method not allowed" });
}
