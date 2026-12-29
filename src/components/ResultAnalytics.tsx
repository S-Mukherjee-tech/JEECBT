import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Download,
  RotateCcw,
  CheckCircle2,
  XCircle,
  MinusCircle,
  HelpCircle,
} from "lucide-react";
import type { AttemptRecord, ExamPaper } from "../types/exam";
import { formatQuestionTypeLabel } from "../lib/scoring";
import { MathText } from "./MathText";

interface ResultAnalyticsProps {
  attempt: AttemptRecord;
  paper: ExamPaper | null;
  onBackHome: () => void;
  onRetake: (paper: ExamPaper) => void;
  onUpdateAnswerKey?: (
    paperId: string,
    questionId: string,
    value: { correctOptions?: string[]; numericalAnswer?: string }
  ) => void;
}

type FilterMode = "all" | "correct" | "partial" | "incorrect" | "unattempted" | "pending_key";

export const ResultAnalytics: React.FC<ResultAnalyticsProps> = ({
  attempt,
  paper,
  onBackHome,
  onRetake,
  onUpdateAnswerKey,
}) => {
  const [filter, setFilter] = useState<FilterMode>("all");

  const filteredResults = useMemo(
    () =>
      filter === "all"
        ? attempt.questionResults
        : attempt.questionResults.filter((r) => r.outcome === filter),
    [attempt.questionResults, filter]
  );

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(attempt, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${attempt.paperTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scorePct =
    attempt.maxScore > 0 ? Math.max(0, Math.round((attempt.totalScore / attempt.maxScore) * 100)) : 0;

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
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
                {attempt.paperTitle}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular truncate">
                {attempt.pattern === "mains" ? "JEE Main" : "Advanced"} · {Math.max(1, Math.round(attempt.timeTakenSeconds / 60))}m
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportJson}
              className="hidden sm:flex px-3 py-1.5 rounded-xl text-[13px] font-semibold border border-slate-900/12 dark:border-white/15 bg-white/45 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 text-slate-900 dark:text-white items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={2.2} />
              Export
            </button>
            {paper && (
              <button
                type="button"
                onClick={() => onRetake(paper)}
                className="btn-glossy px-4 py-1.5 rounded-xl text-[13px] font-bold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.3} />
                Retake
              </button>
            )}
          </div>
        </header>
      </div>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-6">
        {/* KPI Summary Strip */}
        <section className="liquid-glass rounded-3xl p-5 sm:p-7 text-slate-900 dark:text-slate-100">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5 sm:gap-6">
            <div className="col-span-2 lg:col-span-1">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Total Score
              </div>
              <div className="text-3xl font-bold font-mono-tabular mt-1">
                {attempt.totalScore}
                <span className="text-base font-normal text-slate-500 dark:text-slate-400">
                  {" "}
                  / {attempt.maxScore}
                </span>
              </div>
              <div className="text-xs font-mono-tabular text-slate-600 dark:text-slate-400 mt-1">
                {scorePct}% of max marks
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Accuracy</div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">{attempt.accuracy}%</div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-mono-tabular">
                {attempt.attempted} attempted
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Correct</div>
              <div className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 mt-1">
                {attempt.correct}
                {attempt.partial > 0 ? ` (+${attempt.partial})` : ""}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {attempt.partial > 0 ? "Includes partial marks" : "Full marks"}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Incorrect</div>
              <div className="text-2xl font-bold font-mono-tabular text-red-700 dark:text-red-400 mt-1">
                {attempt.incorrect}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Negative penalty applied
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Unattempted
              </div>
              <div className="text-2xl font-bold font-mono-tabular mt-1">
                {attempt.unattempted}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-mono-tabular">
                {attempt.pendingKey > 0 ? `${attempt.pendingKey} awaiting key` : "All graded"}
              </div>
            </div>
          </div>
        </section>

        {/* Subject Breakdown Table */}
        <section className="liquid-glass rounded-2xl p-6 text-slate-900 dark:text-slate-100">
          <h2 className="text-base font-bold mb-4">Subject-Wise Performance</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-900/12 dark:border-white/12 text-xs text-slate-600 dark:text-slate-400">
                  <th className="py-2 pr-4">Subject</th>
                  <th className="py-2 px-3 text-right">Score</th>
                  <th className="py-2 px-3 text-right">Correct</th>
                  <th className="py-2 px-3 text-right">Incorrect</th>
                  <th className="py-2 px-3 text-right">Unattempted</th>
                  <th className="py-2 px-3 text-right">Time</th>
                  <th className="py-2 pl-3 w-40">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/8 dark:divide-white/8 font-mono-tabular text-xs md:text-sm">
                {attempt.subjectSummaries.map((s) => {
                  const pct =
                    s.maxScore > 0 ? Math.max(0, Math.round((s.score / s.maxScore) * 100)) : 0;
                  return (
                    <tr key={s.subject}>
                      <td className="py-3 pr-4 font-sans font-semibold">{s.subject}</td>
                      <td className="py-3 px-3 text-right font-semibold">
                        {s.score} / {s.maxScore}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-700 dark:text-emerald-400">
                        {s.correct}
                        {s.partial > 0 ? `+${s.partial}p` : ""}
                      </td>
                      <td className="py-3 px-3 text-right text-red-700 dark:text-red-400">
                        {s.incorrect}
                      </td>
                      <td className="py-3 px-3 text-right">{s.unattempted}</td>
                      <td className="py-3 px-3 text-right">
                        {Math.floor(s.timeSpentSeconds / 60)}m {s.timeSpentSeconds % 60}s
                      </td>
                      <td className="py-3 pl-3">
                        <div className="h-2 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: "var(--accent-primary)",
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Detailed Question Review */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Question-by-Question Review
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-xl liquid-glass-subtle overflow-x-auto max-w-full">
              {(
                [
                  ["all", "All"],
                  ["correct", "Correct"],
                  ["partial", "Partial"],
                  ["incorrect", "Incorrect"],
                  ["unattempted", "Unattempted"],
                  ["pending_key", "Pending"],
                ] as Array<[FilterMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilter(mode)}
                  className={`px-3 py-1.5 text-[13px] font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    filter === mode
                      ? "bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredResults.length === 0 ? (
              <div className="liquid-glass rounded-2xl p-6 text-center text-xs text-slate-600 dark:text-slate-400">
                No questions match this filter.
              </div>
            ) : (
              filteredResults.map((res) => {
                const q = paper?.questions.find((item) => item.id === res.questionId);
                return (
                  <div
                    key={res.questionId}
                    className="liquid-glass rounded-2xl p-5 text-slate-900 dark:text-slate-100 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-900/10 dark:border-white/10 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm font-mono-tabular">
                          Q{res.questionNumber}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span>{res.subject}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {formatQuestionTypeLabel(res.type)}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                          {res.timeSpentSeconds}s
                        </span>
                      </div>

                      <div className="flex items-center gap-2 font-semibold font-mono-tabular">
                        {res.outcome === "correct" && (
                          <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />+{res.marksAwarded}
                          </span>
                        )}
                        {res.outcome === "partial" && (
                          <span className="text-amber-700 dark:text-amber-300 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />+{res.marksAwarded} (Partial)
                          </span>
                        )}
                        {res.outcome === "incorrect" && (
                          <span className="text-red-700 dark:text-red-400 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" />
                            {res.marksAwarded}
                          </span>
                        )}
                        {res.outcome === "unattempted" && (
                          <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                            <MinusCircle className="w-3.5 h-3.5" />0
                          </span>
                        )}
                        {res.outcome === "pending_key" && (
                          <span className="text-blue-700 dark:text-blue-300 flex items-center gap-1">
                            <HelpCircle className="w-3.5 h-3.5" />
                            Pending key
                          </span>
                        )}
                      </div>
                    </div>

                    {q && (
                      <div className="text-sm leading-relaxed">
                        <MathText text={q.text} />
                      </div>
                    )}

                    {q?.diagramUrl && (
                      <img
                        src={q.diagramUrl}
                        alt={`Diagram for Q${res.questionNumber}`}
                        className="max-h-44 object-contain rounded-lg border border-slate-200 bg-white p-1"
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                      <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
                        <span>
                          Your answer: <strong>{res.userDisplay}</strong>
                        </span>
                        <span>
                          Correct key:{" "}
                          <strong className="text-emerald-700 dark:text-emerald-400">
                            {res.correctDisplay}
                          </strong>
                        </span>
                      </div>

                      {paper && onUpdateAnswerKey && res.outcome === "pending_key" && (
                        <input
                          type="text"
                          placeholder={
                            res.type === "numerical" ? "Enter key & press Enter" : "e.g. A,C + Enter"
                          }
                          onKeyDown={(e) => {
                            if (e.key !== "Enter") return;
                            const val = (e.currentTarget.value || "").trim();
                            if (!val) return;
                            if (res.type === "numerical") {
                              onUpdateAnswerKey(paper.id, res.questionId, {
                                numericalAnswer: val,
                              });
                            } else {
                              onUpdateAnswerKey(paper.id, res.questionId, {
                                correctOptions: val
                                  .toUpperCase()
                                  .split(/[,\s]+/)
                                  .map((x) => x.replace(/[^A-D]/g, ""))
                                  .filter(Boolean),
                              });
                            }
                            e.currentTarget.value = "";
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-900/20 dark:border-white/20 bg-white/75 dark:bg-slate-900/60 text-xs font-mono-tabular w-44"
                        />
                      )}
                    </div>

                    {q?.explanation && (
                      <div className="p-3 rounded-xl bg-slate-900/5 dark:bg-white/5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-white mr-1">Solution:</strong>
                        <MathText text={q.explanation} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
