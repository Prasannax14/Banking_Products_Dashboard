import type { IncomingMessage, ServerResponse } from "node:http";
import {
  handleGetCardSettings,
  handlePostCardSettings,
  sendJson,
} from "../../banking-dashboard/src/server/handlers.js";

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || "GET").toUpperCase();
  if (method === "GET") {
    return handleGetCardSettings(req, res);
  }
  if (method === "POST") {
    return handlePostCardSettings(req, res);
  }
  sendJson(res, 405, { error: "Method not allowed" });
}

