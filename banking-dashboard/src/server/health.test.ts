import { describe, it, expect } from "vitest";
import { handleGetHealth } from "./handlers.js";
import type { IncomingMessage, ServerResponse } from "node:http";

describe("Health Endpoint", () => {
  it("returns 200 OK with uptime, database status, memory usage, and version", async () => {
    let statusCode = 0;
    let headers: Record<string, string> = {};
    let payload = "";

    const req = {
      method: "GET",
      url: "/api/health",
      headers: {},
    } as unknown as IncomingMessage;

    const res = {
      writeHead(code: number, h: Record<string, string>) {
        statusCode = code;
        headers = h;
      },
      setHeader(k: string, v: string) {
        headers[k] = v;
      },
      end(data: string) {
        payload = data;
      },
    } as unknown as ServerResponse;

    await handleGetHealth(req, res);

    expect(statusCode).toBe(200);
    expect(headers["Content-Type"]).toBe("application/json");

    const data = JSON.parse(payload) as {
      status: string;
      uptime: number;
      database: string;
      memory: { rss: number; heapTotal: number; heapUsed: number };
      version: string;
      timestamp: string;
    };

    expect(data.status).toBe("ok");
    expect(typeof data.uptime).toBe("number");
    expect(["connected", "fallback_in_memory"]).toContain(data.database);
    expect(data.version).toBe("1.0.0");
    expect(data.memory).toHaveProperty("heapUsed");
    expect(typeof data.timestamp).toBe("string");
  });
});

