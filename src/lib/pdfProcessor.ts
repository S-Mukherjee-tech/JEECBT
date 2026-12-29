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

export interface CompressionProgressInfo {
  current: number;
  total: number;
  pageNumber: number;
  pass: number;
  message?: string;
}

/**
 * Strictly verifies that a file is a genuine PDF (extension, MIME type, and %PDF- magic header).
 */
export async function verifyIsPdfFile(
  file: File
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const lowerName = (file.name || "").toLowerCase();
  const hasPdfExt = lowerName.endsWith(".pdf");
  const mime = (file.type || "").toLowerCase();
  const validMime = mime === "" || mime === "application/pdf" || mime === "application/x-pdf";

  if (!hasPdfExt || !validMime) {
    return {
      ok: false,
      reason: "Only PDF files (.pdf) are accepted.",
    };
  }

  try {
    // Check the real %PDF- signature inside the first 1024 bytes (per PDF spec)
    const headerBuf = await file.slice(0, 1024).arrayBuffer();
    const headerBytes = new Uint8Array(headerBuf);
    const headerText = new TextDecoder("latin1").decode(headerBytes);
    if (!headerText.includes("%PDF-")) {
      return {
        ok: false,
        reason: "This file does not appear to be a valid PDF document.",
      };
    }
  } catch {
    return {
      ok: false,
      reason: "Could not inspect this file. Please choose a valid PDF file.",
    };
  }

  return { ok: true };
}

function estimateAdaptiveParams(pageCount: number, originalBytes: number): {
  dpiScale: number;
  jpegQuality: number;
  useGrayscale: boolean;
} {
  const budgetBytes = OPERATIONAL_PAYLOAD_TARGET_MB * 1024 * 1024;
  const perPageBudget = budgetBytes / Math.max(1, pageCount);

  if (pageCount <= 6 && originalBytes <= 6 * 1024 * 1024) {
    return { dpiScale: 1.7, jpegQuality: 0.82, useGrayscale: false };
  }
  if (pageCount <= 14 && originalBytes <= 20 * 1024 * 1024 && perPageBudget >= 420_000) {
    return { dpiScale: 1.5, jpegQuality: 0.76, useGrayscale: false };
  }
  if (pageCount <= 26 || perPageBudget >= 280_000) {
    return { dpiScale: 1.32, jpegQuality: 0.68, useGrayscale: originalBytes > 25 * 1024 * 1024 };
  }
  return { dpiScale: 1.15, jpegQuality: 0.6, useGrayscale: true };
}

function base64ByteLength(b64: string): number {
  return Math.floor((b64.length * 3) / 4);
}

function applyGrayscaleToCanvas(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    // High-contrast luminance weighting keeps formulas & diagrams crisp while shrinking JPEG size
    const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    // Gentle boost on near-white backgrounds for cleaner scans
    const clean = lum > 236 ? 255 : lum;
    d[i] = clean;
    d[i + 1] = clean;
    d[i + 2] = clean;
  }
  ctx.putImageData(imageData, 0, 0);
}

async function reencodeDataUrlSmaller(
  dataUrl: string,
  scaleFactor: number,
  quality: number,
  grayscale: boolean
): Promise<{ dataUrl: string; base64: string; width: number; height: number; byteSize: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = Math.max(480, Math.round(img.width * scaleFactor));
        const h = Math.max(640, Math.round(img.height * scaleFactor));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable during PDF size reduction."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        if (grayscale) {
          applyGrayscaleToCanvas(ctx, w, h);
        }
        const outUrl = canvas.toDataURL("image/jpeg", quality);
        const b64 = outUrl.split(",")[1] ?? "";
        resolve({
          dataUrl: outUrl,
          base64: b64,
          width: w,
          height: h,
          byteSize: base64ByteLength(b64),
        });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("Failed to re-encode page during PDF size reduction."));
    img.src = dataUrl;
  });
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
  const { dpiScale, jpegQuality, useGrayscale } = estimateAdaptiveParams(pageCount, file.size);

  // Estimate compressed size using a quick sample of page 1
  const sampleVp = page1.getViewport({ scale: dpiScale });
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = Math.max(1, Math.round(sampleVp.width));
  sampleCanvas.height = Math.max(1, Math.round(sampleVp.height));
  const sCtx = sampleCanvas.getContext("2d");
  let estimatedPageBytes = 220_000;
  if (sCtx) {
    sCtx.fillStyle = "#ffffff";
    sCtx.fillRect(0, 0, sampleCanvas.width, sampleCanvas.height);
    await page1.render({ canvas: sampleCanvas, canvasContext: sCtx, viewport: sampleVp }).promise;
    if (useGrayscale) {
      applyGrayscaleToCanvas(sCtx, sampleCanvas.width, sampleCanvas.height);
    }
    const sampleDataUrl = sampleCanvas.toDataURL("image/jpeg", jpegQuality);
    const sampleB64 = sampleDataUrl.split(",")[1] ?? "";
    estimatedPageBytes = Math.max(70_000, base64ByteLength(sampleB64));
  }
  await loadingTask.destroy();

  const budgetBytes = OPERATIONAL_PAYLOAD_TARGET_MB * 1024 * 1024;
  const rawEstimate = estimatedPageBytes * pageCount;
  const estimatedCompressedBytes = Math.min(rawEstimate, Math.round(budgetBytes * 0.96));

  return {
    fileName: file.name,
    pageCount,
    originalBytes: file.size,
    recommendedRangeLabel: `1–${Math.min(pageCount, 40)}`,
    estimatedCompressedBytes,
    firstPagePreviewUrl,
    needsCompression: file.size > budgetBytes || rawEstimate > budgetBytes,
  };
}

/**
 * Renders selected PDF pages and automatically runs multi-pass size reduction
 * whenever the PDF exceeds the operational payload budget (<= 9 MB target).
 */
export async function renderAndCompressPdfPages(
  file: File,
  selectedPages: number[],
  onProgress?: (current: number, total: number, pageNumber: number, message?: string) => void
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

  const budgetBytes = OPERATIONAL_PAYLOAD_TARGET_MB * 1024 * 1024;
  const {
    dpiScale: initialScale,
    jpegQuality: initialQuality,
    useGrayscale: initialGrayscale,
  } = estimateAdaptiveParams(validPages.length, file.size);

  const maxPageBytes = Math.max(60_000, Math.floor(budgetBytes / validPages.length));

  const rendered: RenderedPdfPage[] = [];
  let totalCompressedBytes = 0;

  // Pass 1: Render pages with adaptive resolution & quality
  for (let i = 0; i < validPages.length; i++) {
    const pageNumber = validPages[i];
    const page = await doc.getPage(pageNumber);

    let scale = initialScale;
    let quality = initialQuality;

    const baseVp = page.getViewport({ scale: 1 });
    const maxDim = Math.max(baseVp.width, baseVp.height);
    if (maxDim * scale > 1800) {
      scale = 1800 / maxDim;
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

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    if (initialGrayscale) {
      applyGrayscaleToCanvas(ctx, canvas.width, canvas.height);
    }

    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    let base64 = dataUrl.split(",")[1] ?? "";
    let byteSize = base64ByteLength(base64);

    // Per-page quality reduction if above page target
    while (byteSize > maxPageBytes * 1.15 && quality > 0.42) {
      quality = Math.max(0.4, Number((quality - 0.08).toFixed(2)));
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

    onProgress?.(
      i + 1,
      validPages.length,
      pageNumber,
      `Optimizing page ${pageNumber} (${i + 1}/${validPages.length})...`
    );
  }

  await loadingTask.destroy();

  // Pass 2+: If total payload STILL exceeds operational range, automatically reduce further
  const reductionPasses: Array<{ scaleFactor: number; quality: number; grayscale: boolean }> = [
    { scaleFactor: 0.85, quality: 0.56, grayscale: true },
    { scaleFactor: 0.78, quality: 0.46, grayscale: true },
    { scaleFactor: 0.74, quality: 0.38, grayscale: true },
  ];

  let finalQuality = initialQuality;
  let finalScale = initialScale;

  for (let passIdx = 0; passIdx < reductionPasses.length; passIdx++) {
    if (totalCompressedBytes <= budgetBytes) break;

    const pass = reductionPasses[passIdx];
    finalQuality = pass.quality;
    finalScale = Number((finalScale * pass.scaleFactor).toFixed(2));
    let runningBytes = 0;

    for (let i = 0; i < rendered.length; i++) {
      const p = rendered[i];
      onProgress?.(
        i + 1,
        rendered.length,
        p.pageNumber,
        `Reducing PDF size to fit range (pass ${passIdx + 2}, ${formatBytes(totalCompressedBytes)} → target ≤ ${OPERATIONAL_PAYLOAD_TARGET_MB} MB)...`
      );
      const smaller = await reencodeDataUrlSmaller(
        p.dataUrl,
        pass.scaleFactor,
        pass.quality,
        pass.grayscale
      );
      rendered[i] = {
        pageNumber: p.pageNumber,
        mimeType: "image/jpeg",
        base64: smaller.base64,
        dataUrl: smaller.dataUrl,
        width: smaller.width,
        height: smaller.height,
        byteSize: smaller.byteSize,
      };
      runningBytes += smaller.byteSize;
    }

    totalCompressedBytes = runningBytes;
  }

  return {
    pages: rendered,
    summary: {
      fileName: file.name,
      pageCount: validPages.length,
      originalBytes: file.size,
      compressedBytes: totalCompressedBytes,
      dpiScale: finalScale,
      jpegQuality: finalQuality,
      selectedPages: validPages,
      withinOperationalRange: totalCompressedBytes <= budgetBytes * 1.15,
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
