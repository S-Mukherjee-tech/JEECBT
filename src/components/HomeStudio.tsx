import React, { useRef, useState } from "react";
import {
  FileUp,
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
  Palette,
  MonitorCheck,
  Layers,
  ChevronRight,
  Upload,
  FolderOpen,
  Timer,
  BookOpenCheck,
  Gauge,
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
  verifyIsPdfFile,
  type PdfInspectionResult,
} from "../lib/pdfProcessor";
import { BrandMark } from "./BrandMark";
import type { LegalTab } from "./LegalModal";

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
  onOpenLegal: (tab: LegalTab) => void;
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
  onOpenLegal,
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

    const check = await verifyIsPdfFile(file);
    if (!check.ok) {
      setUploadError(check.reason);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setSelectedFile(file);
    setInspecting(true);
    try {
      const info = await inspectPdfFile(file);
      setInspection(info);
      setPaperTitle(file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim());
      setPageRange("");
    } catch {
      setUploadError("Could not read this PDF. Check that it is not password-protected.");
      setSelectedFile(null);
      setInspection(null);
    } finally {
      setInspecting(false);
    }
  };

  const handleAnswerKeyFileSelected = async (file: File | null) => {
    setUploadError(null);
    if (!file) {
      setAnswerKeyFile(null);
      return;
    }
    const check = await verifyIsPdfFile(file);
    if (!check.ok) {
      setUploadError(`Answer key: ${check.reason}`);
      setAnswerKeyFile(null);
      if (keyFileInputRef.current) keyFileInputRef.current.value = "";
      return;
    }
    setAnswerKeyFile(file);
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

  const navLinkClass =
    "relative px-3.5 py-1.5 rounded-xl text-[13.5px] font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer";

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Floating macOS Liquid Glass Navigation Bar */}
      <div className="sticky top-2.5 sm:top-3.5 z-30 w-full px-3 sm:px-6 lg:px-10">
        <header className="max-w-5xl mx-auto rounded-2xl liquid-glass-nav px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#converter"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl shrink-0"
            aria-label="JEECBT home"
          >
            <BrandMark size="md" />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1.5"
          >
            <a href="#converter" className={navLinkClass}>
              Convert
            </a>
            <a href="#library" className={navLinkClass}>
              Library
            </a>
            <a href="#patterns" className={navLinkClass}>
              Patterns
            </a>
            <button
              type="button"
              onClick={onOpenThemeSettings}
              className={navLinkClass}
            >
              Theme
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenThemeSettings}
              aria-label="Theme settings"
              className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 bg-white/50 dark:bg-white/10 border border-white/70 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 transition-all cursor-pointer"
            >
              <Palette className="w-4 h-4" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={triggerUploadClick}
              className="btn-glossy px-4 py-2 text-[13px] font-semibold text-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span>Upload PDF</span>
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-16 sm:pt-12 sm:pb-20 space-y-12 sm:space-y-16">
        {/* Resume Unfinished Exam Strip */}
        {activeSession && (
          <div className="liquid-glass rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                style={{
                  background: "linear-gradient(145deg, #38bdf8, #2563eb)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4)",
                }}
              >
                <Timer className="w-5 h-5" strokeWidth={2.2} />
              </div>
              <div className="space-y-0.5 text-slate-900 dark:text-slate-100 min-w-0">
                <div className="text-sm font-bold">Unfinished test ready to resume</div>
                <div className="text-[13px] text-slate-600 dark:text-slate-300 font-mono-tabular truncate">
                  {Math.floor(activeSession.remainingSeconds / 60)} min{" "}
                  {activeSession.remainingSeconds % 60} sec left · {activeSession.candidateName}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onDiscardSession}
                className="flex-1 sm:flex-none px-4 py-2 text-[13px] font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={onResumeSession}
                className="btn-glossy flex-1 sm:flex-none px-4 py-2 text-[13px] font-semibold rounded-xl text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.3} />
                Resume
              </button>
            </div>
          </div>
        )}

        {/* Bold Editorial Hero + Liquid Glass Converter */}
        <section id="converter" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-11 items-center">
          {/* Left Hero Statement */}
          <div className="lg:col-span-5 min-w-0 text-center lg:text-left space-y-6">
            <h1
              className="text-slate-950 dark:text-white font-extrabold tracking-[-0.038em] leading-[1.03] mx-auto lg:mx-0 max-w-xl"
              style={{
                fontSize: "clamp(2.5rem, 5vw, 3.8rem)",
                textWrap: "balance",
              }}
            >
              Turn any test PDF into a{" "}
              <span className="hero-accent-text">real exam screen.</span>
            </h1>

            <p
              className="text-[15.5px] sm:text-[16.5px] leading-[1.6] font-medium text-slate-700 dark:text-slate-200 mx-auto lg:mx-0 max-w-[26rem]"
              style={{ textWrap: "balance" }}
            >
              Practice your coaching PDFs inside authentic NTA and IIT Advanced interfaces with live timers, crisp math, and diagrams.
            </p>

            {/* Upgraded Glass Preview Action Buttons */}
            <div className="pt-1 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch justify-center lg:justify-start gap-3 w-full max-w-lg mx-auto lg:mx-0 lg:max-w-[19rem]">
              <button
                type="button"
                onClick={() => onOpenSamplePaper("mains")}
                className="group glass-action-btn px-3.5 py-2.5 rounded-2xl text-left flex items-center gap-3 cursor-pointer flex-1 min-w-0"
              >
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{
                    background: "linear-gradient(145deg, #38bdf8 0%, #2563eb 100%)",
                    boxShadow:
                      "0 6px 14px -6px rgba(37, 99, 235, 0.7), inset 0 1px 0 rgba(255,255,255,0.45)",
                  }}
                >
                  <MonitorCheck className="w-[18px] h-[18px]" strokeWidth={2.2} />
                </span>
                <span className="flex-1 min-w-0 pr-1">
                  <span className="block text-[13.5px] font-bold text-slate-950 dark:text-white leading-tight truncate">
                    Preview JEE Main
                  </span>
                  <span className="block text-[11.5px] font-medium text-slate-600 dark:text-slate-300 leading-tight mt-0.5 truncate">
                    NTA style demo
                  </span>
                </span>
                <ChevronRight
                  className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-transform duration-150 group-hover:translate-x-0.5 shrink-0"
                  strokeWidth={2.4}
                />
              </button>

              <button
                type="button"
                onClick={() => onOpenSamplePaper("advanced")}
                className="group glass-action-btn px-3.5 py-2.5 rounded-2xl text-left flex items-center gap-3 cursor-pointer flex-1 min-w-0"
              >
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{
                    background: "linear-gradient(145deg, #818cf8 0%, #4f46e5 100%)",
                    boxShadow:
                      "0 6px 14px -6px rgba(79, 70, 229, 0.7), inset 0 1px 0 rgba(255,255,255,0.45)",
                  }}
                >
                  <Layers className="w-[18px] h-[18px]" strokeWidth={2.2} />
                </span>
                <span className="flex-1 min-w-0 pr-1">
                  <span className="block text-[13.5px] font-bold text-slate-950 dark:text-white leading-tight truncate">
                    Preview Advanced
                  </span>
                  <span className="block text-[11.5px] font-medium text-slate-600 dark:text-slate-300 leading-tight mt-0.5 truncate">
                    IIT multi-section
                  </span>
                </span>
                <ChevronRight
                  className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-transform duration-150 group-hover:translate-x-0.5 shrink-0"
                  strokeWidth={2.4}
                />
              </button>
            </div>
          </div>

          {/* Right Liquid Glass Converter Card */}
          <div className="lg:col-span-7 min-w-0 w-full">
            <div className="liquid-glass rounded-[28px] p-5 sm:p-7 text-slate-900 dark:text-slate-100 space-y-5">
              {/* Step 1: Pattern Selector */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-[13.5px] font-bold text-slate-800 dark:text-slate-100">
                    Exam Pattern
                  </span>
                  <label className="inline-flex items-center gap-2 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                    <Timer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" strokeWidth={2.2} />
                    <span>Time</span>
                    <input
                      type="number"
                      min={15}
                      max={360}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value) || 180)}
                      className="w-[68px] px-2.5 py-1 rounded-lg border border-slate-900/14 dark:border-white/15 bg-white/85 dark:bg-slate-900/65 font-mono-tabular text-[13px] font-semibold text-center text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
                    />
                    <span>min</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-slate-900/[0.07] dark:bg-white/[0.07] border border-slate-900/[0.05] dark:border-white/[0.06]">
                  {(["mains", "advanced"] as ExamPattern[]).map((p) => {
                    const active = pattern === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handlePatternChange(p)}
                        className={`py-2.5 px-3 rounded-xl text-sm font-bold transition-all duration-150 cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 ${
                          active
                            ? "bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-[0_6px_16px_-8px_rgba(15,23,42,0.3)]"
                            : "text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                        }`}
                      >
                        {p === "mains" ? (
                          <MonitorCheck
                            className={`w-4 h-4 ${active ? "text-blue-600 dark:text-blue-400" : "opacity-70"}`}
                            strokeWidth={2.2}
                          />
                        ) : (
                          <Layers
                            className={`w-4 h-4 ${active ? "text-indigo-600 dark:text-indigo-400" : "opacity-70"}`}
                            strokeWidth={2.2}
                          />
                        )}
                        <span>{PATTERN_DEFAULTS[p].label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 text-[12.5px] font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2 px-0.5">
                  <span>
                    {pattern === "mains"
                      ? "+4 / −1 marking · 20 MCQ + 5 Numerical per subject"
                      : "Variable sections & partial marking detected from PDF"}
                  </span>
                </div>
              </div>

              {/* Step 2: PDF Dropzone */}
              <div>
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
                    className={`group rounded-2xl border-2 border-dashed px-5 py-9 sm:py-10 text-center transition-all duration-200 cursor-pointer ${
                      isDragging
                        ? "border-blue-500 bg-blue-500/10 scale-[1.005]"
                        : "border-slate-900/16 dark:border-white/20 bg-white/48 dark:bg-slate-900/32 hover:bg-white/70 dark:hover:bg-slate-900/50 hover:border-blue-500/45"
                    }`}
                  >
                    <div
                      className="w-14 h-14 mx-auto mb-3.5 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5"
                      style={{
                        background:
                          "linear-gradient(145deg, rgba(59,130,246,0.16) 0%, rgba(14,165,233,0.08) 100%)",
                        boxShadow:
                          "0 10px 24px -10px rgba(37, 99, 235, 0.35), inset 0 1px 0 rgba(255,255,255,0.8)",
                      }}
                    >
                      <FileUp
                        className="w-6 h-6 text-blue-600 dark:text-blue-400"
                        strokeWidth={2.2}
                      />
                    </div>
                    <div className="text-[15.5px] font-bold text-slate-950 dark:text-white tracking-tight">
                      {inspecting ? "Reading PDF..." : "Drop your PDF here or tap to browse"}
                    </div>
                    <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300 mt-1">
                      PDF files only · Larger files are reduced automatically
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-900/12 dark:border-white/14 bg-white/72 dark:bg-slate-900/55 p-4 flex items-center gap-3.5 shadow-sm">
                    {inspection?.firstPagePreviewUrl ? (
                      <img
                        src={inspection.firstPagePreviewUrl}
                        alt="First page preview"
                        className="w-12 h-16 sm:w-14 sm:h-20 object-cover rounded-lg border border-slate-900/10 dark:border-white/15 bg-white shrink-0 shadow-sm"
                      />
                    ) : (
                      <div className="w-12 h-16 sm:w-14 sm:h-20 rounded-lg border border-slate-900/10 dark:border-white/15 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" strokeWidth={2} />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-slate-950 dark:text-white truncate">
                        {selectedFile.name}
                      </div>
                      {inspection && (
                        <div className="mt-1 text-[13px] text-slate-600 dark:text-slate-300 font-mono-tabular flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{inspection.pageCount} pages</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatBytes(inspection.originalBytes)}</span>
                          <span aria-hidden="true">→</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            ~{formatBytes(inspection.estimatedCompressedBytes)}
                          </span>
                        </div>
                      )}
                      {inspection?.needsCompression ||
                      (inspection?.originalBytes ?? 0) > RECOMMENDED_PDF_MAX_MB * 1024 * 1024 ||
                      (inspection?.pageCount ?? 0) > RECOMMENDED_PAGE_MAX ? (
                        <div className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                          <span>Exceeds range — size will be reduced automatically first</span>
                        </div>
                      ) : inspection ? (
                        <div className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                          <span>Ready to convert</span>
                        </div>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      aria-label="Remove PDF"
                      className="p-2 rounded-xl text-slate-500 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" strokeWidth={2.2} />
                    </button>
                  </div>
                )}

                {uploadError && (
                  <div className="mt-2.5 text-[13px] font-medium text-red-700 dark:text-red-300 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                    <span>{uploadError}</span>
                  </div>
                )}
              </div>

              {/* Optional Extras — Collapsed by default */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedOptions((v) => !v)}
                  className="text-[13px] font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={2.2} />
                  <span>{showAdvancedOptions ? "Hide optional settings" : "Optional settings"}</span>
                </button>

                {showAdvancedOptions && (
                  <div className="mt-3 pt-3.5 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Test Name
                        </label>
                        <input
                          type="text"
                          value={paperTitle}
                          onChange={(e) => setPaperTitle(e.target.value)}
                          placeholder="Full Mock Test 01"
                          className="w-full px-3 py-2 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Pages (blank = all)
                        </label>
                        <input
                          type="text"
                          value={pageRange}
                          onChange={(e) => setPageRange(e.target.value)}
                          placeholder={inspection ? `1-${inspection.pageCount}` : "e.g. 2-20"}
                          className="w-full px-3 py-2 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 text-[13px] font-mono-tabular text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5" strokeWidth={2.2} />
                          Answer Key (optional)
                        </label>
                        <button
                          type="button"
                          onClick={() => keyFileInputRef.current?.click()}
                          className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer truncate max-w-[180px]"
                        >
                          {answerKeyFile ? answerKeyFile.name : "Attach key PDF"}
                        </button>
                        <input
                          ref={keyFileInputRef}
                          type="file"
                          accept=".pdf,application/pdf"
                          className="hidden"
                          onChange={(e) => void handleAnswerKeyFileSelected(e.target.files?.[0] ?? null)}
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={answerKeyText}
                        onChange={(e) => setAnswerKeyText(e.target.value)}
                        placeholder="Paste key text, e.g. 1-B, 2-A, 3-29"
                        className="w-full px-3 py-2 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Single Glossy Primary Action */}
              <button
                type="button"
                disabled={inspecting}
                onClick={handleSubmit}
                className="group btn-glossy w-full py-3.5 px-5 rounded-2xl text-[15px] font-bold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span>{selectedFile ? "Convert to Mock Test" : "Choose PDF"}</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  strokeWidth={2.4}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Saved Library & History */}
        <section id="library" className="space-y-5">
          <div className="flex items-center gap-3.5">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-800 dark:text-white shrink-0 liquid-glass-subtle"
              aria-hidden="true"
            >
              <BookOpenCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" strokeWidth={2.2} />
            </span>
            <div>
              <h2 className="text-2xl sm:text-[26px] font-extrabold tracking-[-0.03em] text-slate-950 dark:text-white leading-tight">
                Your Library
              </h2>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mt-0.5">
                Saved papers and score reports stay on this device.
              </p>
            </div>
          </div>

          {savedPapers.length === 0 && attempts.length === 0 ? (
            <div className="liquid-glass rounded-3xl p-8 sm:p-10 text-center text-slate-700 dark:text-slate-300">
              <div
                className="w-12 h-12 mx-auto mb-3 rounded-2xl flex items-center justify-center"
                style={{
                  background:
                    "linear-gradient(145deg, rgba(148,163,184,0.22) 0%, rgba(148,163,184,0.08) 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.65)",
                }}
              >
                <FolderOpen className="w-6 h-6 text-slate-600 dark:text-slate-300" strokeWidth={2} />
              </div>
              <div className="text-[15.5px] font-bold text-slate-950 dark:text-white">
                No tests yet
              </div>
              <p className="text-sm mt-1">
                Convert a PDF above or try a sample preview to get started.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-blue-500/12 dark:bg-blue-400/15 flex items-center justify-center">
                    <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" strokeWidth={2.2} />
                  </span>
                  <span>Papers</span>
                  <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ({savedPapers.length})
                  </span>
                </h3>
                {savedPapers.length === 0 ? (
                  <p className="text-[13px] text-slate-600 dark:text-slate-400">
                    Your uploaded PDFs will appear here.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-900/10 dark:divide-white/10">
                    {savedPapers.map((p) => (
                      <div
                        key={p.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-950 dark:text-white truncate">
                            {p.title}
                          </div>
                          <div className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5 font-mono-tabular">
                            {p.pattern === "mains" ? "JEE Main" : "Advanced"} · {p.questions.length} Qs ·{" "}
                            {p.durationMinutes} min
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenPaperReview(p)}
                            className="px-3 py-1.5 text-[13px] font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartPaperExam(p)}
                            className="btn-glossy px-3.5 py-1.5 text-[13px] font-semibold rounded-xl text-white cursor-pointer"
                          >
                            Start
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${p.title}`}
                            onClick={() => onDeletePaper(p.id)}
                            className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={2.1} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-indigo-500/12 dark:bg-indigo-400/15 flex items-center justify-center">
                    <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" strokeWidth={2.2} />
                  </span>
                  <span>Results</span>
                  <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                    ({attempts.length})
                  </span>
                </h3>
                {attempts.length === 0 ? (
                  <p className="text-[13px] text-slate-600 dark:text-slate-400">
                    Submit a test to see your score report here.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-900/10 dark:divide-white/10">
                    {attempts.slice(0, 6).map((a) => (
                      <div
                        key={a.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-950 dark:text-white truncate">
                            {a.paperTitle}
                          </div>
                          <div className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5 font-mono-tabular flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>
                              {a.totalScore}/{a.maxScore}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{a.accuracy}% accuracy</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" strokeWidth={2.1} />
                              {Math.max(1, Math.round(a.timeTakenSeconds / 60))}m
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onViewAttempt(a)}
                          className="self-start sm:self-center px-3.5 py-1.5 text-[13px] font-semibold rounded-xl border border-slate-900/15 dark:border-white/15 bg-white/40 dark:bg-white/5 hover:bg-white/75 dark:hover:bg-white/10 text-slate-900 dark:text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Report
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Minimal 2-Card Pattern Defaults */}
        <section id="patterns" className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="liquid-glass rounded-3xl p-6 space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-center gap-3">
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{
                  background: "linear-gradient(145deg, #38bdf8 0%, #2563eb 100%)",
                  boxShadow:
                    "0 8px 18px -8px rgba(37, 99, 235, 0.7), inset 0 1px 0 rgba(255,255,255,0.45)",
                }}
              >
                <Gauge className="w-5 h-5" strokeWidth={2.2} />
              </span>
              <h2 className="text-xl font-extrabold tracking-[-0.025em]">
                JEE Main Defaults
              </h2>
            </div>
            <dl className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200 pt-1">
              <div className="flex justify-between gap-4 pb-2 border-b border-slate-900/[0.07] dark:border-white/[0.08]">
                <dt className="text-slate-600 dark:text-slate-400">Duration</dt>
                <dd className="font-bold font-mono-tabular">3 hours</dd>
              </div>
              <div className="flex justify-between gap-4 pb-2 border-b border-slate-900/[0.07] dark:border-white/[0.08]">
                <dt className="text-slate-600 dark:text-slate-400">Questions</dt>
                <dd className="font-bold font-mono-tabular text-right">75 (25 per subject)</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600 dark:text-slate-400">Marking</dt>
                <dd className="font-bold font-mono-tabular">+4 / −1</dd>
              </div>
            </dl>
          </div>

          <div className="liquid-glass rounded-3xl p-6 space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-center gap-3">
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{
                  background: "linear-gradient(145deg, #818cf8 0%, #4f46e5 100%)",
                  boxShadow:
                    "0 8px 18px -8px rgba(79, 70, 229, 0.7), inset 0 1px 0 rgba(255,255,255,0.45)",
                }}
              >
                <Layers className="w-5 h-5" strokeWidth={2.2} />
              </span>
              <h2 className="text-xl font-extrabold tracking-[-0.025em]">
                JEE Advanced Defaults
              </h2>
            </div>
            <dl className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200 pt-1">
              <div className="flex justify-between gap-4 pb-2 border-b border-slate-900/[0.07] dark:border-white/[0.08]">
                <dt className="text-slate-600 dark:text-slate-400">Duration</dt>
                <dd className="font-bold font-mono-tabular">3 hours</dd>
              </div>
              <div className="flex justify-between gap-4 pb-2 border-b border-slate-900/[0.07] dark:border-white/[0.08]">
                <dt className="text-slate-600 dark:text-slate-400">Sections</dt>
                <dd className="font-bold text-right">Auto-detected per subject</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600 dark:text-slate-400">Marking</dt>
                <dd className="font-bold text-right">Section-wise &amp; partial</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      {/* Structured Legal & Workspace Footer */}
      <footer className="mt-auto px-3 sm:px-6 lg:px-10 pb-5 pt-4">
        <div className="max-w-5xl mx-auto rounded-3xl liquid-glass px-6 sm:px-8 lg:px-10 py-8 sm:py-10 text-slate-700 dark:text-slate-300">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10">
            {/* Brand & Description */}
            <div className="md:col-span-6 space-y-3.5">
              <a
                href="#converter"
                className="inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
                aria-label="JEECBT home"
              >
                <BrandMark size="md" />
              </a>
              <p className="text-[13.5px] sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300 max-w-sm">
                Independent JEE mock test studio built for converting coaching PDFs into authentic NTA and IIT Advanced CBT exams with local history and analytics.
              </p>
            </div>

            {/* Workspace Links */}
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-[13.5px] font-bold text-slate-950 dark:text-white tracking-tight">
                Workspace
              </h3>
              <ul className="space-y-2 text-[13.5px]">
                <li>
                  <a
                    href="#converter"
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    Convert PDF
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenSamplePaper("mains")}
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    JEE Main Demo
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenSamplePaper("advanced")}
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Advanced Demo
                  </button>
                </li>
                <li>
                  <a
                    href="#library"
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors"
                  >
                    Saved Library
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenThemeSettings}
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Theme &amp; Wallpaper
                  </button>
                </li>
              </ul>
            </div>

            {/* Legal & Privacy Links */}
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-[13.5px] font-bold text-slate-950 dark:text-white tracking-tight">
                Legal &amp; Privacy
              </h3>
              <ul className="space-y-2 text-[13.5px]">
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal("privacy")}
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal("terms")}
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Terms of Service
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal("disclaimer")}
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Disclaimer
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal("data")}
                    className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Data &amp; Storage
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Hairline Bar */}
          <div className="mt-8 pt-5 border-t border-slate-900/10 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3 text-[12.5px] text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>© {new Date().getFullYear()} JEECBT. All rights reserved.</span>
              <span aria-hidden="true">·</span>
              <span>Not affiliated with NTA, IIT, or JEE Apex Board.</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <button
                type="button"
                onClick={() => onOpenLegal("privacy")}
                className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Privacy
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenLegal("terms")}
                className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Terms
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenLegal("disclaimer")}
                className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Disclaimer
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenLegal("data")}
                className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Data Notice
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
