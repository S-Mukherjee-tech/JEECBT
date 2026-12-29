import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_PAGES_PER_BATCH = 4;
const MAX_IMAGE_BASE64_LENGTH = 6_000_000; // ~4.5 MB decoded image ceiling

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface IncomingPage {
  pageNumber: number;
  mimeType: string;
  data: string;
}

function validatePages(raw: unknown): { ok: true; pages: IncomingPage[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: "At least one page image is required." };
  }
  if (raw.length > MAX_PAGES_PER_BATCH) {
    return { ok: false, error: `Maximum ${MAX_PAGES_PER_BATCH} pages allowed per batch.` };
  }
  const pages: IncomingPage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "Invalid page entry." };
    }
    const candidate = item as Record<string, unknown>;
    const pageNumber = Number(candidate.pageNumber);
    const mimeType = String(candidate.mimeType ?? "");
    const data = String(candidate.data ?? "");
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 300) {
      return { ok: false, error: "Invalid page number." };
    }
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      return { ok: false, error: `Unsupported image MIME type: ${mimeType}` };
    }
    if (!data || data.length > MAX_IMAGE_BASE64_LENGTH) {
      return { ok: false, error: `Page ${pageNumber} image is empty or exceeds size limit.` };
    }
    // Accept only base64 characters
    if (!/^[A-Za-z0-9+/=\s]+$/.test(data.slice(0, 256))) {
      return { ok: false, error: `Page ${pageNumber} image data is not valid base64.` };
    }
    pages.push({
      pageNumber,
      mimeType,
      data: data.replace(/\s+/g, ""),
    });
  }
  return { ok: true, pages };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status =
        (err as { status?: number; statusCode?: number; code?: number })?.status ??
        (err as { status?: number; statusCode?: number; code?: number })?.statusCode;
      const isRetryable =
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        (err instanceof Error && /timeout|temporar|overloaded|rate limit/i.test(err.message));
      if (!isRetryable || attempt === maxRetries) {
        break;
      }
      await sleep(700 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

const EXTRACT_PAGE_SCHEMA = {
  type: "object",
  properties: {
    detectedPaperTitle: {
      type: "string",
      description: "Paper title if visible on cover/header, else empty string.",
    },
    detectedDurationMinutes: {
      type: "integer",
      description: "Exam duration in minutes if explicitly stated (e.g. 180), else 0.",
    },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          questionNumber: {
            type: "integer",
            description: "Exact printed question number on the page.",
          },
          subject: {
            type: "string",
            enum: ["Physics", "Chemistry", "Mathematics"],
          },
          sectionName: {
            type: "string",
            description:
              "Exact section label on the paper (e.g. 'Section A', 'Section B', 'Section 1', 'Part A'). Keep consistent within a subject.",
          },
          type: {
            type: "string",
            enum: [
              "single_correct",
              "multiple_correct",
              "numerical",
              "matrix_match",
              "paragraph",
            ],
          },
          text: {
            type: "string",
            description:
              "Complete, verbatim question text. Wrap all math equations, variables, Greek symbols, integrals, fractions, vectors, and chemical formulas in LaTeX $...$ (inline) or $$...$$ (display).",
          },
          passageTitle: {
            type: "string",
            description: "Title of shared comprehension passage if paragraph question, else empty string.",
          },
          passage: {
            type: "string",
            description: "Complete comprehension passage text if this is a paragraph question, else empty string.",
          },
          options: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string", description: "A, B, C, or D" },
                text: { type: "string", description: "Option content with LaTeX math $...$" },
              },
              required: ["label", "text"],
            },
          },
          matrixColumns: {
            type: "object",
            properties: {
              list1Label: { type: "string" },
              list2Label: { type: "string" },
              list1: { type: "array", items: { type: "string" } },
              list2: { type: "array", items: { type: "string" } },
            },
          },
          correctOptions: {
            type: "array",
            items: { type: "string" },
            description: "Only if explicitly marked on the page as correct option(s), e.g. ['A'] or ['A','C'].",
          },
          numericalAnswer: {
            type: "string",
            description: "Only if explicitly printed on the page as the answer to a numerical question.",
          },
          marksCorrect: {
            type: "number",
            description: "Positive marks per correct answer if printed in the section instructions (e.g. 4 or 3), else 0.",
          },
          marksIncorrect: {
            type: "number",
            description: "Negative penalty magnitude as a positive number if printed (e.g. 1 for -1, 2 for -2, 0 for no negative), else -1 if unspecified.",
          },
          partialMarking: {
            type: "boolean",
            description: "True if section instructions specify partial marking (+1/+2/+3) for multiple_correct.",
          },
          hasDiagram: {
            type: "boolean",
            description:
              "True if the question contains a figure, circuit, graph, ray diagram, free-body diagram, geometric figure, chemical structure, organic reaction diagram, or visual table that cannot be cleanly represented as text alone.",
          },
          diagramBox: {
            type: "object",
            description:
              "Tight bounding box around ONLY the figure/diagram/chemical structure in normalized 0..1000 coordinates [ymin, xmin, ymax, xmax]. Add a small ~10 unit padding. Omit or zero out if hasDiagram is false.",
            properties: {
              ymin: { type: "number" },
              xmin: { type: "number" },
              ymax: { type: "number" },
              xmax: { type: "number" },
            },
          },
          questionBox: {
            type: "object",
            description:
              "Bounding box around the ENTIRE question block (number, stem, diagram, options) in normalized 0..1000 coordinates so the student can inspect the original PDF crop.",
            properties: {
              ymin: { type: "number" },
              xmin: { type: "number" },
              ymax: { type: "number" },
              xmax: { type: "number" },
            },
          },
          pageNumber: {
            type: "integer",
            description: "The 1-indexed PDF page number where this question starts/appears.",
          },
        },
        required: ["questionNumber", "subject", "type", "text", "pageNumber"],
      },
    },
    answerKeys: {
      type: "array",
      description: "Any answer key entries if an answer key table or solution list appears on these pages.",
      items: {
        type: "object",
        properties: {
          questionNumber: { type: "integer" },
          subject: { type: "string", enum: ["Physics", "Chemistry", "Mathematics"] },
          correctOptions: { type: "array", items: { type: "string" } },
          numericalAnswer: { type: "string" },
        },
        required: ["questionNumber"],
      },
    },
  },
  required: ["questions", "answerKeys"],
};

const ANSWER_KEY_SCHEMA = {
  type: "object",
  properties: {
    answers: {
      type: "array",
      items: {
        type: "object",
        properties: {
          questionNumber: { type: "integer" },
          subject: {
            type: "string",
            enum: ["Physics", "Chemistry", "Mathematics"],
          },
          correctOptions: {
            type: "array",
            items: { type: "string" },
          },
          numericalAnswer: { type: "string" },
        },
        required: ["questionNumber"],
      },
    },
  },
  required: ["answers"],
};

function buildExtractionSystemInstruction(pattern: "mains" | "advanced", previousContext: string): string {
  const patternGuidelines =
    pattern === "mains"
      ? `Exam Pattern: JEE MAIN.
- Subjects: Physics, Chemistry, Mathematics (usually 25 questions each, 75 total).
- Per subject: Section A has 20 single_correct MCQs (+4 / -1). Section B has 5 numerical value questions (+4 / -1 in latest NTA pattern).
- Label MCQs as sectionName "Section A" and numerical questions as sectionName "Section B" (unless the PDF explicitly prints another section label).
- Extract options strictly labeled "A", "B", "C", "D" (convert (1)/(2)/(3)/(4) or (a)/(b)/(c)/(d) cleanly into A/B/C/D).`
      : `Exam Pattern: IIT JEE ADVANCED.
- Subjects: Physics, Chemistry, Mathematics. Each subject has VARIABLE sections with distinct marking schemes!
- Carefully read section headers, instructions, and marking tables on every page!
- Classify each question accurately:
  * "single_correct": Only one option correct (often +3 / -1).
  * "multiple_correct": One or more than one option(s) correct (often +4 / -2 with partialMarking: true).
  * "numerical": Non-negative integer, integer, or decimal numerical value (often +3 / 0 or +4 / 0).
  * "matrix_match": Matching List-I / Column-I with List-II / Column-II. Fill matrixColumns with list1Label, list2Label, list1, list2 AND include the A/B/C/D matching options if present.
  * "paragraph": Comprehension / Passage questions. Copy the shared passage text into "passage" and title into "passageTitle" for each question belonging to that passage.
- Capture exact marksCorrect, marksIncorrect (positive magnitude, e.g. 2 for -2, 0 for no negative), and partialMarking from section instructions.
- Preserve exact printed sectionName (e.g. "Section 1", "Section 2", "Section 3").`;

  return `You are a precision optical question-paper parser specializing in Indian JEE (Physics, Chemistry, Mathematics) mock tests.

${patternGuidelines}

CRITICAL ACCURACY RULES:
1. Extract EVERY single question visible on the provided pages with ZERO omissions. Never skip a question, never summarize, never invent missing options.
2. Convert ALL mathematical expressions, symbols, superscripts, subscripts, fractions, integrals, vectors, matrices, limits, and chemical equations into clean, valid KaTeX/LaTeX delimited by $...$ (inline) or $$...$$ (display).
   - Use standard LaTeX commands: \\frac{a}{b}, \\sqrt{x}, \\int, \\sum, \\vec{F}, \\hat{i}, \\theta, \\alpha, \\rightarrow, \\rightleftharpoons, \\mathrm{H_2SO_4}.
   - Escape backslashes properly inside JSON strings.
   - Keep prose outside $...$ plain readable English.
3. Preserve exact printed questionNumber for each question. Do NOT hallucinate answers — only populate correctOptions / numericalAnswer if an answer key or solution is explicitly printed on the page.
4. For any question with a circuit, graph, ray diagram, geometry figure, pulley/block setup, plot, organic chemical structure, or visual reaction scheme, set hasDiagram: true and provide a tight normalized diagramBox (0..1000 scale, origin top-left). Be generous enough not to clip axis labels, arrowheads, or annotations!
5. Always provide questionBox (0..1000 scale) covering the full question block (number, text, figure, and options) so the student can inspect the raw PDF snapshot during the test.
6. Note that pages may be 2-column layouts — read the ENTIRE left column top-to-bottom BEFORE reading the right column top-to-bottom.
7. If a page contains an Answer Key or Solutions table, extract those entries into answerKeys and do NOT turn answer-key rows into blank questions.
8. Ignore coaching headers, watermarks, phone numbers, URLs, and page footers.
${previousContext ? `\nContext from immediately preceding page:\n${previousContext}` : ""}`;
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  if (!err || typeof err !== "object") {
    return { status: 500, message: "Unexpected server error while contacting Gemini API." };
  }
  const e = err as { status?: number; statusCode?: number; message?: string };
  const status = typeof e.status === "number" ? e.status : typeof e.statusCode === "number" ? e.statusCode : 500;
  const rawMessage = e.message || "Failed to process PDF pages with Gemini API.";
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage) || status === 403) {
    return {
      status: 403,
      message: "Gemini API key is missing or invalid. Please check your key in Settings > Secrets.",
    };
  }
  if (/RESOURCE_EXHAUSTED/i.test(rawMessage) || status === 429) {
    return {
      status: 429,
      message: "Rate limit or quota reached while extracting pages. Wait a moment and retry, or check your Gemini API quota in Settings > Secrets.",
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    }
    throw new Error("Model returned malformed JSON.");
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Basic security headers for API responses
  app.use("/api", (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post("/api/extract/pages", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const examPattern = body?.examPattern === "advanced" ? "advanced" : "mains";
    const previousContext = typeof body?.previousContext === "string" ? body.previousContext.slice(0, 600) : "";

    const validated = validatePages(body?.pages);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const contentBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string }
    > = [];

    for (const page of validated.pages) {
      contentBlocks.push({
        type: "text",
        text: `--- PAGE ${page.pageNumber} ---`,
      });
      contentBlocks.push({
        type: "image",
        mime_type: page.mimeType,
        data: page.data,
      });
    }

    contentBlocks.push({
      type: "text",
      text: `Extract every question, section label, marking rule, diagram bounding box, full question bounding box, and any answer keys visible on page(s) ${validated.pages
        .map((p) => p.pageNumber)
        .join(", ")}. Ensure every question's pageNumber matches the exact page label shown above it.`,
    });

    try {
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: "gemini-helium",
          system_instruction: buildExtractionSystemInstruction(examPattern, previousContext),
          input: contentBlocks,
          store: false,
          generation_config: {
            thinking_level: "medium",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: EXTRACT_PAGE_SCHEMA,
          },
        })
      );

      const parsed = safeParseJson(interaction.output_text, {
        detectedPaperTitle: "",
        detectedDurationMinutes: 0,
        questions: [],
        answerKeys: [],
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
        error: "GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.",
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

    const contentBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string }
    > = [];

    if (hasPages) {
      const validated = validatePages(body?.pages);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }
      for (const page of validated.pages) {
        contentBlocks.push({ type: "text", text: `--- ANSWER KEY PAGE ${page.pageNumber} ---` });
        contentBlocks.push({ type: "image", mime_type: page.mimeType, data: page.data });
      }
    }

    if (rawText) {
      contentBlocks.push({
        type: "text",
        text: `Raw Answer Key Text:\n${rawText}`,
      });
    }

    contentBlocks.push({
      type: "text",
      text: "Extract all question numbers, optional subject (Physics/Chemistry/Mathematics if specified), correctOptions (array of uppercase letters like ['A'] or ['A','C']), or numericalAnswer (string). Convert (1)/(2)/(3)/(4) to A/B/C/D.",
    });

    try {
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: "gemini-helium",
          system_instruction:
            "You accurately parse JEE Main and JEE Advanced answer keys from tables, text lists, or scanned PDF images into structured JSON.",
          input: contentBlocks,
          store: false,
          generation_config: {
            thinking_level: "low",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: ANSWER_KEY_SCHEMA,
          },
        })
      );

      const parsed = safeParseJson(interaction.output_text, { answers: [] });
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
    console.log(`ExamDesk server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
