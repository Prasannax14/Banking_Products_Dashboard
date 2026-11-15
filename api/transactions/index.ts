import type { IncomingMessage, ServerResponse } from "node:http";
import { handleGetTransactions, sendJson } from "../../banking-dashboard/src/server/handlers.js";

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || "GET").toUpperCase();
  if (method === "GET") {
    return handleGetTransactions(req, res);
  }
  sendJson(res, 405, { error: "Method not allowed" });
}

