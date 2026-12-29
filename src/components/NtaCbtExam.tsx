import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Delete,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Menu,
  User,
  X,
} from "lucide-react";
import type {
  ActiveExamSession,
  ExamPaper,
  ExamQuestion,
  QuestionStatus,
  SubjectName,
  UserAnswer,
} from "../types/exam";
import {
  formatMarkingShort,
  formatQuestionTypeLabel,
  getEffectiveMarking,
  isAnswerProvided,
} from "../lib/scoring";
import { MathText } from "./MathText";
import { NtaStatusBadge } from "./NtaStatusBadge";

interface NtaCbtExamProps {
  paper: ExamPaper;
  initialSession: ActiveExamSession;
  soundCue: boolean;
  onSessionUpdate: (session: ActiveExamSession) => void;
  onSubmitExam: (finalSession: ActiveExamSession) => void;
  onExitToHome: () => void;
}

function formatHms(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(
    secs
  ).padStart(2, "0")}`;
}

function playWarningBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      void ctx.close();
    }, 180);
  } catch {
    // Ignore audio context restriction errors
  }
}

const KEYPAD_KEYS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ".", "-"];

export const NtaCbtExam: React.FC<NtaCbtExamProps> = ({
  paper,
  initialSession,
  soundCue,
  onSessionUpdate,
  onSubmitExam,
  onExitToHome,
}) => {
  const isAdv = paper.pattern === "advanced";
  const headerBg = isAdv ? "#2b6e98" : "#194985";
  const sectionActiveBg = isAdv ? "#3988bd" : "#3071b8";

  const [session, setSession] = useState<ActiveExamSession>(() => {
    const firstQ =
      paper.questions.find((q) => q.id === initialSession.currentQuestionId) ??
      paper.questions[0];
    const answers = { ...initialSession.answers };
    if (firstQ && (!answers[firstQ.id] || answers[firstQ.id].status === "not_visited")) {
      answers[firstQ.id] = {
        ...(answers[firstQ.id] ?? { timeSpentSeconds: 0 }),
        status: "not_answered",
        visitedAt: Date.now(),
      };
    }
    return {
      ...initialSession,
      currentQuestionId: firstQ?.id ?? "",
      currentSectionId: firstQ?.sectionId ?? paper.sections[0]?.id ?? "",
      answers,
    };
  });

  // Draft input for the currently viewed question (saved on Save & Next / Mark / jump)
  const currentQuestion = useMemo(
    () => paper.questions.find((q) => q.id === session.currentQuestionId) ?? paper.questions[0],
    [paper.questions, session.currentQuestionId]
  );

  const currentSection = useMemo(
    () => paper.sections.find((s) => s.id === currentQuestion?.sectionId) ?? paper.sections[0],
    [paper.sections, currentQuestion]
  );

  const [paletteOpen, setPaletteOpen] = useState(true);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [showRawCrop, setShowRawCrop] = useState(false);
  const [showQuestionPaperModal, setShowQuestionPaperModal] = useState(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [hoveredSectionId, setHoveredSectionId] = useState<string | null>(null);

  const sessionRef = useRef(session);
  sessionRef.current = session;
  const lastTickRef = useRef<number>(Date.now());
  const warned15Ref = useRef(false);
  const warned5Ref = useRef(false);
  const submittedRef = useRef(false);

  // Sync draft toggle off whenever switching questions
  useEffect(() => {
    setShowRawCrop(false);
  }, [currentQuestion?.id]);

  // Persist session updates
  useEffect(() => {
    onSessionUpdate(session);
  }, [session, onSessionUpdate]);

  // Drift-resistant countdown timer + active question time tracker
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (submittedRef.current) return;
      const now = Date.now();
      const elapsedSec = Math.floor((now - lastTickRef.current) / 1000);
      if (elapsedSec < 1) return;
      lastTickRef.current += elapsedSec * 1000;

      setSession((prev) => {
        const nextRemaining = Math.max(0, prev.remainingSeconds - elapsedSec);
        const curId = prev.currentQuestionId;
        const curAns = prev.answers[curId] ?? {
          status: "not_answered" as QuestionStatus,
          timeSpentSeconds: 0,
        };
        const updated: ActiveExamSession = {
          ...prev,
          remainingSeconds: nextRemaining,
          answers: {
            ...prev.answers,
            [curId]: {
              ...curAns,
              timeSpentSeconds: (curAns.timeSpentSeconds ?? 0) + elapsedSec,
            },
          },
        };

        if (soundCue && nextRemaining <= 900 && nextRemaining > 890 && !warned15Ref.current) {
          warned15Ref.current = true;
          playWarningBeep();
        }
        if (soundCue && nextRemaining <= 300 && nextRemaining > 290 && !warned5Ref.current) {
          warned5Ref.current = true;
          playWarningBeep();
        }
        if (nextRemaining === 0 && !submittedRef.current) {
          submittedRef.current = true;
          setTimeout(() => onSubmitExam(updated), 50);
        }
        return updated;
      });
    }, 450);

    return () => window.clearInterval(interval);
  }, [onSubmitExam, soundCue]);

  const orderedSubjects = useMemo(() => {
    const seen: SubjectName[] = [];
    for (const sec of paper.sections) {
      if (!seen.includes(sec.subject)) seen.push(sec.subject);
    }
    return seen;
  }, [paper.sections]);

  const activeSubjectSections = useMemo(
    () =>
      paper.sections.filter((s) => s.subject === (currentSection?.subject ?? orderedSubjects[0])),
    [paper.sections, currentSection?.subject, orderedSubjects]
  );

  const sectionQuestions = useMemo(
    () => paper.questions.filter((q) => q.sectionId === currentSection?.id),
    [paper.questions, currentSection?.id]
  );

  const currentQuestionIndex = useMemo(
    () => paper.questions.findIndex((q) => q.id === currentQuestion?.id),
    [paper.questions, currentQuestion?.id]
  );

  const currentAnswer: UserAnswer = currentQuestion
    ? session.answers[currentQuestion.id] ?? {
        status: "not_answered",
        timeSpentSeconds: 0,
      }
    : { status: "not_visited", timeSpentSeconds: 0 };

  const getQuestionStatus = (qId: string): QuestionStatus => {
    return session.answers[qId]?.status ?? "not_visited";
  };

  // Global & section-wise counts
  const overallCounts = useMemo(() => {
    const c = {
      not_visited: 0,
      not_answered: 0,
      answered: 0,
      marked_review: 0,
      answered_marked: 0,
    };
    for (const q of paper.questions) {
      const st = session.answers[q.id]?.status ?? "not_visited";
      c[st] += 1;
    }
    return c;
  }, [paper.questions, session.answers]);

  const sectionCountsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        total: number;
        not_visited: number;
        not_answered: number;
        answered: number;
        marked_review: number;
        answered_marked: number;
      }
    >();
    for (const sec of paper.sections) {
      map.set(sec.id, {
        total: 0,
        not_visited: 0,
        not_answered: 0,
        answered: 0,
        marked_review: 0,
        answered_marked: 0,
      });
    }
    for (const q of paper.questions) {
      const bucket = map.get(q.sectionId);
      if (!bucket) continue;
      bucket.total += 1;
      bucket[session.answers[q.id]?.status ?? "not_visited"] += 1;
    }
    return map;
  }, [paper.sections, paper.questions, session.answers]);

  const navigateToQuestion = (targetQ: ExamQuestion) => {
    setSession((prev) => {
      const answers = { ...prev.answers };
      const existing = answers[targetQ.id];
      if (!existing || existing.status === "not_visited") {
        answers[targetQ.id] = {
          ...(existing ?? { timeSpentSeconds: 0 }),
          status: "not_answered",
          visitedAt: Date.now(),
        };
      }
      return {
        ...prev,
        currentQuestionId: targetQ.id,
        currentSectionId: targetQ.sectionId,
        answers,
      };
    });
    setMobilePaletteOpen(false);
  };

  const handleSelectOption = (label: string) => {
    if (!currentQuestion) return;
    setSession((prev) => {
      const existing = prev.answers[currentQuestion.id] ?? {
        status: "not_answered" as QuestionStatus,
        timeSpentSeconds: 0,
      };
      let nextOpts: string[];
      if (currentQuestion.type === "multiple_correct") {
        const cur = existing.selectedOptions ?? [];
        nextOpts = cur.includes(label)
          ? cur.filter((x) => x !== label)
          : [...cur, label].sort();
      } else {
        nextOpts = [label];
      }
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [currentQuestion.id]: {
            ...existing,
            selectedOptions: nextOpts,
          },
        },
      };
    });
  };

  const handleNumericChange = (nextValue: string) => {
    if (!currentQuestion) return;
    // Allow optional leading minus, digits, and single decimal point
    if (nextValue !== "" && !/^-?\d*\.?\d*$/.test(nextValue)) return;
    if (nextValue.length > 16) return;

    setSession((prev) => {
      const existing = prev.answers[currentQuestion.id] ?? {
        status: "not_answered" as QuestionStatus,
        timeSpentSeconds: 0,
      };
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [currentQuestion.id]: {
            ...existing,
            numericalValue: nextValue,
          },
        },
      };
    });
  };

  const handleKeypadPress = (key: string) => {
    const cur = currentAnswer.numericalValue ?? "";
    if (key === "BACKSPACE") {
      handleNumericChange(cur.slice(0, -1));
      return;
    }
    if (key === "CLEAR") {
      handleNumericChange("");
      return;
    }
    if (key === "-") {
      handleNumericChange(cur.startsWith("-") ? cur.slice(1) : `-${cur}`);
      return;
    }
    if (key === "." && cur.includes(".")) return;
    handleNumericChange(cur + key);
  };

  const moveNext = (answersMap: Record<string, UserAnswer>) => {
    const nextIdx =
      currentQuestionIndex + 1 < paper.questions.length ? currentQuestionIndex + 1 : 0;
    const target = paper.questions[nextIdx];
    const nextAns = { ...answersMap };
    if (!nextAns[target.id] || nextAns[target.id].status === "not_visited") {
      nextAns[target.id] = {
        ...(nextAns[target.id] ?? { timeSpentSeconds: 0 }),
        status: "not_answered",
        visitedAt: Date.now(),
      };
    }
    setSession((prev) => ({
      ...prev,
      answers: nextAns,
      currentQuestionId: target.id,
      currentSectionId: target.sectionId,
    }));
  };

  const handleSaveAndNext = () => {
    if (!currentQuestion) return;
    const hasResp = isAnswerProvided(currentAnswer, currentQuestion.type);
    const updatedAnswers = {
      ...session.answers,
      [currentQuestion.id]: {
        ...currentAnswer,
        status: (hasResp ? "answered" : "not_answered") as QuestionStatus,
      },
    };
    moveNext(updatedAnswers);
  };

  const handleSaveAndMarkForReview = () => {
    if (!currentQuestion) return;
    const hasResp = isAnswerProvided(currentAnswer, currentQuestion.type);
    const updatedAnswers = {
      ...session.answers,
      [currentQuestion.id]: {
        ...currentAnswer,
        status: (hasResp ? "answered_marked" : "marked_review") as QuestionStatus,
      },
    };
    moveNext(updatedAnswers);
  };

  const handleMarkForReviewAndNext = () => {
    if (!currentQuestion) return;
    const hasResp = isAnswerProvided(currentAnswer, currentQuestion.type);
    const updatedAnswers = {
      ...session.answers,
      [currentQuestion.id]: {
        ...currentAnswer,
        status: (hasResp ? "answered_marked" : "marked_review") as QuestionStatus,
      },
    };
    moveNext(updatedAnswers);
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    setSession((prev) => {
      const existing = prev.answers[currentQuestion.id] ?? {
        status: "not_answered" as QuestionStatus,
        timeSpentSeconds: 0,
      };
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [currentQuestion.id]: {
            ...existing,
            selectedOptions: [],
            numericalValue: "",
            status: "not_answered",
          },
        },
      };
    });
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      navigateToQuestion(paper.questions[currentQuestionIndex - 1]);
    }
  };

  const handleNextSimple = () => {
    if (currentQuestionIndex < paper.questions.length - 1) {
      navigateToQuestion(paper.questions[currentQuestionIndex + 1]);
    }
  };

  const handleJumpSubject = (subj: SubjectName) => {
    const firstSec = paper.sections.find((s) => s.subject === subj);
    if (!firstSec) return;
    const firstQ = paper.questions.find((q) => q.sectionId === firstSec.id);
    if (firstQ) navigateToQuestion(firstQ);
  };

  const handleJumpSection = (secId: string) => {
    const firstQ = paper.questions.find((q) => q.sectionId === secId);
    if (firstQ) navigateToQuestion(firstQ);
  };

  const handleConfirmSubmit = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setShowSubmitModal(false);
    onSubmitExam(sessionRef.current);
  };

  const timerColorClass =
    session.remainingSeconds <= 300
      ? "text-red-700 font-bold"
      : session.remainingSeconds <= 900
      ? "text-amber-700 font-bold"
      : "text-[#111827] font-bold";

  const effectiveMarking = currentQuestion
    ? getEffectiveMarking(currentQuestion, paper)
    : { correct: 4, incorrect: 1, unattempted: 0 };

  const paletteContent = (
    <div className="flex flex-col h-full bg-[#eaf3fb] border-l border-[#b8cce0]">
      {/* Candidate Header */}
      <div className="flex items-center gap-3 p-3 bg-white border-b border-gray-300">
        <div className="w-12 h-14 border border-gray-400 bg-[#f1f5f9] flex items-center justify-center shrink-0">
          <User className="w-7 h-7 text-gray-500" />
        </div>
        <div className="min-w-0 text-[13px]">
          <div className="font-bold text-[#111827] truncate">{session.candidateName}</div>
          <div className="text-xs text-gray-600 font-mono-tabular truncate">
            Roll: {session.rollNumber}
          </div>
          <div className="text-xs text-gray-500 truncate">{paper.title}</div>
        </div>
      </div>

      {/* Live Status Legend Grid */}
      <div className="p-3 bg-white border-b border-gray-300 grid grid-cols-2 gap-x-2 gap-y-2.5 text-xs text-[#222]">
        <div className="flex items-center gap-2">
          <NtaStatusBadge status="answered" label={overallCounts.answered} size="sm" />
          <span className="leading-tight">Answered</span>
        </div>
        <div className="flex items-center gap-2">
          <NtaStatusBadge status="not_answered" label={overallCounts.not_answered} size="sm" />
          <span className="leading-tight">Not Answered</span>
        </div>
        <div className="flex items-center gap-2">
          <NtaStatusBadge status="not_visited" label={overallCounts.not_visited} size="sm" />
          <span className="leading-tight">Not Visited</span>
        </div>
        <div className="flex items-center gap-2">
          <NtaStatusBadge status="marked_review" label={overallCounts.marked_review} size="sm" />
          <span className="leading-tight">Review</span>
        </div>
        <div className="col-span-2 flex items-center gap-2">
          <NtaStatusBadge
            status="answered_marked"
            label={overallCounts.answered_marked}
            size="sm"
          />
          <span className="leading-tight">
            Answered &amp; Marked (evaluated)
          </span>
        </div>
      </div>

      {/* Section Header */}
      <div
        className="px-3 py-2 text-white text-[13px] font-bold flex items-center justify-between"
        style={{ backgroundColor: sectionActiveBg }}
      >
        <span className="truncate">{currentSection?.name ?? "Questions"}</span>
        <span className="font-mono-tabular shrink-0 ml-2">{sectionQuestions.length}</span>
      </div>

      {/* Choose a Question Palette */}
      <div className="flex-1 overflow-y-auto cbt-scroll p-3">
        <div className="text-xs font-semibold text-[#1e3a5f] mb-2.5">
          Choose a Question
        </div>
        <div className="grid grid-cols-5 gap-2">
          {sectionQuestions.map((q) => {
            const st = getQuestionStatus(q.id);
            const active = q.id === currentQuestion?.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => navigateToQuestion(q)}
                title={`Q${q.questionNumber} · ${st.replace("_", " ")}`}
                className="flex items-center justify-center cursor-pointer focus-visible:outline-none hover:scale-105 transition-transform"
              >
                <NtaStatusBadge status={st} label={q.questionNumber} active={active} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Submit Area (official TCS iON placement) */}
      <div className="p-3 bg-[#dbe8f4] border-t border-[#b8cce0] space-y-2">
        <button
          type="button"
          onClick={() => setShowSubmitModal(true)}
          className="w-full py-2.5 text-sm font-bold text-white rounded-sm bg-[#1f8a58] hover:bg-[#197249] transition-colors cursor-pointer"
        >
          SUBMIT
        </button>
      </div>
    </div>
  );

  return (
    <div className="cbt-root h-screen flex flex-col overflow-hidden bg-white select-none md:select-auto">
      {/* Row 1: Official NTA / TCS iON Top Header Bar */}
      <header
        className="w-full px-4 py-2 text-white flex items-center justify-between gap-4 shrink-0"
        style={{ backgroundColor: headerBg }}
      >
        <div className="min-w-0 flex items-center gap-3">
          <div className="text-sm md:text-base font-bold tracking-tight truncate">
            {isAdv ? "JEE (Advanced) CBT" : "NTA — JEE (Main) CBT"}
          </div>
          <span className="hidden sm:inline text-xs text-white/75 truncate max-w-xs">
            | {paper.title}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs">
          <button
            type="button"
            onClick={() => setShowQuestionPaperModal(true)}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border border-white/30 hover:bg-white/15 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Question Paper
          </button>
          <button
            type="button"
            onClick={() => setShowInstructionsModal(true)}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border border-white/30 hover:bg-white/15 cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Instructions
          </button>
          <button
            type="button"
            onClick={onExitToHome}
            className="px-2.5 py-1 rounded-sm border border-white/30 hover:bg-white/15 cursor-pointer whitespace-nowrap"
          >
            Save &amp; Exit
          </button>
          <button
            type="button"
            aria-label="Toggle question palette"
            onClick={() => setMobilePaletteOpen(true)}
            className="lg:hidden p-1.5 rounded-sm border border-white/30 hover:bg-white/15 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Row 2: Subject Navigation & Live Countdown Timer */}
      <div className="w-full px-3 sm:px-4 py-2 bg-[#f4f6f9] border-b border-gray-300 flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Subject Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
          {orderedSubjects.map((subj) => {
            const active = currentSection?.subject === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => handleJumpSubject(subj)}
                className={`px-3.5 py-1.5 text-[13px] font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  active
                    ? "text-white border-transparent"
                    : "bg-white text-[#1e3a5f] border-gray-300 hover:bg-[#e8f1fa]"
                }`}
                style={active ? { backgroundColor: sectionActiveBg } : undefined}
              >
                {subj}
              </button>
            );
          })}
        </div>

        {/* Countdown Timer */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <div className="text-[13px] flex items-center gap-2 bg-white border border-gray-300 px-3 py-1 rounded-sm">
            <span className="text-gray-600 font-medium hidden sm:inline">Time Left:</span>
            <span className={`font-mono-tabular text-[15px] ${timerColorClass}`}>
              {formatHms(session.remainingSeconds)}
            </span>
          </div>
        </div>
      </div>

      {/* Row 3: Section Sub-Tabs (critical for variable JEE Advanced sections & Main Sec A/B) */}
      <div className="w-full px-3 sm:px-4 py-1.5 bg-[#e6edf5] border-b border-gray-300 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-[#334155] mr-1 whitespace-nowrap">
            Sections:
          </span>
          {activeSubjectSections.map((sec) => {
            const active = sec.id === currentSection?.id;
            const counts = sectionCountsMap.get(sec.id);
            return (
              <div
                key={sec.id}
                className="relative"
                onMouseEnter={() => setHoveredSectionId(sec.id)}
                onMouseLeave={() => setHoveredSectionId(null)}
              >
                <button
                  type="button"
                  onClick={() => handleJumpSection(sec.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-sm border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#245992] text-white border-[#1b4674]"
                      : "bg-white text-[#1f2933] border-gray-300 hover:bg-[#f0f6fc]"
                  }`}
                >
                  {sec.shortName}
                  <span className="ml-1.5 text-[11px] opacity-90 font-mono-tabular">
                    ({counts?.answered ?? 0}/{counts?.total ?? 0})
                  </span>
                </button>

                {/* Hover Summary Popover (authentic TCS iON feature) */}
                {hoveredSectionId === sec.id && counts && (
                  <div className="hidden md:block absolute left-0 top-full mt-1 z-30 w-56 bg-white border border-gray-400 shadow-lg p-3 text-xs text-[#1f2933]">
                    <div className="font-bold border-b border-gray-200 pb-1 mb-1.5 truncate">
                      {sec.name}
                    </div>
                    <div className="space-y-0.5 font-mono-tabular">
                      <div className="flex justify-between">
                        <span>Answered</span>
                        <span className="font-bold text-[#367d1e]">{counts.answered}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Not Answered</span>
                        <span className="font-bold text-[#b63710]">{counts.not_answered}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Marked for Review</span>
                        <span className="font-bold text-[#5b3a82]">{counts.marked_review}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Not Visited</span>
                        <span>{counts.not_visited}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Font Zoom & Raw PDF toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              setSession((prev) => ({
                ...prev,
                fontScale: Math.max(0.85, Number((prev.fontScale - 0.1).toFixed(2))),
              }))
            }
            className="px-2 py-0.5 text-xs font-bold bg-white border border-gray-300 rounded-sm hover:bg-gray-100 cursor-pointer"
            title="Decrease font size"
          >
            A−
          </button>
          <button
            type="button"
            onClick={() =>
              setSession((prev) => ({
                ...prev,
                fontScale: Math.min(1.4, Number((prev.fontScale + 0.1).toFixed(2))),
              }))
            }
            className="px-2 py-0.5 text-xs font-bold bg-white border border-gray-300 rounded-sm hover:bg-gray-100 cursor-pointer"
            title="Increase font size"
          >
            A+
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Left Question Canvas */}
        <div className="flex-1 flex flex-col min-w-0 bg-white">
          {/* Question Meta Strip */}
          {currentQuestion && (
            <div className="px-4 sm:px-6 py-2.5 border-b border-gray-300 bg-[#fbfcfd] flex flex-wrap items-center justify-between gap-2 text-[13px] shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm sm:text-[15px] text-[#111827] font-mono-tabular">
                  Question {currentQuestion.questionNumber}
                </span>
                <span className="text-gray-400">·</span>
                <span className="font-medium text-[#1e3a5f]">
                  {formatQuestionTypeLabel(currentQuestion.type)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs sm:text-[13px] font-mono-tabular text-gray-700">
                  <strong className="text-[#2f7a1a]">+{effectiveMarking.correct}</strong>
                  {" / "}
                  <strong className="text-[#b91c1c]">
                    {effectiveMarking.incorrect > 0 ? `−${effectiveMarking.incorrect}` : "0"}
                  </strong>
                  {effectiveMarking.partialMarking ? " · Partial" : ""}
                </span>
                {currentQuestion.questionCropUrl && (
                  <button
                    type="button"
                    onClick={() => setShowRawCrop((v) => !v)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-sm border flex items-center gap-1 cursor-pointer ${
                      showRawCrop
                        ? "bg-blue-700 text-white border-blue-800"
                        : "bg-white text-blue-800 border-blue-300 hover:bg-blue-50"
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    {showRawCrop ? "Formatted" : "Original Crop"}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Question Body */}
          {currentQuestion ? (
            <div
              className="flex-1 overflow-y-auto cbt-scroll px-5 md:px-7 py-5"
              style={{ fontSize: `${session.fontScale}rem` }}
            >
              {showRawCrop && currentQuestion.questionCropUrl ? (
                <div className="space-y-3 mb-6">
                  <div className="text-xs text-gray-600">
                    Showing original cropped snapshot from PDF page {currentQuestion.sourcePage ?? "—"}. Switch back anytime to view formatted text.
                  </div>
                  <img
                    src={currentQuestion.questionCropUrl}
                    alt={`Original PDF crop for Question ${currentQuestion.questionNumber}`}
                    className="max-w-full border border-gray-300 rounded-sm bg-white"
                  />
                </div>
              ) : null}

              {/* Paragraph Split Layout (authentic JEE Advanced layout) */}
              <div
                className={
                  currentQuestion.passage
                    ? "grid grid-cols-1 xl:grid-cols-2 gap-6 items-start"
                    : "max-w-4xl"
                }
              >
                {currentQuestion.passage && (
                  <div className="border border-gray-300 bg-[#f9fafb] p-4 rounded-sm space-y-2">
                    <div className="text-xs font-bold text-[#1e3a5f] border-b border-gray-200 pb-1.5">
                      {currentQuestion.passageTitle || "Comprehension Passage"}
                    </div>
                    <div className="leading-relaxed text-[#1f2933]">
                      <MathText text={currentQuestion.passage} />
                    </div>
                  </div>
                )}

                <div className="space-y-5">
                  {!showRawCrop && (
                    <>
                      <div className="leading-relaxed text-[#111827] font-normal">
                        <MathText text={currentQuestion.text} />
                      </div>

                      {/* Cropped / Embedded Diagram */}
                      {currentQuestion.diagramUrl && (
                        <div className="my-3">
                          <img
                            src={currentQuestion.diagramUrl}
                            alt={`Figure for Question ${currentQuestion.questionNumber}`}
                            className="max-w-full max-h-[340px] object-contain border border-gray-200 bg-white p-1.5"
                          />
                        </div>
                      )}

                      {/* Matrix Match Lists */}
                      {currentQuestion.matrixColumns && (
                        <div className="overflow-x-auto border border-gray-300 my-3">
                          <table className="w-full text-sm border-collapse">
                            <thead>
                              <tr className="bg-[#f1f5f9] border-b border-gray-300">
                                <th className="px-3 py-2 text-left font-bold border-r border-gray-300">
                                  {currentQuestion.matrixColumns.list1Label || "List-I"}
                                </th>
                                <th className="px-3 py-2 text-left font-bold">
                                  {currentQuestion.matrixColumns.list2Label || "List-II"}
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {Array.from({
                                length: Math.max(
                                  currentQuestion.matrixColumns.list1.length,
                                  currentQuestion.matrixColumns.list2.length
                                ),
                              }).map((_, i) => (
                                <tr key={i} className="border-t border-gray-200">
                                  <td className="px-3 py-2 border-r border-gray-300 align-top">
                                    <MathText text={currentQuestion.matrixColumns!.list1[i] || ""} />
                                  </td>
                                  <td className="px-3 py-2 align-top">
                                    <MathText text={currentQuestion.matrixColumns!.list2[i] || ""} />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}

                  {/* Options OR Official NTA Virtual Numerical Keypad */}
                  {currentQuestion.type === "numerical" ? (
                    <div className="pt-2 space-y-3 max-w-xs">
                      <label className="block text-[13px] font-semibold text-[#334155]">
                        Numerical Answer
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={currentAnswer.numericalValue ?? ""}
                        onChange={(e) => handleNumericChange(e.target.value)}
                        placeholder="0"
                        className="w-full px-3.5 py-2.5 text-xl font-mono-tabular font-semibold border-2 border-[#64748b] rounded-sm bg-white text-[#111827] focus:outline-none focus:border-[#194985]"
                      />

                      {/* Official On-Screen Numeric Keypad */}
                      <div className="border border-gray-300 bg-[#e8edf2] p-2.5 rounded-sm space-y-2">
                        <div className="grid grid-cols-3 gap-1.5">
                          {KEYPAD_KEYS.map((k) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => handleKeypadPress(k)}
                              className="py-2.5 text-base font-semibold bg-white border border-gray-400 rounded-sm shadow-xs hover:bg-[#f0f6fc] active:bg-[#dbeafe] text-[#111827] cursor-pointer font-mono-tabular"
                            >
                              {k}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleKeypadPress("BACKSPACE")}
                            className="py-2 text-[13px] font-semibold bg-white border border-gray-400 rounded-sm hover:bg-gray-100 text-[#111827] cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <Delete className="w-4 h-4" />
                            Backspace
                          </button>
                          <button
                            type="button"
                            onClick={() => handleKeypadPress("CLEAR")}
                            className="py-2 text-[13px] font-semibold bg-white border border-gray-400 rounded-sm hover:bg-gray-100 text-[#111827] cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-2">
                      {(currentQuestion.options ?? []).map((opt) => {
                        const checked = (currentAnswer.selectedOptions ?? []).includes(opt.label);
                        const isMulti = currentQuestion.type === "multiple_correct";
                        return (
                          <label
                            key={opt.label}
                            className={`flex items-start gap-3 p-3 border rounded-sm cursor-pointer transition-colors ${
                              checked
                                ? "border-[#1d4ed8] bg-[#eff6ff]"
                                : "border-gray-300 bg-white hover:bg-[#f8fafc]"
                            }`}
                          >
                            <input
                              type={isMulti ? "checkbox" : "radio"}
                              name={`q-${currentQuestion.id}`}
                              checked={checked}
                              onChange={() => handleSelectOption(opt.label)}
                              className="mt-1 w-4 h-4 accent-[#194985] cursor-pointer shrink-0"
                            />
                            <span className="font-bold text-[#1e3a5f] shrink-0">
                              ({opt.label})
                            </span>
                            <span className="flex-1 text-[#111827] leading-relaxed">
                              <MathText text={opt.text} />
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-gray-500">
              No questions found in this paper.
            </div>
          )}

          {/* Bottom Official Action Bar — clean on Phone, Tablet, and PC */}
          <div className="px-3 sm:px-4 py-2.5 bg-[#f1f5f9] border-t border-gray-300 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 shrink-0">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveAndNext}
                className="px-3.5 py-2 text-xs sm:text-[13px] font-bold text-white bg-[#289643] hover:bg-[#207c36] rounded-sm cursor-pointer whitespace-nowrap"
              >
                SAVE &amp; NEXT
              </button>
              <button
                type="button"
                onClick={handleClearResponse}
                className="px-3 py-2 text-xs sm:text-[13px] font-bold text-[#1f2933] bg-white border border-gray-400 hover:bg-gray-100 rounded-sm cursor-pointer whitespace-nowrap"
              >
                CLEAR
              </button>
              {!isAdv && (
                <button
                  type="button"
                  onClick={handleSaveAndMarkForReview}
                  className="px-3 py-2 text-xs sm:text-[13px] font-bold text-white bg-[#e68a00] hover:bg-[#cc7a00] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  SAVE &amp; REVIEW
                </button>
              )}
              <button
                type="button"
                onClick={handleMarkForReviewAndNext}
                className={`px-3 py-2 text-xs sm:text-[13px] font-bold text-white bg-[#2f6fb3] hover:bg-[#245992] rounded-sm cursor-pointer whitespace-nowrap ${
                  isAdv ? "col-span-2 sm:col-span-1" : ""
                }`}
              >
                MARK &amp; NEXT
              </button>
            </div>

            <div className="flex items-center gap-1.5 justify-end sm:ml-auto">
              <button
                type="button"
                disabled={currentQuestionIndex <= 0}
                onClick={handlePrev}
                className="flex-1 sm:flex-none px-3 py-2 text-xs sm:text-[13px] font-bold bg-white border border-gray-400 rounded-sm hover:bg-gray-100 disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                BACK
              </button>
              <button
                type="button"
                disabled={currentQuestionIndex >= paper.questions.length - 1}
                onClick={handleNextSimple}
                className="flex-1 sm:flex-none px-3 py-2 text-xs sm:text-[13px] font-bold bg-white border border-gray-400 rounded-sm hover:bg-gray-100 disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap"
              >
                NEXT
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowSubmitModal(true)}
                className="lg:hidden flex-1 sm:flex-none px-3.5 py-2 text-xs sm:text-[13px] font-bold text-white bg-[#1f8a58] hover:bg-[#197249] rounded-sm cursor-pointer whitespace-nowrap"
              >
                SUBMIT
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Collapse Tab */}
        <button
          type="button"
          onClick={() => setPaletteOpen((v) => !v)}
          title={paletteOpen ? "Collapse Palette" : "Expand Palette"}
          className="hidden lg:flex items-center justify-center w-4 bg-[#1f2933] hover:bg-[#374151] text-white cursor-pointer shrink-0 transition-colors"
        >
          {paletteOpen ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Right Desktop Palette */}
        {paletteOpen && (
          <aside className="hidden lg:block w-72 xl:w-80 shrink-0 h-full">
            {paletteContent}
          </aside>
        )}

        {/* Mobile Drawer Palette */}
        {mobilePaletteOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex justify-end bg-black/40"
            onClick={() => setMobilePaletteOpen(false)}
          >
            <div
              className="w-80 max-w-[88vw] h-full shadow-2xl flex flex-col bg-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-3 py-2 bg-[#194985] text-white text-xs font-bold">
                <span>Question Palette</span>
                <button
                  type="button"
                  onClick={() => setMobilePaletteOpen(false)}
                  className="p-1 cursor-pointer"
                  aria-label="Close palette"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">{paletteContent}</div>
            </div>
          </div>
        )}
      </div>

      {/* Question Paper Modal */}
      {showQuestionPaperModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowQuestionPaperModal(false)}
        >
          <div
            className="bg-white w-full max-w-4xl max-h-[85vh] flex flex-col rounded-sm border border-gray-400 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 text-white flex items-center justify-between"
              style={{ backgroundColor: headerBg }}
            >
              <span className="font-bold text-sm">Question Paper — {paper.title}</span>
              <button
                type="button"
                onClick={() => setShowQuestionPaperModal(false)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto cbt-scroll p-5 space-y-5">
              {paper.sections.map((sec) => {
                const qs = paper.questions.filter((q) => q.sectionId === sec.id);
                return (
                  <div key={sec.id} className="space-y-3">
                    <div className="border-b-2 border-[#194985] pb-1 font-bold text-sm text-[#194985]">
                      {sec.name} ({formatMarkingShort(sec.marking)})
                    </div>
                    {qs.map((q) => (
                      <div key={q.id} className="pb-3 border-b border-gray-200 text-sm space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="font-bold text-[#111827]">
                            Q{q.questionNumber}.{" "}
                            <span className="font-normal">
                              <MathText text={q.text} />
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigateToQuestion(q);
                              setShowQuestionPaperModal(false);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-blue-700 border border-blue-300 rounded-sm hover:bg-blue-50 cursor-pointer shrink-0"
                          >
                            Jump
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Instructions Modal */}
      {showInstructionsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowInstructionsModal(false)}
        >
          <div
            className="bg-white w-full max-w-2xl max-h-[80vh] flex flex-col rounded-sm border border-gray-400 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 text-white flex items-center justify-between"
              style={{ backgroundColor: headerBg }}
            >
              <span className="font-bold text-sm">Exam Instructions &amp; Marking</span>
              <button
                type="button"
                onClick={() => setShowInstructionsModal(false)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 text-xs space-y-3 text-[#1f2933]">
              <p>
                Use <strong>Save &amp; Next</strong> to record your response and proceed. Responses saved and marked for review are counted during evaluation.
              </p>
              <table className="w-full border border-gray-300 border-collapse">
                <thead>
                  <tr className="bg-gray-100 border-b border-gray-300">
                    <th className="p-2 text-left">Section</th>
                    <th className="p-2 text-left">Type</th>
                    <th className="p-2 text-left">Marking</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {paper.sections.map((s) => (
                    <tr key={s.id}>
                      <td className="p-2 font-medium">{s.name}</td>
                      <td className="p-2">{formatQuestionTypeLabel(s.type)}</td>
                      <td className="p-2 font-mono-tabular">{formatMarkingShort(s.marking)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Summary Modal */}
      {showSubmitModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setShowSubmitModal(false)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-sm border border-gray-400 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-3 text-white font-bold text-sm"
              style={{ backgroundColor: headerBg }}
            >
              Exam Summary — Confirm Submission
            </div>
            <div className="p-5 space-y-4">
              <div className="overflow-x-auto border border-gray-300">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#eaf0f6] border-b border-gray-300 text-left">
                      <th className="p-2 font-semibold">Section</th>
                      <th className="p-2 font-semibold text-right">Total</th>
                      <th className="p-2 font-semibold text-right">Answered</th>
                      <th className="p-2 font-semibold text-right">Not Answered</th>
                      <th className="p-2 font-semibold text-right">Marked</th>
                      <th className="p-2 font-semibold text-right">Not Visited</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 font-mono-tabular">
                    {paper.sections.map((sec) => {
                      const c = sectionCountsMap.get(sec.id)!;
                      return (
                        <tr key={sec.id}>
                          <td className="p-2 font-sans font-medium">{sec.name}</td>
                          <td className="p-2 text-right">{c.total}</td>
                          <td className="p-2 text-right text-[#367d1e] font-bold">
                            {c.answered + c.answered_marked}
                          </td>
                          <td className="p-2 text-right text-[#b63710] font-bold">
                            {c.not_answered}
                          </td>
                          <td className="p-2 text-right text-[#5b3a82] font-bold">
                            {c.marked_review + c.answered_marked}
                          </td>
                          <td className="p-2 text-right">{c.not_visited}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="text-sm font-medium text-[#111827] text-center">
                Are you sure you want to submit for final marking? No changes can be made after submission.
              </div>

              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  className="px-6 py-2 text-sm font-bold text-white bg-[#1f8a58] hover:bg-[#197249] rounded-sm cursor-pointer"
                >
                  Yes, Submit
                </button>
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="px-6 py-2 text-sm font-bold text-[#1f2933] bg-white border border-gray-400 hover:bg-gray-100 rounded-sm cursor-pointer"
                >
                  No, Return to Test
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
