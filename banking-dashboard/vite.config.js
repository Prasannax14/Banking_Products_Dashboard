import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { handleApiRequest } from "./src/server/handlers.ts";

function serverlessApiPlugin() {
  return {
    name: "serverless-api-middleware",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith("/api/")) {
          try {
            const handled = await handleApiRequest(req, res);
            if (!handled) next();
          } catch (err) {
            console.error("API middleware error:", err);
            res.statusCode = 500;
            res.end(JSON.stringify({ error: "Internal server error" }));
          }
        } else {
          next();
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith("/api/")) {
          try {
            const handled = await handleApiRequest(req, res);
            if (!handled) next();
          } catch (err) {
            console.error("API preview middleware error:", err);
            res.statusCode = 500;
            res.end(JSON.stringify({ error: "Internal server error" }));
          }
        } else {
          next();
        }
      });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), serverlessApiPlugin()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
  },
});
