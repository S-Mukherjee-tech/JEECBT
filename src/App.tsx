import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ActiveExamSession,
  AppView,
  AttemptRecord,
  ExamPaper,
  ExamPattern,
  ExtractedPageBatchResult,
  SubjectName,
  ThemeSettings,
} from "./types/exam";
import {
  ACCENTS,
  WALLPAPERS,
  createSampleAdvancedPaper,
  createSampleMainsPaper,
} from "./lib/defaults";
import {
  cropRegionFromDataUrl,
  inspectPdfFile,
  parsePageRange,
  renderAndCompressPdfPages,
} from "./lib/pdfProcessor";
import {
  applyAnswerKeysToPaper,
  buildAttemptRecord,
  buildPaperFromExtractedBatches,
} from "./lib/scoring";
import {
  clearAllStudyData,
  deleteSavedPaper,
  loadActiveSession,
  loadAttempts,
  loadSavedPapers,
  loadThemeSettings,
  saveActiveSession,
  saveAttempt,
  saveThemeSettings,
  upsertSavedPaper,
} from "./lib/storage";
import { HomeStudio } from "./components/HomeStudio";
import {
  ExtractionProgress,
  type ExtractionProgressState,
} from "./components/ExtractionProgress";
import { PaperReviewEditor } from "./components/PaperReviewEditor";
import { ExamInstructions } from "./components/ExamInstructions";
import { NtaCbtExam } from "./components/NtaCbtExam";
import { ResultAnalytics } from "./components/ResultAnalytics";
import { ThemeSettingsModal } from "./components/ThemeSettingsModal";
import { LegalModal, type LegalTab } from "./components/LegalModal";
import {
  ApiHttpError,
  buildPayloadSafeBatches,
  safeFetchJson,
} from "./lib/apiClient";

const MAX_PAGES_PER_BATCH = 4; // Uses 50% fewer API calls while staying comfortably under Vercel's 4.5 MB cap

export default function App() {
  const [view, setView] = useState<AppView>("home");
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(() => loadThemeSettings());
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>("privacy");

  const [savedPapers, setSavedPapers] = useState<ExamPaper[]>(() => loadSavedPapers());
  const [attempts, setAttempts] = useState<AttemptRecord[]>(() => loadAttempts());
  const [activeSession, setActiveSession] = useState<ActiveExamSession | null>(() =>
    loadActiveSession()
  );

  const [currentPaper, setCurrentPaper] = useState<ExamPaper | null>(null);
  const [currentAttempt, setCurrentAttempt] = useState<AttemptRecord | null>(null);
  const [candidateName, setCandidateName] = useState("JEE Aspirant");
  const [rollNumber, setRollNumber] = useState("260104821");

  const [extractFileName, setExtractFileName] = useState("");
  const [extractState, setExtractState] = useState<ExtractionProgressState>({
    phase: "compressing",
    statusMessage: "Preparing PDF...",
    currentStep: 0,
    totalSteps: 100,
    originalBytes: 0,
    compressedBytes: 0,
    pageCount: 0,
    counts: { Mathematics: 0, Physics: 0, Chemistry: 0 },
  });

  const cancelExtractRef = useRef(false);

  // Sync Tailwind v4 `.dark` class, glass blur, and accent variables
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
    const isDark =
      themeSettings.mode === "dark" || (themeSettings.mode === "system" && prefersDark);
    root.classList.toggle("dark", isDark);

    const accent = ACCENTS.find((a) => a.id === themeSettings.accent) ?? ACCENTS[0];
    root.style.setProperty("--accent-primary", accent.hex);
    root.style.setProperty("--accent-primary-hover", accent.hoverHex);
    root.style.setProperty("--glass-blur", `${themeSettings.glassBlur}px`);

    saveThemeSettings(themeSettings);
  }, [themeSettings]);

  const activeWallpaper = useMemo(
    () => WALLPAPERS.find((w) => w.id === themeSettings.wallpaper) ?? WALLPAPERS[0],
    [themeSettings.wallpaper]
  );

  const isDarkResolved = useMemo(() => {
    if (themeSettings.mode === "dark") return true;
    if (themeSettings.mode === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  }, [themeSettings.mode]);

  const applyAnswerKeysFromApi = useCallback(
    async (
      text: string,
      pages?: Array<{ pageNumber: number; mimeType: string; data: string }>
    ): Promise<number> => {
      if (!currentPaper) return 0;
      const data = await safeFetchJson<{ answers?: unknown[] }>("/api/extract/answer-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, pages }),
      });
      const answers = Array.isArray(data?.answers)
        ? (data.answers as Parameters<typeof applyAnswerKeysToPaper>[1])
        : [];
      const { updatedPaper, matchedCount } = applyAnswerKeysToPaper(currentPaper, answers);
      setCurrentPaper(updatedPaper);
      if (!updatedPaper.isSample) {
        setSavedPapers(upsertSavedPaper(updatedPaper));
      }
      return matchedCount;
    },
    [currentPaper]
  );

  const handleStartExtraction = async (params: {
    file: File;
    pattern: ExamPattern;
    durationMinutes: number;
    pageRange: string;
    answerKeyText: string;
    answerKeyFile: File | null;
    paperTitle: string;
  }) => {
    cancelExtractRef.current = false;
    setExtractFileName(params.file.name);
    setView("extracting");
    setExtractState({
      phase: "compressing",
      statusMessage: "Reading PDF pages...",
      currentStep: 2,
      totalSteps: 100,
      originalBytes: params.file.size,
      compressedBytes: 0,
      pageCount: 0,
      counts: { Mathematics: 0, Physics: 0, Chemistry: 0 },
    });

    try {
      // Fast pre-flight check so missing API routes or API keys fail cleanly right away
      const health = await safeFetchJson<{ ok?: boolean; hasApiKey?: boolean }>("/api/health");
      if (!health?.hasApiKey) {
        throw new Error(
          "GEMINI_API_KEY is not configured on this server. Add it in Vercel Project Settings > Environment Variables (or Settings > Secrets in AI Studio) and redeploy."
        );
      }

      const info = await inspectPdfFile(params.file);
      const selectedPages = parsePageRange(params.pageRange, info.pageCount);
      if (selectedPages.length === 0) {
        throw new Error("The selected page range contains no valid pages.");
      }

      const { pages, summary } = await renderAndCompressPdfPages(
        params.file,
        selectedPages,
        (current, total, pageNumber, message) => {
          if (cancelExtractRef.current) return;
          setExtractState((prev) => ({
            ...prev,
            phase: "compressing",
            statusMessage:
              message || `Reducing page ${pageNumber} (${current}/${total})...`,
            pageCount: total,
            currentStep: Math.round((current / total) * 28),
          }));
        }
      );

      if (cancelExtractRef.current) return;

      setExtractState((prev) => ({
        ...prev,
        phase: "extracting",
        compressedBytes: summary.compressedBytes,
        pageCount: pages.length,
        currentStep: 30,
        statusMessage: "Analyzing questions, LaTeX math, and diagrams...",
      }));

      const pageBatches = buildPayloadSafeBatches(pages, MAX_PAGES_PER_BATCH);
      const totalBatches = pageBatches.length;
      const batches: ExtractedPageBatchResult[] = [];
      let counts = { Mathematics: 0, Physics: 0, Chemistry: 0 };
      let previousContext = "";

      const fetchSingleSlice = async (
        slice: typeof pages,
        ctxText: string
      ): Promise<ExtractedPageBatchResult> => {
        let lastErr: unknown;
        for (let attempt = 0; attempt < 2; attempt++) {
          if (cancelExtractRef.current) {
            return { questions: [], answerKeys: [] };
          }
          try {
            const batchData = await safeFetchJson<ExtractedPageBatchResult>(
              "/api/extract/pages",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  examPattern: params.pattern,
                  previousContext: ctxText,
                  pages: slice.map((p) => ({
                    pageNumber: p.pageNumber,
                    mimeType: p.mimeType,
                    data: p.base64,
                  })),
                }),
              }
            );
            return {
              questions: Array.isArray(batchData.questions) ? batchData.questions : [],
              answerKeys: Array.isArray(batchData.answerKeys) ? batchData.answerKeys : [],
              detectedPaperTitle: batchData.detectedPaperTitle,
              detectedDurationMinutes: batchData.detectedDurationMinutes,
            };
          } catch (err) {
            lastErr = err;
            const retryable =
              err instanceof ApiHttpError ? err.isRetryable : false;
            // Don't waste retries here if we can immediately split a multi-page batch
            if (
              slice.length > 1 &&
              err instanceof ApiHttpError &&
              err.isSplitRetryable
            ) {
              throw err;
            }
            if (!retryable || attempt === 1) throw err;
            await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
          }
        }
        throw lastErr;
      };

      const recordBatchResult = (normalized: ExtractedPageBatchResult) => {
        batches.push(normalized);
        for (const q of normalized.questions ?? []) {
          const s = q.subject as SubjectName;
          if (s === "Mathematics" || s === "Physics" || s === "Chemistry") {
            counts = { ...counts, [s]: counts[s] + 1 };
          }
        }
        const lastQ = (normalized.questions ?? []).at(-1);
        if (lastQ) {
          previousContext = `Last question seen was ${lastQ.subject} ${lastQ.sectionName ?? ""} Q${lastQ.questionNumber} (${lastQ.type}).`;
        }
      };

      for (let bIdx = 0; bIdx < totalBatches; bIdx++) {
        if (cancelExtractRef.current) return;
        const slice = pageBatches[bIdx];
        const pageNums = slice.map((p) => p.pageNumber).join(", ");

        setExtractState((prev) => ({
          ...prev,
          phase: "extracting",
          statusMessage: `Extracting questions from page${slice.length > 1 ? "s" : ""} ${pageNums} (batch ${bIdx + 1}/${totalBatches})...`,
          currentStep: 30 + Math.round((bIdx / totalBatches) * 52),
        }));

        try {
          const normalized = await fetchSingleSlice(slice, previousContext);
          recordBatchResult(normalized);
        } catch (err) {
          const canSplit =
            slice.length > 1 &&
            err instanceof ApiHttpError &&
            err.isSplitRetryable;
          if (!canSplit) throw err;

          // Automatically recover from timeouts / payload limits by extracting 1 page at a time
          for (const singlePage of slice) {
            if (cancelExtractRef.current) return;
            setExtractState((prev) => ({
              ...prev,
              phase: "extracting",
              statusMessage: `Retrying page ${singlePage.pageNumber} individually for stability...`,
            }));
            const singleResult = await fetchSingleSlice([singlePage], previousContext);
            recordBatchResult(singleResult);
          }
        }

        setExtractState((prev) => ({
          ...prev,
          counts,
          currentStep: 30 + Math.round(((bIdx + 1) / totalBatches) * 52),
        }));
      }

      if (cancelExtractRef.current) return;

      // Crop high-resolution diagrams & full question snapshots directly from rendered PDF pages
      setExtractState((prev) => ({
        ...prev,
        phase: "cropping",
        statusMessage: "Cropping diagrams & original PDF snapshots...",
        currentStep: 86,
      }));

      const pageDataUrlMap = new Map<number, string>();
      for (const p of pages) {
        pageDataUrlMap.set(p.pageNumber, p.dataUrl);
      }

      const diagramUrls = new Map<string, string>();
      const questionCropUrls = new Map<string, string>();

      for (const batch of batches) {
        for (const q of batch.questions ?? []) {
          const pageUrl = pageDataUrlMap.get(q.pageNumber);
          if (!pageUrl) continue;
          const key = `${q.pageNumber}::${q.questionNumber}`;
          if (q.hasDiagram && q.diagramBox) {
            const crop = await cropRegionFromDataUrl(pageUrl, q.diagramBox, 18);
            if (crop) diagramUrls.set(key, crop);
          }
          if (q.questionBox) {
            const fullCrop = await cropRegionFromDataUrl(pageUrl, q.questionBox, 16);
            if (fullCrop) questionCropUrls.set(key, fullCrop);
          }
        }
      }

      const detectedTitle = batches.find((b) => b.detectedPaperTitle)?.detectedPaperTitle;
      let paper = buildPaperFromExtractedBatches({
        title: params.paperTitle || detectedTitle || `${params.pattern === "mains" ? "JEE Main" : "JEE Advanced"} Mock Test`,
        pattern: params.pattern,
        durationMinutes: params.durationMinutes,
        sourceFileName: params.file.name,
        totalPages: summary.pageCount,
        originalSizeBytes: summary.originalBytes,
        compressedSizeBytes: summary.compressedBytes,
        batches,
        diagramUrls,
        questionCropUrls,
      });

      // Optional separate answer key parsing
      if (params.answerKeyText.trim() || params.answerKeyFile) {
        setExtractState((prev) => ({
          ...prev,
          phase: "answer_key",
          statusMessage: "Matching provided answer key...",
          currentStep: 94,
        }));
        try {
          let keyPagesPayload: Array<{ pageNumber: number; mimeType: string; data: string }> | undefined;
          if (params.answerKeyFile) {
            const keyInfo = await inspectPdfFile(params.answerKeyFile);
            const keyPageNums = Array.from(
              { length: Math.min(keyInfo.pageCount, 4) },
              (_, i) => i + 1
            );
            const keyRendered = await renderAndCompressPdfPages(params.answerKeyFile, keyPageNums);
            keyPagesPayload = keyRendered.pages.map((p) => ({
              pageNumber: p.pageNumber,
              mimeType: p.mimeType,
              data: p.base64,
            }));
          }
          const keyJson = await safeFetchJson<{ answers?: unknown[] }>(
            "/api/extract/answer-key",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                text: params.answerKeyText.trim(),
                pages: keyPagesPayload,
              }),
            }
          );
          if (Array.isArray(keyJson?.answers)) {
            paper = applyAnswerKeysToPaper(paper, keyJson.answers as Parameters<typeof applyAnswerKeysToPaper>[1]).updatedPaper;
          }
        } catch {
          // Proceed cleanly to review even if optional key parsing fails
        }
      }

      if (paper.questions.length === 0) {
        throw new Error(
          "No questions could be extracted from those pages. Verify the page range contains question pages and retry."
        );
      }

      setCurrentPaper(paper);
      setSavedPapers(upsertSavedPaper(paper));
      setExtractState((prev) => ({
        ...prev,
        phase: "done",
        currentStep: 100,
        statusMessage: `Extracted ${paper.questions.length} questions across ${paper.sections.length} section(s).`,
      }));
      setTimeout(() => {
        if (!cancelExtractRef.current) setView("review");
      }, 350);
    } catch (err) {
      if (cancelExtractRef.current) return;
      const msg = err instanceof Error ? err.message : "Unexpected error converting PDF.";
      setExtractState((prev) => ({
        ...prev,
        phase: "error",
        statusMessage: "Could not complete PDF extraction",
        errorMessage: msg,
      }));
    }
  };

  const handleOpenSamplePaper = (pattern: ExamPattern) => {
    const sample = pattern === "mains" ? createSampleMainsPaper() : createSampleAdvancedPaper();
    setCurrentPaper(sample);
    setView("instructions");
  };

  const handleStartExamFromPaper = (paper: ExamPaper) => {
    const firstQ = paper.questions[0];
    const newSession: ActiveExamSession = {
      paperId: paper.id,
      candidateName: candidateName || "JEE Aspirant",
      rollNumber: rollNumber || "260104821",
      startedAt: Date.now(),
      remainingSeconds: paper.durationMinutes * 60,
      currentSectionId: firstQ?.sectionId ?? paper.sections[0]?.id ?? "",
      currentQuestionId: firstQ?.id ?? "",
      answers: {},
      language: "English",
      fontScale: 1,
    };
    setCurrentPaper(paper);
    setActiveSession(newSession);
    saveActiveSession(newSession);
    setView("exam");
  };

  const handleResumeSession = () => {
    if (!activeSession) return;
    let found = savedPapers.find((p) => p.id === activeSession.paperId) ?? null;
    if (!found) {
      if (activeSession.paperId === "sample-jee-mains-demo") {
        found = createSampleMainsPaper();
      } else if (activeSession.paperId === "sample-jee-adv-demo") {
        found = createSampleAdvancedPaper();
      }
    }
    if (!found) {
      saveActiveSession(null);
      setActiveSession(null);
      return;
    }
    setCurrentPaper(found);
    setView("exam");
  };

  const handleDiscardSession = () => {
    saveActiveSession(null);
    setActiveSession(null);
  };

  const handleSessionUpdate = useCallback((updated: ActiveExamSession) => {
    setActiveSession(updated);
    saveActiveSession(updated);
  }, []);

  const handleSubmitExam = useCallback(
    (finalSession: ActiveExamSession) => {
      if (!currentPaper) return;
      const totalSec = currentPaper.durationMinutes * 60;
      const timeTaken = Math.max(1, totalSec - finalSession.remainingSeconds);
      const record = buildAttemptRecord(
        currentPaper,
        finalSession.answers,
        finalSession.candidateName,
        timeTaken
      );
      saveActiveSession(null);
      setActiveSession(null);
      setAttempts(saveAttempt(record));
      setCurrentAttempt(record);
      setView("results");
    },
    [currentPaper]
  );

  const handleUpdatePaper = (updated: ExamPaper) => {
    setCurrentPaper(updated);
    if (!updated.isSample) {
      setSavedPapers(upsertSavedPaper(updated));
    }
  };

  const handleDeletePaper = (paperId: string) => {
    setSavedPapers(deleteSavedPaper(paperId));
    if (activeSession?.paperId === paperId) {
      handleDiscardSession();
    }
  };

  const handleViewAttempt = (attempt: AttemptRecord) => {
    let found = savedPapers.find((p) => p.id === attempt.paperId) ?? null;
    if (!found) {
      if (attempt.paperId === "sample-jee-mains-demo") found = createSampleMainsPaper();
      if (attempt.paperId === "sample-jee-adv-demo") found = createSampleAdvancedPaper();
    }
    setCurrentPaper(found);
    setCurrentAttempt(attempt);
    setView("results");
  };

  const handleUpdateResultKey = (
    paperId: string,
    questionId: string,
    value: { correctOptions?: string[]; numericalAnswer?: string }
  ) => {
    if (!currentPaper || currentPaper.id !== paperId || !currentAttempt) return;
    const updatedPaper: ExamPaper = {
      ...currentPaper,
      questions: currentPaper.questions.map((q) =>
        q.id === questionId ? { ...q, ...value } : q
      ),
    };
    setCurrentPaper(updatedPaper);
    if (!updatedPaper.isSample) {
      setSavedPapers(upsertSavedPaper(updatedPaper));
    }
    const reScored = buildAttemptRecord(
      updatedPaper,
      currentAttempt.answers,
      currentAttempt.candidateName,
      currentAttempt.timeTakenSeconds,
      currentAttempt.id
    );
    setCurrentAttempt(reScored);
    setAttempts(saveAttempt(reScored));
  };

  // Authentic NTA / TCS iON views render cleanly without macOS wallpaper
  if (view === "instructions" && currentPaper) {
    return (
      <ExamInstructions
        paper={currentPaper}
        candidateName={candidateName}
        rollNumber={rollNumber}
        onUpdateCandidate={(n, r) => {
          setCandidateName(n);
          setRollNumber(r);
        }}
        onBack={() => {
          setView(currentPaper.isSample ? "home" : "review");
        }}
        onProceed={() => handleStartExamFromPaper(currentPaper)}
      />
    );
  }

  if (view === "exam" && currentPaper && activeSession) {
    return (
      <NtaCbtExam
        paper={currentPaper}
        initialSession={activeSession}
        soundCue={themeSettings.soundCue}
        onSessionUpdate={handleSessionUpdate}
        onSubmitExam={handleSubmitExam}
        onExitToHome={() => setView("home")}
      />
    );
  }

  // macOS Liquid Glass desktop shell for Home, Extraction Progress, Review, and Results
  return (
    <div className="relative min-h-screen overflow-x-clip">
      {/* Realistic Fixed Wallpaper Background */}
      <div className="fixed inset-0 z-0 pointer-events-none bg-slate-200 dark:bg-slate-950">
        <img
          src={activeWallpaper.url}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 transition-colors duration-300"
          style={{
            backgroundColor: isDarkResolved
              ? activeWallpaper.scrimDark
              : activeWallpaper.scrimLight,
          }}
        />
      </div>

      {view === "home" && (
        <HomeStudio
          savedPapers={savedPapers}
          attempts={attempts}
          activeSession={activeSession}
          onStartExtraction={(p) => void handleStartExtraction(p)}
          onOpenSamplePaper={handleOpenSamplePaper}
          onOpenPaperReview={(paper) => {
            setCurrentPaper(paper);
            setView("review");
          }}
          onStartPaperExam={(paper) => {
            setCurrentPaper(paper);
            setView("instructions");
          }}
          onResumeSession={handleResumeSession}
          onDiscardSession={handleDiscardSession}
          onDeletePaper={handleDeletePaper}
          onViewAttempt={handleViewAttempt}
          onOpenThemeSettings={() => setThemeModalOpen(true)}
          onOpenLegal={(tab) => {
            setLegalTab(tab);
            setLegalModalOpen(true);
          }}
        />
      )}

      {view === "extracting" && (
        <ExtractionProgress
          state={extractState}
          fileName={extractFileName}
          onCancel={() => {
            cancelExtractRef.current = true;
            setView("home");
          }}
        />
      )}

      {view === "review" && currentPaper && (
        <PaperReviewEditor
          paper={currentPaper}
          onUpdatePaper={handleUpdatePaper}
          onBackHome={() => setView("home")}
          onProceedToInstructions={(p) => {
            setCurrentPaper(p);
            setView("instructions");
          }}
          onApplyAnswerKeysFromApi={applyAnswerKeysFromApi}
        />
      )}

      {view === "results" && currentAttempt && (
        <ResultAnalytics
          attempt={currentAttempt}
          paper={currentPaper}
          onBackHome={() => setView("home")}
          onRetake={(p) => {
            setCurrentPaper(p);
            setView("instructions");
          }}
          onUpdateAnswerKey={handleUpdateResultKey}
        />
      )}

      <ThemeSettingsModal
        open={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
        settings={themeSettings}
        onChange={setThemeSettings}
      />

      <LegalModal
        open={legalModalOpen}
        activeTab={legalTab}
        onTabChange={setLegalTab}
        onClose={() => setLegalModalOpen(false)}
        paperCount={savedPapers.length}
        attemptCount={attempts.length}
        onClearLocalData={() => {
          clearAllStudyData();
          setSavedPapers([]);
          setAttempts([]);
          setActiveSession(null);
          setCurrentPaper(null);
          setCurrentAttempt(null);
        }}
      />
    </div>
  );
}
