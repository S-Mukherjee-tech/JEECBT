import React from "react";
import { Loader2, AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";
import { formatBytes } from "../lib/pdfProcessor";

export interface ExtractionProgressState {
  phase: "compressing" | "extracting" | "cropping" | "answer_key" | "done" | "error";
  statusMessage: string;
  currentStep: number;
  totalSteps: number;
  originalBytes: number;
  compressedBytes: number;
  pageCount: number;
  counts: {
    Mathematics: number;
    Physics: number;
    Chemistry: number;
  };
  errorMessage?: string;
}

interface ExtractionProgressProps {
  state: ExtractionProgressState;
  fileName: string;
  onCancel: () => void;
}

export const ExtractionProgress: React.FC<ExtractionProgressProps> = ({
  state,
  fileName,
  onCancel,
}) => {
  const pct =
    state.totalSteps > 0
      ? Math.min(100, Math.round((state.currentStep / state.totalSteps) * 100))
      : 0;

  const totalQs = state.counts.Mathematics + state.counts.Physics + state.counts.Chemistry;

  return (
    <div className="relative z-10 min-h-screen flex items-center justify-center p-6">
      <div className="liquid-glass w-full max-w-xl rounded-3xl p-7 md:p-8 text-slate-900 dark:text-slate-100 space-y-6">
        <div className="flex items-start gap-4">
          <div className="mt-0.5 shrink-0">
            {state.phase === "error" ? (
              <AlertCircle className="w-7 h-7 text-red-600 dark:text-red-400" />
            ) : state.phase === "done" ? (
              <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Loader2 className="w-7 h-7 animate-spin text-blue-600 dark:text-blue-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold tracking-tight truncate">
              {state.phase === "error"
                ? "Extraction interrupted"
                : state.phase === "done"
                ? "Paper ready for review"
                : "Converting PDF to CBT format"}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 truncate">
              {fileName}
            </p>
          </div>
        </div>

        {/* Progress Track */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {state.statusMessage}
            </span>
            <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
              {pct}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                state.phase === "error"
                  ? "bg-red-500"
                  : state.phase === "done"
                  ? "bg-emerald-500"
                  : "bg-blue-600"
              }`}
              style={{ width: `${state.phase === "error" ? Math.max(pct, 15) : pct}%` }}
            />
          </div>
        </div>

        {/* Compression & Extracted Counts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-900/10 dark:border-white/10">
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">Pages</div>
            <div className="text-lg font-semibold font-mono-tabular">{state.pageCount}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">PDF Optimized</div>
            <div className="text-sm font-semibold font-mono-tabular mt-0.5">
              {state.compressedBytes > 0
                ? formatBytes(state.compressedBytes)
                : formatBytes(state.originalBytes)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">Questions Found</div>
            <div className="text-lg font-semibold font-mono-tabular">{totalQs}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">M / P / C</div>
            <div className="text-sm font-semibold font-mono-tabular mt-0.5">
              {state.counts.Mathematics} / {state.counts.Physics} / {state.counts.Chemistry}
            </div>
          </div>
        </div>

        {state.errorMessage && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-800 dark:text-red-200 leading-relaxed">
            {state.errorMessage}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {state.phase === "error" ? "Back to Home" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
};
