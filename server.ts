import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  extractGeminiError,
  runAnswerKeyExtraction,
  runPageExtraction,
  setApiSecurityHeaders,
  validatePages,
} from "./api/_extraction.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Basic security headers for API responses
  app.use("/api", (_req, res, next) => {
    setApiSecurityHeaders(res);
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      runtime: "express",
    });
  });

  app.post("/api/extract/pages", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets (or Vercel Environment Variables).",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const examPattern = body?.examPattern === "advanced" ? "advanced" : "mains";
    const previousContext =
      typeof body?.previousContext === "string" ? body.previousContext.slice(0, 600) : "";

    const validated = validatePages(body?.pages);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    try {
      const parsed = await runPageExtraction({
        examPattern,
        previousContext,
        pages: validated.pages,
      });
      res.json(parsed);
    } catch (err) {
      console.error("[extract/pages] error:", err);
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post("/api/extract/answer-key", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets (or Vercel Environment Variables).",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawText = typeof body?.text === "string" ? body.text.trim().slice(0, 30000) : "";
    const hasPages = Array.isArray(body?.pages) && body.pages.length > 0;

    if (!rawText && !hasPages) {
      res.status(400).json({ error: "Provide answer key text or PDF page images." });
      return;
    }

    let pages;
    if (hasPages) {
      const validated = validatePages(body?.pages);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }
      pages = validated.pages;
    }

    try {
      const parsed = await runAnswerKeyExtraction({ rawText, pages });
      res.json(parsed);
    } catch (err) {
      console.error("[extract/answer-key] error:", err);
      const mapped = extractGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
        watch: process.env.DISABLE_HMR === "true" ? null : {},
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`JEECBT server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
