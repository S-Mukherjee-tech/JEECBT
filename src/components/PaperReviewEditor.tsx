import React, { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Plus,
  Trash2,
  AlertCircle,
} from "lucide-react";
import type {
  ExamPaper,
  ExamQuestion,
  ExamSection,
  QuestionType,
  SubjectName,
} from "../types/exam";
import { formatMarkingShort, formatQuestionTypeLabel, getDefaultMarking } from "../lib/scoring";
import { renderAndCompressPdfPages, verifyIsPdfFile } from "../lib/pdfProcessor";
import { MathText } from "./MathText";

interface PaperReviewEditorProps {
  paper: ExamPaper;
  onUpdatePaper: (updated: ExamPaper) => void;
  onBackHome: () => void;
  onProceedToInstructions: (paper: ExamPaper) => void;
  onApplyAnswerKeysFromApi: (
    text: string,
    pages?: Array<{ pageNumber: number; mimeType: string; data: string }>
  ) => Promise<number>;
}

export const PaperReviewEditor: React.FC<PaperReviewEditorProps> = ({
  paper,
  onUpdatePaper,
  onBackHome,
  onProceedToInstructions,
  onApplyAnswerKeysFromApi,
}) => {
  const keyFileRef = useRef<HTMLInputElement>(null);
  const [subjectFilter, setSubjectFilter] = useState<"ALL" | SubjectName>("ALL");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cropPreviewId, setCropPreviewId] = useState<string | null>(null);

  const [showKeyBox, setShowKeyBox] = useState(false);
  const [keyText, setKeyText] = useState("");
  const [keyLoading, setKeyLoading] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);

  const subjects = useMemo<SubjectName[]>(() => {
    const set = new Set<SubjectName>();
    for (const q of paper.questions) set.add(q.subject);
    return (["Mathematics", "Physics", "Chemistry"] as SubjectName[]).filter((s) =>
      set.has(s)
    );
  }, [paper.questions]);

  const filteredQuestions = useMemo(
    () =>
      subjectFilter === "ALL"
        ? paper.questions
        : paper.questions.filter((q) => q.subject === subjectFilter),
    [paper.questions, subjectFilter]
  );

  const missingKeyCount = useMemo(
    () =>
      paper.questions.filter((q) =>
        q.type === "numerical"
          ? !q.numericalAnswer?.trim()
          : !q.correctOptions?.length
      ).length,
    [paper.questions]
  );

  const updateSectionMarking = (
    secId: string,
    patch: Partial<ExamSection["marking"]>
  ) => {
    const nextSections = paper.sections.map((s) =>
      s.id === secId ? { ...s, marking: { ...s.marking, ...patch } } : s
    );
    onUpdatePaper({ ...paper, sections: nextSections });
  };

  const updateQuestion = (qId: string, patch: Partial<ExamQuestion>) => {
    const nextQs = paper.questions.map((q) =>
      q.id === qId ? { ...q, ...patch } : q
    );
    onUpdatePaper({ ...paper, questions: nextQs });
  };

  const deleteQuestion = (qId: string) => {
    const nextQs = paper.questions.filter((q) => q.id !== qId);
    onUpdatePaper({ ...paper, questions: nextQs });
  };

  const addBlankQuestion = () => {
    const targetSubj: SubjectName = subjectFilter === "ALL" ? "Physics" : subjectFilter;
    let sec = paper.sections.find((s) => s.subject === targetSubj);
    let nextSections = paper.sections;
    if (!sec) {
      sec = {
        id: `sec-${targetSubj.toLowerCase()}-${Date.now()}`,
        subject: targetSubj,
        name: `${targetSubj} Section A`,
        shortName: "Section A",
        type: "single_correct",
        marking: getDefaultMarking(paper.pattern, "single_correct"),
      };
      nextSections = [...paper.sections, sec];
    }
    const maxNum = paper.questions
      .filter((q) => q.subject === targetSubj)
      .reduce((m, q) => Math.max(m, q.questionNumber), 0);

    const newQ: ExamQuestion = {
      id: `q-manual-${Date.now()}`,
      questionNumber: maxNum + 1,
      subject: targetSubj,
      sectionId: sec.id,
      type: sec.type,
      text: "New question text (supports LaTeX like $x^2 + y^2 = r^2$)",
      options:
        sec.type === "numerical"
          ? undefined
          : [
              { label: "A", text: "Option A" },
              { label: "B", text: "Option B" },
              { label: "C", text: "Option C" },
              { label: "D", text: "Option D" },
            ],
    };
    onUpdatePaper({
      ...paper,
      sections: nextSections,
      questions: [...paper.questions, newQ],
    });
    setEditingId(newQ.id);
  };

  const handleParseTextKey = async () => {
    if (!keyText.trim()) return;
    setKeyLoading(true);
    setKeyError(null);
    setKeyFeedback(null);
    try {
      const matched = await onApplyAnswerKeysFromApi(keyText.trim());
      setKeyFeedback(`Matched ${matched} answer key${matched === 1 ? "" : "s"} to questions.`);
      setKeyText("");
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : "Failed to parse answer key.");
    } finally {
      setKeyLoading(false);
    }
  };

  const handleParseKeyPdf = async (file: File | null) => {
    if (!file) return;
    setKeyError(null);
    setKeyFeedback(null);

    const check = await verifyIsPdfFile(file);
    if (!check.ok) {
      setKeyError(check.reason);
      if (keyFileRef.current) keyFileRef.current.value = "";
      return;
    }

    setKeyLoading(true);
    try {
      const rendered = await renderAndCompressPdfPages(file, [1, 2, 3, 4].filter((p) => p <= 10));
      const payloadPages = rendered.pages.slice(0, 4).map((p) => ({
        pageNumber: p.pageNumber,
        mimeType: p.mimeType,
        data: p.base64,
      }));
      const matched = await onApplyAnswerKeysFromApi("", payloadPages);
      setKeyFeedback(`Matched ${matched} answer key${matched === 1 ? "" : "s"} from PDF.`);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : "Failed to read answer key PDF.");
    } finally {
      setKeyLoading(false);
      if (keyFileRef.current) keyFileRef.current.value = "";
    }
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Floating Liquid Glass Action Bar */}
      <div className="sticky top-2.5 sm:top-3.5 z-30 w-full px-3 sm:px-6 lg:px-10">
        <header className="max-w-5xl mx-auto rounded-2xl liquid-glass-nav px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="px-2.5 py-1.5 rounded-xl text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-900/[0.07] dark:hover:bg-white/10 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2.2} />
              <span className="hidden sm:inline">Home</span>
            </button>
            <div className="min-w-0">
              <div className="text-sm sm:text-[15.5px] font-extrabold tracking-[-0.02em] text-slate-950 dark:text-white truncate">
                Review Paper
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular truncate">
                {paper.pattern === "mains" ? "JEE Main" : "Advanced"} · {paper.questions.length} Qs
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={paper.questions.length === 0}
            onClick={() => onProceedToInstructions(paper)}
            className="btn-glossy px-4 sm:px-5 py-2 rounded-xl text-[13px] font-bold text-white flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <span>Start CBT Exam</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.4} />
          </button>
        </header>
      </div>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-6">
        {/* Paper Settings & Section Marking Editor */}
        <section className="liquid-glass rounded-2xl p-6 text-slate-900 dark:text-slate-100 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Paper Title
              </label>
              <input
                type="text"
                value={paper.title}
                onChange={(e) => onUpdatePaper({ ...paper, title: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white/75 dark:bg-slate-900/55 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={10}
                max={360}
                value={paper.durationMinutes}
                onChange={(e) =>
                  onUpdatePaper({
                    ...paper,
                    durationMinutes: Math.max(10, Math.min(360, Number(e.target.value) || 180)),
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white/75 dark:bg-slate-900/55 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Section-wise Marking Configuration */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Detected Sections &amp; Marking Rules
              </h2>
              <button
                type="button"
                onClick={() => setShowKeyBox((v) => !v)}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {missingKeyCount > 0
                  ? `Add Answer Key (${missingKeyCount} missing)`
                  : "Update Answer Key"}
              </button>
            </div>

            {showKeyBox && (
              <div className="mb-4 p-4 rounded-xl border border-slate-900/12 dark:border-white/15 bg-white/55 dark:bg-slate-900/45 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    Import Answer Key (paste text or upload key PDF)
                  </span>
                  <button
                    type="button"
                    disabled={keyLoading}
                    onClick={() => keyFileRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-900/15 dark:border-white/15 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                  >
                    Upload Key PDF
                  </button>
                  <input
                    ref={keyFileRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => void handleParseKeyPdf(e.target.files?.[0] ?? null)}
                  />
                </div>
                <textarea
                  rows={3}
                  value={keyText}
                  onChange={(e) => setKeyText(e.target.value)}
                  placeholder="Paste answer key here, e.g. Physics: 1-A, 2-B,C, 3-42  Chemistry: 1-D..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    {keyFeedback && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        {keyFeedback}
                      </span>
                    )}
                    {keyError && (
                      <span className="text-red-700 dark:text-red-300 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {keyError}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={keyLoading || !keyText.trim()}
                    onClick={() => void handleParseTextKey()}
                    className="px-4 py-1.5 text-xs font-semibold rounded-lg text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    style={{ backgroundColor: "var(--accent-primary)" }}
                  >
                    {keyLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Match Keys
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-900/12 dark:border-white/12 text-slate-600 dark:text-slate-400">
                    <th className="py-2 pr-3">Section</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3 text-right">Questions</th>
                    <th className="py-2 px-3">+Correct</th>
                    <th className="py-2 px-3">−Incorrect</th>
                    <th className="py-2 pl-3">Partial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/8 dark:divide-white/8">
                  {paper.sections.map((sec) => {
                    const count = paper.questions.filter((q) => q.sectionId === sec.id).length;
                    return (
                      <tr key={sec.id}>
                        <td className="py-2.5 pr-3 font-medium">{sec.name}</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                          {formatQuestionTypeLabel(sec.type)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular">{count}</td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={sec.marking.correct}
                            onChange={(e) =>
                              updateSectionMarking(sec.id, {
                                correct: Number(e.target.value) || 4,
                              })
                            }
                            className="w-14 px-2 py-1 rounded border border-slate-900/15 dark:border-white/15 bg-white/75 dark:bg-slate-900/55 font-mono-tabular"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={6}
                            value={sec.marking.incorrect}
                            onChange={(e) =>
                              updateSectionMarking(sec.id, {
                                incorrect: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-14 px-2 py-1 rounded border border-slate-900/15 dark:border-white/15 bg-white/75 dark:bg-slate-900/55 font-mono-tabular"
                          />
                        </td>
                        <td className="py-2.5 pl-3">
                          {sec.type === "multiple_correct" ? (
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(sec.marking.partialMarking)}
                                onChange={(e) =>
                                  updateSectionMarking(sec.id, {
                                    partialMarking: e.target.checked,
                                  })
                                }
                                className="accent-blue-600"
                              />
                              <span>On</span>
                            </label>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Subject Filter Tabs & Add Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl liquid-glass-subtle">
            <button
              type="button"
              onClick={() => setSubjectFilter("ALL")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                subjectFilter === "ALL"
                  ? "bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              All ({paper.questions.length})
            </button>
            {subjects.map((s) => {
              const cnt = paper.questions.filter((q) => q.subject === s).length;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSubjectFilter(s)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    subjectFilter === s
                      ? "bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {s} ({cnt})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={addBlankQuestion}
            className="liquid-glass-subtle px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-900 dark:text-white hover:bg-white/75 dark:hover:bg-slate-800/75 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Question
          </button>
        </div>

        {/* Question List */}
        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const sec = paper.sections.find((s) => s.id === q.sectionId);
            const isEditing = editingId === q.id;
            const showCrop = cropPreviewId === q.id;

            return (
              <div
                key={q.id}
                className="liquid-glass rounded-2xl p-5 text-slate-900 dark:text-slate-100 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-900/10 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-sm font-mono-tabular">
                      Q{q.questionNumber}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium">{q.subject}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {formatQuestionTypeLabel(q.type)}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                      {sec ? formatMarkingShort(sec.marking) : "+4 / −1"}
                    </span>
                    {q.sourcePage && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400 font-mono-tabular">
                          p.{q.sourcePage}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {q.questionCropUrl && (
                      <button
                        type="button"
                        onClick={() => setCropPreviewId(showCrop ? null : q.id)}
                        className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-900/12 dark:border-white/15 hover:bg-slate-900/10 dark:hover:bg-white/10 flex items-center gap-1 cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        {showCrop ? "Hide Crop" : "PDF Crop"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingId(isEditing ? null : q.id)}
                      className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-900/12 dark:border-white/15 hover:bg-slate-900/10 dark:hover:bg-white/10 flex items-center gap-1 cursor-pointer"
                    >
                      {isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                      {isEditing ? "Done" : "Edit"}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete question ${q.questionNumber}`}
                      onClick={() => deleteQuestion(q.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {showCrop && q.questionCropUrl && (
                  <img
                    src={q.questionCropUrl}
                    alt={`Original PDF crop Q${q.questionNumber}`}
                    className="max-w-full rounded-lg border border-slate-300 bg-white p-1"
                  />
                )}

                {isEditing ? (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <label className="space-y-1">
                        <span className="font-medium text-slate-600 dark:text-slate-400">Number</span>
                        <input
                          type="number"
                          value={q.questionNumber}
                          onChange={(e) =>
                            updateQuestion(q.id, {
                              questionNumber: Number(e.target.value) || q.questionNumber,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 font-mono-tabular"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-medium text-slate-600 dark:text-slate-400">Type</span>
                        <select
                          value={q.type}
                          onChange={(e) =>
                            updateQuestion(q.id, { type: e.target.value as QuestionType })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white/80 dark:bg-slate-900/60"
                        >
                          <option value="single_correct">Single Correct</option>
                          <option value="multiple_correct">One or More</option>
                          <option value="numerical">Numerical</option>
                          <option value="matrix_match">Matrix Match</option>
                          <option value="paragraph">Paragraph</option>
                        </select>
                      </label>
                      <label className="space-y-1 col-span-2">
                        <span className="font-medium text-slate-600 dark:text-slate-400">
                          {q.type === "numerical"
                            ? "Answer Key (Number)"
                            : "Answer Key (e.g. A or A,C)"}
                        </span>
                        <input
                          type="text"
                          value={
                            q.type === "numerical"
                              ? q.numericalAnswer ?? ""
                              : (q.correctOptions ?? []).join(",")
                          }
                          onChange={(e) => {
                            if (q.type === "numerical") {
                              updateQuestion(q.id, { numericalAnswer: e.target.value });
                            } else {
                              const parsed = e.target.value
                                .toUpperCase()
                                .split(/[,\s]+/)
                                .map((s) => s.replace(/[^A-D]/g, ""))
                                .filter(Boolean);
                              updateQuestion(q.id, { correctOptions: parsed });
                            }
                          }}
                          placeholder={q.type === "numerical" ? "e.g. 42" : "e.g. B"}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 font-mono-tabular"
                        />
                      </label>
                    </div>

                    <textarea
                      rows={3}
                      value={q.text}
                      onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 font-mono-tabular text-xs"
                    />

                    {q.type !== "numerical" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(q.options ?? []).map((opt, idx) => (
                          <div key={opt.label} className="flex items-center gap-2">
                            <span className="font-bold w-5 shrink-0">{opt.label}.</span>
                            <input
                              type="text"
                              value={opt.text}
                              onChange={(e) => {
                                const nextOpts = [...(q.options ?? [])];
                                nextOpts[idx] = { ...opt, text: e.target.value };
                                updateQuestion(q.id, { options: nextOpts });
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 text-sm">
                    {q.passage && (
                      <div className="p-3 rounded-xl bg-slate-900/5 dark:bg-white/5 text-xs leading-relaxed">
                        <div className="font-semibold mb-1">{q.passageTitle || "Passage"}</div>
                        <MathText text={q.passage} />
                      </div>
                    )}
                    <div className="leading-relaxed">
                      <MathText text={q.text} />
                    </div>
                    {q.diagramUrl && (
                      <img
                        src={q.diagramUrl}
                        alt={`Diagram for Q${q.questionNumber}`}
                        className="max-h-52 object-contain rounded-lg border border-slate-200 bg-white p-1.5"
                      />
                    )}
                    {q.type !== "numerical" && q.options && q.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt) => {
                          const isKey = q.correctOptions?.includes(opt.label);
                          return (
                            <div
                              key={opt.label}
                              className={`px-3 py-2 rounded-lg border ${
                                isKey
                                  ? "border-emerald-500/60 bg-emerald-500/10 font-medium"
                                  : "border-slate-900/10 dark:border-white/10 bg-white/40 dark:bg-slate-900/30"
                              }`}
                            >
                              <span className="font-bold mr-1.5">({opt.label})</span>
                              <MathText text={opt.text} />
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <div className="text-xs font-mono-tabular text-slate-600 dark:text-slate-400">
                      Key:{" "}
                      {q.type === "numerical"
                        ? q.numericalAnswer || "Not set"
                        : q.correctOptions?.length
                        ? q.correctOptions.join(", ")
                        : "Not set"}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
};
