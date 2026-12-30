import { GoogleGenAI } from "@google/genai";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
export const MAX_PAGES_PER_BATCH = 6;
export const MAX_IMAGE_BASE64_LENGTH = 4_200_000; // ~3.1 MB decoded ceiling (fits Vercel limits cleanly)

const MODEL_CHAIN: Array<{
  model: string;
  thinkingLevel: "low" | "minimal";
}> = [
  { model: "gemini-helium", thinkingLevel: "low" },
  { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal" },
];

// In-memory cooldown so we skip a model that already hit its rate limit/daily cap
const modelCooldownUntil = new Map<string, number>();

function getErrorStatus(err: unknown): number {
  if (!err || typeof err !== "object") return 500;
  const e = err as { status?: number; statusCode?: number; code?: number };
  if (typeof e.status === "number") return e.status;
  if (typeof e.statusCode === "number") return e.statusCode;
  return 500;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message?: unknown }).message ?? "");
  }
  return "";
}

function isDailyQuotaError(err: unknown): boolean {
  const status = getErrorStatus(err);
  const msg = getErrorMessage(err);
  return (
    (status === 429 || /rate.?limit|too_many_requests|resource_exhausted/i.test(msg)) &&
    /per day|daily|requests per day|retry in\s+\d+\s*(h|m)/i.test(msg)
  );
}

function isRateLimitError(err: unknown): boolean {
  const status = getErrorStatus(err);
  const msg = getErrorMessage(err);
  return status === 429 || /rate.?limit|too_many_requests|resource_exhausted/i.test(msg);
}

function parseRetryDelayMs(err: unknown): number {
  const msg = getErrorMessage(err);
  const hMatch = msg.match(/(\d+)\s*h/i);
  const mMatch = msg.match(/(\d+)\s*m/i);
  if (hMatch) return Math.min(6 * 60 * 60 * 1000, Number(hMatch[1]) * 60 * 60 * 1000);
  if (mMatch) return Math.min(60 * 60 * 1000, Number(mMatch[1]) * 60 * 1000);
  if (isDailyQuotaError(err)) return 15 * 60 * 1000;
  return 60 * 1000;
}

export interface IncomingPage {
  pageNumber: number;
  mimeType: string;
  data: string;
}

export interface ApiResponseLike {
  setHeader(name: string, value: string): unknown;
  status(code: number): {
    json(body: unknown): unknown;
    end?(): unknown;
  };
  end?(): unknown;
}

export function createGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

export function setApiSecurityHeaders(res: ApiResponseLike): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
}

export function parseRequestBody(rawBody: unknown): Record<string, unknown> | undefined {
  if (!rawBody) return undefined;
  if (typeof rawBody === "string") {
    try {
      const parsed = JSON.parse(rawBody);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : undefined;
    } catch {
      return undefined;
    }
  }
  if (typeof rawBody === "object") {
    return rawBody as Record<string, unknown>;
  }
  return undefined;
}

export function validatePages(
  raw: unknown
): { ok: true; pages: IncomingPage[] } | { ok: false; error: string } {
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

export async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      // Never burn retries on daily quota exhaustion or hard 429 rate limits
      if (isRateLimitError(err)) {
        break;
      }
      const status = getErrorStatus(err);
      const isRetryable =
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        (err instanceof Error &&
          /timeout|temporar|overloaded|malformed json|fetch failed|econnreset/i.test(
            err.message
          ));
      if (!isRetryable || attempt === maxRetries) {
        break;
      }
      await sleep(650 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

async function runWithModelFallback<T>(
  runner: (config: { model: string; thinkingLevel: "low" | "minimal" }) => Promise<T>
): Promise<T> {
  const now = Date.now();
  const activeModels = MODEL_CHAIN.filter(
    (entry) => (modelCooldownUntil.get(entry.model) ?? 0) <= now
  );
  // If every model is in cooldown, still try the fallback chain once in case quota reset
  const candidates = activeModels.length > 0 ? activeModels : [...MODEL_CHAIN].reverse();

  let lastError: unknown;
  for (const candidate of candidates) {
    try {
      return await callWithRetry(() => runner(candidate), 1);
    } catch (err) {
      lastError = err;
      if (isRateLimitError(err)) {
        const cooldownMs = parseRetryDelayMs(err);
        modelCooldownUntil.set(candidate.model, Date.now() + cooldownMs);
        console.warn(
          `[extraction] ${candidate.model} hit rate limit; cooling down for ${Math.round(
            cooldownMs / 1000
          )}s and switching model if available.`
        );
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export const EXTRACT_PAGE_SCHEMA = {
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

export const ANSWER_KEY_SCHEMA = {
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
          numericalAnswer: {
            type: "string",
          },
        },
        required: ["questionNumber"],
      },
    },
  },
  required: ["answers"],
};

export function buildExtractionSystemInstruction(
  pattern: "mains" | "advanced",
  previousContext: string
): string {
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
   - Escape backslashes properly inside JSON strings (e.g. "\\\\frac").
   - Keep prose outside $...$ plain readable English.
3. Preserve exact printed questionNumber for each question. Do NOT hallucinate answers — only populate correctOptions / numericalAnswer if an answer key or solution is explicitly printed on the page.
4. For any question with a circuit, graph, ray diagram, geometry figure, pulley/block setup, plot, organic chemical structure, or visual reaction scheme, set hasDiagram: true and provide a tight normalized diagramBox (0..1000 scale, origin top-left). Be generous enough not to clip axis labels, arrowheads, or annotations!
5. Always provide questionBox (0..1000 scale) covering the full question block (number, text, figure, and options) so the student can inspect the raw PDF snapshot during the test.
6. Note that pages may be 2-column layouts — read the ENTIRE left column top-to-bottom BEFORE reading the right column top-to-bottom.
7. If a page contains an Answer Key or Solutions table, extract those entries into answerKeys and do NOT turn answer-key rows into blank questions.
8. Ignore coaching headers, watermarks, phone numbers, URLs, and page footers.
9. Return STRICT valid JSON only matching the requested schema. No markdown fences or commentary.
${previousContext ? `\nContext from immediately preceding page:\n${previousContext}` : ""}`;
}

export function extractGeminiError(err: unknown): { status: number; message: string } {
  if (!err || typeof err !== "object") {
    return { status: 500, message: "Unexpected server error while contacting Gemini API." };
  }
  const e = err as { status?: number; statusCode?: number; message?: string };
  const status =
    typeof e.status === "number"
      ? e.status
      : typeof e.statusCode === "number"
      ? e.statusCode
      : 500;
  const rawMessage = e.message || "Failed to process PDF pages with Gemini API.";
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage) || status === 403) {
    return {
      status: 403,
      message:
        "Gemini API key is missing or invalid. Add a valid GEMINI_API_KEY in your hosting Environment Variables (or Settings > Secrets in AI Studio).",
    };
  }
  if (/RESOURCE_EXHAUSTED|too_many_requests|rate limit/i.test(rawMessage) || status === 429) {
    const retryMatch = rawMessage.match(/retry in\s+([0-9hms\s.]+)/i);
    const waitHint = retryMatch ? ` Retry in ${retryMatch[1].trim()}.` : "";
    return {
      status: 429,
      message: isDailyQuotaError(err)
        ? `Free-tier daily limit reached for PDF extraction.${waitHint} You can try again after reset or check your quota at aistudio.google.com/rate-limit.`
        : `Rate limit reached while extracting pages.${waitHint} Wait a moment and retry, or check your quota at aistudio.google.com/rate-limit.`,
    };
  }
  if (/malformed JSON/i.test(rawMessage)) {
    return {
      status: 502,
      message: "The AI response could not be parsed for this batch. Retrying smaller page batches usually fixes this.",
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

function repairJsonBackslashes(text: string): string {
  // Only runs as fallback after strict JSON.parse fails.
  // Escape single unescaped backslashes before non-JSON escapes AND common LaTeX commands.
  return text
    .replace(
      /(?<!\\)\\(frac|theta|tau|times|tan|text|tilde|to|triangle|beta|bar|binom|begin|mathbf|rho|right|rightarrow|rightleftharpoons|vec|nu|nabla|neq|not|infty|int|in|forall|phi|psi)/g,
      "\\\\$1"
    )
    .replace(/(?<!\\)\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, "\\\\");
}

export function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw || !raw.trim()) return fallback;
  let cleaned = raw.trim();

  // Strip markdown code fences if present
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }

  const candidates = [cleaned];
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    const sliced = cleaned.slice(start, end + 1);
    if (sliced !== cleaned) candidates.push(sliced);
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      try {
        return JSON.parse(repairJsonBackslashes(candidate)) as T;
      } catch {
        try {
          // Remove trailing commas before } or ]
          const noTrailing = repairJsonBackslashes(candidate).replace(/,\s*([}\]])/g, "$1");
          return JSON.parse(noTrailing) as T;
        } catch {
          // Try next candidate
        }
      }
    }
  }

  throw new Error("Model returned malformed JSON.");
}

export async function runPageExtraction(params: {
  examPattern: "mains" | "advanced";
  previousContext: string;
  pages: IncomingPage[];
}) {
  const ai = createGeminiClient();
  const contentBlocks: Array<
    | { type: "text"; text: string }
    | { type: "image"; mime_type: string; data: string }
  > = [];

  for (const page of params.pages) {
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
    text: `Extract every question, section label, marking rule, diagram bounding box, full question bounding box, and any answer keys visible on page(s) ${params.pages
      .map((p) => p.pageNumber)
      .join(", ")}. Ensure every question's pageNumber matches the exact page label shown above it.`,
  });

  return runWithModelFallback(async ({ model, thinkingLevel }) => {
    const result = await ai.interactions.create({
      model,
      system_instruction: buildExtractionSystemInstruction(
        params.examPattern,
        params.previousContext
      ),
      input: contentBlocks,
      store: false,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: EXTRACT_PAGE_SCHEMA,
      },
    });
    // Validate JSON inside retry loop so malformed responses automatically retry cleanly
    return safeParseJson(result.output_text, {
      detectedPaperTitle: "",
      detectedDurationMinutes: 0,
      questions: [],
      answerKeys: [],
    });
  });
}

export async function runAnswerKeyExtraction(params: {
  rawText: string;
  pages?: IncomingPage[];
}) {
  const ai = createGeminiClient();
  const contentBlocks: Array<
    | { type: "text"; text: string }
    | { type: "image"; mime_type: string; data: string }
  > = [];

  if (params.pages && params.pages.length > 0) {
    for (const page of params.pages) {
      contentBlocks.push({ type: "text", text: `--- ANSWER KEY PAGE ${page.pageNumber} ---` });
      contentBlocks.push({ type: "image", mime_type: page.mimeType, data: page.data });
    }
  }

  if (params.rawText) {
    contentBlocks.push({
      type: "text",
      text: `Raw Answer Key Text:\n${params.rawText}`,
    });
  }

  contentBlocks.push({
    type: "text",
    text: "Extract all question numbers, optional subject (Physics/Chemistry/Mathematics if specified), correctOptions (array of uppercase letters like ['A'] or ['A','C']), or numericalAnswer (string). Convert (1)/(2)/(3)/(4) to A/B/C/D.",
  });

  return runWithModelFallback(async ({ model, thinkingLevel }) => {
    const result = await ai.interactions.create({
      model,
      system_instruction:
        "You accurately parse JEE Main and JEE Advanced answer keys from tables, text lists, or scanned PDF images into structured JSON.",
      input: contentBlocks,
      store: false,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: ANSWER_KEY_SCHEMA,
      },
    });
    return safeParseJson(result.output_text, { answers: [] });
  });
}
