import { setApiSecurityHeaders, type ApiResponseLike } from "./_extraction.js";

interface VercelRequestLike {
  method?: string;
}

export default function handler(req: VercelRequestLike, res: ApiResponseLike) {
  setApiSecurityHeaders(res);
  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ error: "Method not allowed." });
  }
  return res.status(200).json({
    ok: true,
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    runtime: "vercel",
  });
}
