import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { BoundingBox, PdfCompressionSummary } from "../types/exam";
import { OPERATIONAL_PAYLOAD_TARGET_MB } from "./defaults";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export interface RenderedPdfPage {
  pageNumber: number;
  mimeType: "image/jpeg";
  base64: string; // raw base64 without data: prefix
  dataUrl: string; // full data: URL for cropping
  width: number;
  height: number;
  byteSize: number;
}

export interface PdfInspectionResult {
  fileName: string;
  pageCount: number;
  originalBytes: number;
  recommendedRangeLabel: string;
  estimatedCompressedBytes: number;
  firstPagePreviewUrl: string;
  needsCompression: boolean;
}

function estimateAdaptiveParams(pageCount: number, originalBytes: number): {
  dpiScale: number;
  jpegQuality: number;
} {
  // Keep text & subscripts sharp while fitting comfortably inside the operational budget
  const budgetBytes = OPERATIONAL_PAYLOAD_TARGET_MB * 1024 * 1024;
  const perPageBudget = budgetBytes / Math.max(1, pageCount);

  if (pageCount <= 6 && originalBytes <= 6 * 1024 * 1024) {
    return { dpiScale: 1.75, jpegQuality: 0.84 };
  }
  if (pageCount <= 14 || perPageBudget >= 420_000) {
    return { dpiScale: 1.55, jpegQuality: 0.78 };
  }
  if (pageCount <= 26 || perPageBudget >= 280_000) {
    return { dpiScale: 1.38, jpegQuality: 0.72 };
  }
  return { dpiScale: 1.25, jpegQuality: 0.66 };
}

function base64ByteLength(b64: string): number {
  return Math.floor((b64.length * 3) / 4);
}

export async function inspectPdfFile(file: File): Promise<PdfInspectionResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const doc = await loadingTask.promise;
  const pageCount = doc.numPages;

  // Render first page preview quickly
  const page1 = await doc.getPage(1);
  const vp = page1.getViewport({ scale: 0.65 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(vp.width));
  canvas.height = Math.max(1, Math.round(vp.height));
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page1.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
  }
  const firstPagePreviewUrl = canvas.toDataURL("image/jpeg", 0.72);
  const { dpiScale, jpegQuality } = estimateAdaptiveParams(pageCount, file.size);

  // Estimate compressed size using a quick sample of page 1 at target DPI
  const sampleVp = page1.getViewport({ scale: dpiScale });
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = Math.max(1, Math.round(sampleVp.width));
  sampleCanvas.height = Math.max(1, Math.round(sampleVp.height));
  const sCtx = sampleCanvas.getContext("2d");
  let estimatedPageBytes = 240_000;
  if (sCtx) {
    sCtx.fillStyle = "#ffffff";
    sCtx.fillRect(0, 0, sampleCanvas.width, sampleCanvas.height);
    await page1.render({ canvas: sampleCanvas, canvasContext: sCtx, viewport: sampleVp }).promise;
    const sampleDataUrl = sampleCanvas.toDataURL("image/jpeg", jpegQuality);
    const sampleB64 = sampleDataUrl.split(",")[1] ?? "";
    estimatedPageBytes = Math.max(90_000, base64ByteLength(sampleB64));
  }
  await loadingTask.destroy();

  const estimatedCompressedBytes = Math.min(
    estimatedPageBytes * pageCount,
    Math.round(OPERATIONAL_PAYLOAD_TARGET_MB * 1024 * 1024 * 1.15)
  );

  return {
    fileName: file.name,
    pageCount,
    originalBytes: file.size,
    recommendedRangeLabel: `1–${Math.min(pageCount, 40)}`,
    estimatedCompressedBytes,
    firstPagePreviewUrl,
    needsCompression: file.size > 4 * 1024 * 1024 || estimatedPageBytes * pageCount > OPERATIONAL_PAYLOAD_TARGET_MB * 1024 * 1024,
  };
}

export async function renderAndCompressPdfPages(
  file: File,
  selectedPages: number[],
  onProgress?: (current: number, total: number, pageNumber: number) => void
): Promise<{
  pages: RenderedPdfPage[];
  summary: PdfCompressionSummary;
}> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const doc = await loadingTask.promise;

  const validPages = selectedPages
    .filter((p) => Number.isInteger(p) && p >= 1 && p <= doc.numPages)
    .sort((a, b) => a - b);

  if (validPages.length === 0) {
    await loadingTask.destroy();
    throw new Error("No valid pages selected from PDF.");
  }

  const { dpiScale: initialScale, jpegQuality: initialQuality } = estimateAdaptiveParams(
    validPages.length,
    file.size
  );

  const maxPageBytes = Math.max(
    130_000,
    Math.floor((OPERATIONAL_PAYLOAD_TARGET_MB * 1024 * 1024) / validPages.length)
  );

  const rendered: RenderedPdfPage[] = [];
  let totalCompressedBytes = 0;

  for (let i = 0; i < validPages.length; i++) {
    const pageNumber = validPages[i];
    const page = await doc.getPage(pageNumber);

    let scale = initialScale;
    let quality = initialQuality;

    // Limit maximum pixel dimension to keep memory & payload optimal
    const baseVp = page.getViewport({ scale: 1 });
    const maxDim = Math.max(baseVp.width, baseVp.height);
    if (maxDim * scale > 1900) {
      scale = 1900 / maxDim;
    }

    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      await loadingTask.destroy();
      throw new Error("Unable to initialize browser canvas for PDF rendering.");
    }

    // Solid white background to avoid black transparency artifacts on scanned PDFs
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    let base64 = dataUrl.split(",")[1] ?? "";
    let byteSize = base64ByteLength(base64);

    // Step down JPEG quality smoothly if page exceeds per-page operational budget
    while (byteSize > maxPageBytes * 1.18 && quality > 0.46) {
      quality = Math.max(0.45, Number((quality - 0.08).toFixed(2)));
      dataUrl = canvas.toDataURL("image/jpeg", quality);
      base64 = dataUrl.split(",")[1] ?? "";
      byteSize = base64ByteLength(base64);
    }

    totalCompressedBytes += byteSize;
    rendered.push({
      pageNumber,
      mimeType: "image/jpeg",
      base64,
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      byteSize,
    });

    onProgress?.(i + 1, validPages.length, pageNumber);
  }

  await loadingTask.destroy();

  return {
    pages: rendered,
    summary: {
      fileName: file.name,
      pageCount: validPages.length,
      originalBytes: file.size,
      compressedBytes: totalCompressedBytes,
      dpiScale: initialScale,
      jpegQuality: initialQuality,
      selectedPages: validPages,
      withinOperationalRange: totalCompressedBytes <= OPERATIONAL_PAYLOAD_TARGET_MB * 1024 * 1024 * 1.25,
    },
  };
}

export async function cropRegionFromDataUrl(
  pageDataUrl: string,
  box: BoundingBox | { ymin: number; xmin: number; ymax: number; xmax: number },
  paddingUnits = 14
): Promise<string | undefined> {
  const ymin = Math.max(0, Math.min(1000, Number(box.ymin) - paddingUnits));
  const xmin = Math.max(0, Math.min(1000, Number(box.xmin) - paddingUnits));
  const ymax = Math.max(0, Math.min(1000, Number(box.ymax) + paddingUnits));
  const xmax = Math.max(0, Math.min(1000, Number(box.xmax) + paddingUnits));

  const wNorm = xmax - xmin;
  const hNorm = ymax - ymin;
  if (wNorm < 35 || hNorm < 25) return undefined;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const sx = Math.round((xmin / 1000) * img.width);
        const sy = Math.round((ymin / 1000) * img.height);
        const sw = Math.max(10, Math.round((wNorm / 1000) * img.width));
        const sh = Math.max(10, Math.round((hNorm / 1000) * img.height));

        const targetMaxW = 920;
        const scale = sw > targetMaxW ? targetMaxW / sw : 1;

        const out = document.createElement("canvas");
        out.width = Math.max(10, Math.round(sw * scale));
        out.height = Math.max(10, Math.round(sh * scale));
        const ctx = out.getContext("2d");
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, out.width, out.height);
        resolve(out.toDataURL("image/jpeg", 0.8));
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = pageDataUrl;
  });
}

export function parsePageRange(input: string, maxPages: number): number[] {
  const cleaned = input.trim();
  if (!cleaned) {
    return Array.from({ length: maxPages }, (_, i) => i + 1);
  }
  const set = new Set<number>();
  for (const part of cleaned.split(",")) {
    const token = part.trim();
    if (!token) continue;
    if (token.includes("-")) {
      const [aStr, bStr] = token.split("-");
      const start = Math.max(1, Number.parseInt(aStr, 10));
      const end = Math.min(maxPages, Number.parseInt(bStr, 10));
      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        for (let p = start; p <= end; p++) set.add(p);
      }
    } else {
      const p = Number.parseInt(token, 10);
      if (!Number.isNaN(p) && p >= 1 && p <= maxPages) set.add(p);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
