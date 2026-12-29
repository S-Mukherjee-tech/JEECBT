import React, { useRef, useState } from "react";
import {
  FileUp,
  Play,
  SlidersHorizontal,
  Trash2,
  RotateCcw,
  FileText,
  ArrowRight,
  BarChart3,
  Clock,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  X,
} from "lucide-react";
import type {
  ActiveExamSession,
  AttemptRecord,
  ExamPaper,
  ExamPattern,
} from "../types/exam";
import {
  PATTERN_DEFAULTS,
  RECOMMENDED_PAGE_MAX,
  RECOMMENDED_PDF_MAX_MB,
} from "../lib/defaults";
import {
  formatBytes,
  inspectPdfFile,
  type PdfInspectionResult,
} from "../lib/pdfProcessor";

interface HomeStudioProps {
  savedPapers: ExamPaper[];
  attempts: AttemptRecord[];
  activeSession: ActiveExamSession | null;
  onStartExtraction: (params: {
    file: File;
    pattern: ExamPattern;
    durationMinutes: number;
    pageRange: string;
    answerKeyText: string;
    answerKeyFile: File | null;
    paperTitle: string;
  }) => void;
  onOpenSamplePaper: (pattern: ExamPattern) => void;
  onOpenPaperReview: (paper: ExamPaper) => void;
  onStartPaperExam: (paper: ExamPaper) => void;
  onResumeSession: () => void;
  onDiscardSession: () => void;
  onDeletePaper: (paperId: string) => void;
  onViewAttempt: (attempt: AttemptRecord) => void;
  onOpenThemeSettings: () => void;
}

export const HomeStudio: React.FC<HomeStudioProps> = ({
  savedPapers,
  attempts,
  activeSession,
  onStartExtraction,
  onOpenSamplePaper,
  onOpenPaperReview,
  onStartPaperExam,
  onResumeSession,
  onDiscardSession,
  onDeletePaper,
  onViewAttempt,
  onOpenThemeSettings,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const keyFileInputRef = useRef<HTMLInputElement>(null);

  const [pattern, setPattern] = useState<ExamPattern>("mains");
  const [durationMinutes, setDurationMinutes] = useState<number>(
    PATTERN_DEFAULTS.mains.durationMinutes
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<PdfInspectionResult | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [paperTitle, setPaperTitle] = useState("");
  const [pageRange, setPageRange] = useState("");
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const [answerKeyText, setAnswerKeyText] = useState("");
  const [answerKeyFile, setAnswerKeyFile] = useState<File | null>(null);

  const activeDefaults = PATTERN_DEFAULTS[pattern];

  const handlePatternChange = (next: ExamPattern) => {
    setPattern(next);
    setDurationMinutes(PATTERN_DEFAULTS[next].durationMinutes);
  };

  const handleFileSelected = async (file: File | null) => {
    setUploadError(null);
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setUploadError("Please select a valid PDF file (.pdf).");
      return;
    }
    if (file.size > 80 * 1024 * 1024) {
      setUploadError("File exceeds 80 MB. Please split the PDF into smaller sections before uploading.");
      return;
    }
    setSelectedFile(file);
    setInspecting(true);
    try {
      const info = await inspectPdfFile(file);
      setInspection(info);
      setPaperTitle(file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim());
      setPageRange(info.pageCount > RECOMMENDED_PAGE_MAX ? `1-${RECOMMENDED_PAGE_MAX}` : "");
    } catch {
      setUploadError("Could not read this PDF. Make sure it is not password-protected or corrupted.");
      setSelectedFile(null);
      setInspection(null);
    } finally {
      setInspecting(false);
    }
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setInspection(null);
    setPageRange("");
    setPaperTitle("");
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    void handleFileSelected(file);
  };

  const handleSubmit = () => {
    if (!selectedFile) {
      fileInputRef.current?.click();
      return;
    }
    onStartExtraction({
      file: selectedFile,
      pattern,
      durationMinutes: Math.max(15, Math.min(360, durationMinutes || 180)),
      pageRange,
      answerKeyText,
      answerKeyFile,
      paperTitle: paperTitle.trim() || `${activeDefaults.label} Mock Test`,
    });
  };

  const triggerUploadClick = () => {
    document.getElementById("converter")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => fileInputRef.current?.click(), 180);
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 w-full px-6 md:px-10 py-3.5 liquid-glass-subtle border-x-0 border-t-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#converter"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            style={{ fontFamily: "var(--font-display)" }}
          >
            ExamDesk
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700 dark:text-slate-200">
            <a
              href="#converter"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Converter
            </a>
            <a
              href="#library"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Library
            </a>
            <a
              href="#patterns"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Patterns
            </a>
            <button
              type="button"
              onClick={onOpenThemeSettings}
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Appearance
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={triggerUploadClick}
              className="px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              style={{ backgroundColor: "var(--accent-primary)" }}
            >
              Upload PDF
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 md:px-10 pt-8 pb-20 md:pt-12 space-y-14">
        {/* Resume Active Exam Notice */}
        {activeSession && (
          <div className="liquid-glass rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-slate-800 dark:text-slate-100">
              <div className="font-semibold">Unfinished mock test saved</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-mono-tabular">
                {Math.floor(activeSession.remainingSeconds / 60)}m{" "}
                {activeSession.remainingSeconds % 60}s remaining · Candidate: {activeSession.candidateName}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onDiscardSession}
                className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={onResumeSession}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg text-white transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Resume Test
              </button>
            </div>
          </div>
        )}

        {/* Hero + Primary Converter Focal Anchor */}
        <section id="converter" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Editorial Intro */}
          <div className="lg:col-span-5 pt-2 lg:pt-6 space-y-5">
            <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
              JEE Main &amp; IIT Advanced · Official CBT Simulator
            </p>
            <h1
              className="text-slate-950 dark:text-white font-bold tracking-tight leading-[1.08]"
              style={{
                fontSize: "clamp(2.25rem, 4vw, 3.35rem)",
                textWrap: "balance",
              }}
            >
              Turn any test PDF into a real exam screen.
            </h1>
            <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 max-w-md">
              Drop a coaching paper or mock test PDF. ExamDesk compresses oversized pages automatically, parses equations and diagrams into clean LaTeX, and launches the exact NTA or TCS iON test interface.
            </p>

            {/* Quick interactive sample paper launchers */}
            <div className="pt-2 space-y-2.5">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Or preview the CBT interface right now
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenSamplePaper("mains")}
                  className="liquid-glass-subtle px-4 py-2 rounded-xl text-xs font-semibold text-slate-900 dark:text-white hover:bg-white/75 dark:hover:bg-slate-800/75 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  Try JEE Main CBT
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSamplePaper("advanced")}
                  className="liquid-glass-subtle px-4 py-2 rounded-xl text-xs font-semibold text-slate-900 dark:text-white hover:bg-white/75 dark:hover:bg-slate-800/75 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  Try JEE Advanced CBT
                </button>
              </div>
            </div>

            <div className="pt-4 text-xs text-slate-700 dark:text-slate-300 flex flex-wrap gap-x-2 gap-y-1">
              <span>Recommended: up to {RECOMMENDED_PDF_MAX_MB} MB</span>
              <span aria-hidden="true">·</span>
              <span>Auto-compressed under 9 MB</span>
              <span aria-hidden="true">·</span>
              <span>Up to {RECOMMENDED_PAGE_MAX} pages per batch</span>
            </div>
          </div>

          {/* Right Dominant Liquid Glass Converter Card */}
          <div className="lg:col-span-7">
            <div className="liquid-glass rounded-3xl p-6 md:p-7 text-slate-900 dark:text-slate-100 space-y-5">
              {/* Step 1: Pattern Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    1. Select Exam Pattern
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                    Default: {durationMinutes} min
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900/8 dark:bg-white/8">
                  {(["mains", "advanced"] as ExamPattern[]).map((p) => {
                    const active = pattern === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handlePatternChange(p)}
                        className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? "bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm"
                            : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        {PATTERN_DEFAULTS[p].label}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span>{activeDefaults.markingSummary}</span>
                  <label className="flex items-center gap-1.5 shrink-0">
                    <span>Duration (min):</span>
                    <input
                      type="number"
                      min={15}
                      max={360}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value) || 180)}
                      className="w-16 px-2 py-1 rounded-md border border-slate-900/15 dark:border-white/15 bg-white/75 dark:bg-slate-900/60 font-mono-tabular text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </label>
                </div>
              </div>

              {/* Step 2: PDF Dropzone */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    2. Upload Question Paper PDF
                  </span>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400">
                    Auto-optimized in your browser
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => void handleFileSelected(e.target.files?.[0] ?? null)}
                />

                {!selectedFile ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all cursor-pointer ${
                      isDragging
                        ? "border-blue-500 bg-blue-500/10 scale-[1.01]"
                        : "border-slate-900/20 dark:border-white/20 bg-white/40 dark:bg-slate-900/30 hover:bg-white/60 dark:hover:bg-slate-900/50"
                    }`}
                  >
                    <FileUp className="w-7 h-7 mx-auto text-slate-700 dark:text-slate-200 mb-3" />
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {inspecting ? "Inspecting PDF..." : "Drop your JEE PDF here, or click to browse"}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 max-w-sm mx-auto">
                      Supports typed &amp; scanned papers, 2-column coaching PDFs, diagrams, and chemistry structures. Oversized PDFs are compressed smoothly before parsing.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-900/12 dark:border-white/12 bg-white/55 dark:bg-slate-900/45 p-4 flex items-center gap-4">
                    {inspection?.firstPagePreviewUrl ? (
                      <img
                        src={inspection.firstPagePreviewUrl}
                        alt="First page preview"
                        className="w-14 h-20 object-cover rounded-lg border border-slate-900/10 dark:border-white/15 bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-20 rounded-lg border border-slate-900/10 dark:border-white/15 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        <FileText className="w-6 h-6 text-slate-500" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {selectedFile.name}
                      </div>
                      {inspection && (
                        <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 font-mono-tabular flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{inspection.pageCount} pages</span>
                          <span aria-hidden="true">·</span>
                          <span>Original {formatBytes(inspection.originalBytes)}</span>
                          <span aria-hidden="true">→</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            ~{formatBytes(inspection.estimatedCompressedBytes)} after compression
                          </span>
                        </div>
                      )}
                      {inspection?.pageCount && inspection.pageCount > RECOMMENDED_PAGE_MAX && (
                        <div className="mt-1.5 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Large PDF detected. Page range defaulted to {pageRange} to stay in optimal range.
                          </span>
                        </div>
                      )}
                      {inspection && inspection.pageCount <= RECOMMENDED_PAGE_MAX && (
                        <div className="mt-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Ready for full-paper extraction</span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      aria-label="Remove selected PDF"
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {uploadError && (
                  <div className="mt-2.5 text-xs text-red-700 dark:text-red-300 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{uploadError}</span>
                  </div>
                )}
              </div>

              {/* Optional tuning drawer */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedOptions((v) => !v)}
                  className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{showAdvancedOptions ? "Hide" : "Show"} title, page range &amp; answer key options</span>
                </button>

                {showAdvancedOptions && (
                  <div className="mt-3 pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Test Title
                        </label>
                        <input
                          type="text"
                          value={paperTitle}
                          onChange={(e) => setPaperTitle(e.target.value)}
                          placeholder="e.g. Coaching Full Test 04"
                          className="w-full px-3 py-2 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white/70 dark:bg-slate-900/55 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Page Range (blank = all pages)
                        </label>
                        <input
                          type="text"
                          value={pageRange}
                          onChange={(e) => setPageRange(e.target.value)}
                          placeholder={inspection ? `1-${inspection.pageCount}` : "e.g. 2-20"}
                          className="w-full px-3 py-2 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white/70 dark:bg-slate-900/55 text-xs font-mono-tabular text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          <KeyRound className="w-3 h-3" />
                          Optional Answer Key (paste text or attach PDF)
                        </label>
                        <button
                          type="button"
                          onClick={() => keyFileInputRef.current?.click()}
                          className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {answerKeyFile ? `Key: ${answerKeyFile.name}` : "Attach Key PDF"}
                        </button>
                        <input
                          ref={keyFileInputRef}
                          type="file"
                          accept="application/pdf,.pdf"
                          className="hidden"
                          onChange={(e) => setAnswerKeyFile(e.target.files?.[0] ?? null)}
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={answerKeyText}
                        onChange={(e) => setAnswerKeyText(e.target.value)}
                        placeholder="e.g. 1. B, 2. A, 3. 29, 4. A,C ... (or leave blank and add later)"
                        className="w-full px-3 py-2 rounded-lg border border-slate-900/12 dark:border-white/15 bg-white/70 dark:bg-slate-900/55 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Primary CTA */}
              <button
                type="button"
                disabled={inspecting}
                onClick={handleSubmit}
                className="w-full py-3 px-5 rounded-xl text-sm font-semibold text-white transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-md hover:brightness-105"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                <span>
                  {selectedFile
                    ? `Convert PDF to ${activeDefaults.label} CBT`
                    : "Choose PDF to Convert"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Saved Library & History */}
        <section id="library" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Your Mock Test Library
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                Converted papers and completed score reports saved locally in this browser.
              </p>
            </div>
          </div>

          {savedPapers.length === 0 && attempts.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-8 text-center text-slate-700 dark:text-slate-300">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                No converted papers yet
              </div>
              <p className="text-xs mt-1 max-w-md mx-auto">
                Upload a coaching PDF above to build your first CBT mock test, or launch one of the interactive sample previews to explore the NTA and IIT Advanced interfaces.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Saved Papers */}
              <div className="liquid-glass rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Converted Papers ({savedPapers.length})
                </h3>
                {savedPapers.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Uploaded PDFs appear here automatically after extraction.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-900/10 dark:divide-white/10">
                    {savedPapers.map((p) => (
                      <div key={p.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {p.title}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-mono-tabular">
                            {p.pattern === "mains" ? "JEE Main" : "JEE Advanced"} · {p.questions.length} Qs ·{" "}
                            {p.durationMinutes} min
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenPaperReview(p)}
                            className="px-2.5 py-1.5 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartPaperExam(p)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg text-white cursor-pointer"
                            style={{ backgroundColor: "var(--accent-primary)" }}
                          >
                            Start
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${p.title}`}
                            onClick={() => onDeletePaper(p.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Attempts */}
              <div className="liquid-glass rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  <span>Recent Attempts ({attempts.length})</span>
                </h3>
                {attempts.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Submit a mock test to unlock subject-wise scores, accuracy, and question review.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-900/10 dark:divide-white/10">
                    {attempts.slice(0, 6).map((a) => (
                      <div key={a.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {a.paperTitle}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-mono-tabular flex items-center gap-2">
                            <span>
                              Score {a.totalScore}/{a.maxScore}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{a.accuracy}% accuracy</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {Math.max(1, Math.round(a.timeTakenSeconds / 60))}m
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onViewAttempt(a)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-900/15 dark:border-white/15 hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-900 dark:text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          View Report
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Pattern Reference Table */}
        <section id="patterns" className="liquid-glass rounded-2xl p-6 md:p-7">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                Exam Pattern Defaults
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Selecting Mains or Advanced sets default timer and marking rules. Every section remains editable before you begin.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-900/12 dark:border-white/12 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 pr-4">Parameter</th>
                  <th className="py-2.5 px-4">JEE Main (NTA Style)</th>
                  <th className="py-2.5 pl-4">IIT JEE Advanced (TCS iON Style)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/8 dark:divide-white/8 text-xs md:text-sm text-slate-800 dark:text-slate-200">
                <tr>
                  <td className="py-3 pr-4 font-medium">Default Duration</td>
                  <td className="py-3 px-4 font-mono-tabular">180 minutes (3 hrs)</td>
                  <td className="py-3 pl-4 font-mono-tabular">180 minutes (3 hrs per paper)</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium">Structure</td>
                  <td className="py-3 px-4">75 Questions · 25 each (Math, Phy, Chem)</td>
                  <td className="py-3 pl-4">Variable sections detected directly from the PDF</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium">Question Types</td>
                  <td className="py-3 px-4">20 Single-Correct MCQ + 5 Numerical per subject</td>
                  <td className="py-3 pl-4">Single, One-or-More, Numerical, Matrix Match, Paragraph</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium">Marking System</td>
                  <td className="py-3 px-4 font-mono-tabular">+4 / −1 / 0 (MCQ &amp; Numerical)</td>
                  <td className="py-3 pl-4">Section-wise (+3/−1, +4/−2 partial, +3/0, editable)</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium">Diagrams &amp; Equations</td>
                  <td className="py-3 px-4">KaTeX math + cropped PDF figures + Raw Crop toggle</td>
                  <td className="py-3 pl-4">KaTeX math + cropped PDF figures + Raw Crop toggle</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="mt-auto px-6 md:px-10 py-6 text-xs text-slate-700 dark:text-slate-300 border-t border-slate-900/10 dark:border-white/10 liquid-glass-subtle border-x-0 border-b-0">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>ExamDesk — Independent CBT simulator for JEE preparation</span>
          <button
            type="button"
            onClick={onOpenThemeSettings}
            className="hover:underline cursor-pointer"
          >
            Change wallpaper &amp; theme
          </button>
        </div>
      </footer>
    </div>
  );
};
