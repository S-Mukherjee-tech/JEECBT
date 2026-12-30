export class ApiHttpError extends Error {
  status: number;
  isRetryable: boolean;
  isSplitRetryable: boolean;

  constructor(
    status: number,
    message: string,
    opts?: { isRetryable?: boolean; isSplitRetryable?: boolean }
  ) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
    this.isRetryable = Boolean(opts?.isRetryable);
    this.isSplitRetryable = Boolean(opts?.isSplitRetryable);
  }
}

function summarizeNonJsonBody(raw: string, status: number): string {
  const cleaned = raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (status === 404 || /page could not be found|not_found/i.test(cleaned)) {
    return "The PDF extraction API route was not found on this server. Make sure the latest code (including the /api folder and vercel.json) is deployed and GEMINI_API_KEY is configured.";
  }
  if (status === 413 || /payload too large|entity too large|function_payload_too_large/i.test(cleaned)) {
    return "This batch of PDF pages exceeded the hosting upload size limit.";
  }
  if (status === 504 || /timeout|timed out|gateway/i.test(cleaned)) {
    return "The server timed out while processing these pages.";
  }
  if (status === 502 || status === 503) {
    return "The extraction server is temporarily busy or unavailable.";
  }
  if (status === 429 || /rate limit|quota/i.test(cleaned)) {
    return "API rate limit reached. Please wait a few seconds and try again.";
  }
  if (cleaned) {
    return `Server returned an unexpected response (${status}): ${cleaned.slice(0, 140)}`;
  }
  return `Server returned an empty response (HTTP ${status || "error"}).`;
}

/**
 * Safely fetches an endpoint and parses JSON without ever throwing raw
 * `Unexpected token '<'` or `Unexpected token 'T'` errors on HTML/text responses.
 */
export async function safeFetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(url, init);
  } catch {
    throw new ApiHttpError(
      0,
      "Could not reach the extraction server. Check your internet connection and try again.",
      { isRetryable: true, isSplitRetryable: true }
    );
  }

  const rawText = await resp.text();
  let parsed: unknown = null;
  let isJson = false;

  if (rawText.trim()) {
    try {
      parsed = JSON.parse(rawText);
      isJson = true;
    } catch {
      isJson = false;
    }
  }

  if (!resp.ok) {
    const serverMsg =
      isJson && parsed && typeof parsed === "object" && "error" in parsed
        ? String((parsed as { error?: unknown }).error ?? "")
        : "";
    const message = serverMsg || summarizeNonJsonBody(rawText, resp.status);
    const isRateLimited = resp.status === 429 || /rate.?limit|daily limit|quota/i.test(message);
    const isSplitRetryable =
      !isRateLimited &&
      (resp.status === 413 ||
        resp.status === 502 ||
        resp.status === 503 ||
        resp.status === 504 ||
        resp.status === 408 ||
        /timeout|parsed|malformed|payload|busy/i.test(message));
    const isRetryable =
      !isRateLimited && (isSplitRetryable || resp.status === 500);
    throw new ApiHttpError(resp.status, message, {
      isRetryable,
      isSplitRetryable,
    });
  }

  if (!isJson) {
    throw new ApiHttpError(
      resp.status,
      summarizeNonJsonBody(rawText, resp.status),
      { isRetryable: true, isSplitRetryable: true }
    );
  }

  return parsed as T;
}

export function buildPayloadSafeBatches<T extends { base64: string }>(
  pages: T[],
  maxPagesPerBatch = 2,
  maxBase64Chars = 2_600_000 // ~2.6 MB JSON string ceiling (comfortably under Vercel's 4.5 MB cap)
): T[][] {
  const batches: T[][] = [];
  let current: T[] = [];
  let currentChars = 0;

  for (const page of pages) {
    const pageLen = page.base64.length + 200;
    if (
      current.length > 0 &&
      (current.length >= maxPagesPerBatch || currentChars + pageLen > maxBase64Chars)
    ) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(page);
    currentChars += pageLen;
  }

  if (current.length > 0) {
    batches.push(current);
  }
  return batches;
}
