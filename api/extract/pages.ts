import {
  extractGeminiError,
  parseRequestBody,
  runPageExtraction,
  setApiSecurityHeaders,
  validatePages,
  type ApiResponseLike,
} from "../_extraction.js";

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

export default async function handler(req: VercelRequestLike, res: ApiResponseLike) {
  setApiSecurityHeaders(res);

  if (req.method === "OPTIONS") {
    return res.status(204).json({});
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error:
        "GEMINI_API_KEY is not configured on this server. Add it in Vercel Project Settings > Environment Variables (or Settings > Secrets in AI Studio) and redeploy.",
    });
  }

  const body = parseRequestBody(req.body);
  if (!body) {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }

  const examPattern = body.examPattern === "advanced" ? "advanced" : "mains";
  const previousContext =
    typeof body.previousContext === "string" ? body.previousContext.slice(0, 600) : "";

  const validated = validatePages(body.pages);
  if (!validated.ok) {
    return res.status(400).json({ error: validated.error });
  }

  try {
    const parsed = await runPageExtraction({
      examPattern,
      previousContext,
      pages: validated.pages,
    });
    return res.status(200).json(parsed);
  } catch (err) {
    console.error("[api/extract/pages] error:", err);
    const mapped = extractGeminiError(err);
    return res.status(mapped.status).json({ error: mapped.message });
  }
}
