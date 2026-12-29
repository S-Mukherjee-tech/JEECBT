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
    <div className="relative z-10 min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="liquid-glass w-full max-w-lg rounded-3xl p-6 sm:p-7 text-slate-900 dark:text-slate-100 space-y-6">
        <div className="flex items-start gap-3.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white"
            style={{
              background:
                state.phase === "error"
                  ? "linear-gradient(145deg, #f87171 0%, #dc2626 100%)"
                  : state.phase === "done"
                  ? "linear-gradient(145deg, #34d399 0%, #059669 100%)"
                  : "linear-gradient(145deg, #38bdf8 0%, #2563eb 100%)",
              boxShadow: "0 8px 18px -8px rgba(15, 23, 42, 0.45), inset 0 1px 0 rgba(255,255,255,0.45)",
            }}
          >
            {state.phase === "error" ? (
              <AlertCircle className="w-5 h-5" strokeWidth={2.3} />
            ) : state.phase === "done" ? (
              <CheckCircle2 className="w-5 h-5" strokeWidth={2.3} />
            ) : (
              <Loader2 className="w-5 h-5 animate-spin" strokeWidth={2.3} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold tracking-[-0.025em]">
              {state.phase === "error"
                ? "Could not read PDF"
                : state.phase === "done"
                ? "Ready for review"
                : "Preparing your mock test"}
            </h2>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
              {fileName}
            </p>
          </div>
        </div>

        {/* Progress Track */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
              {state.statusMessage}
            </span>
            <span className="font-mono-tabular font-bold text-slate-800 dark:text-slate-200 shrink-0">
              {pct}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden shadow-inner">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${state.phase === "error" ? Math.max(pct, 15) : pct}%`,
                background:
                  state.phase === "error"
                    ? "linear-gradient(90deg, #f87171, #dc2626)"
                    : state.phase === "done"
                    ? "linear-gradient(90deg, #34d399, #059669)"
                    : "linear-gradient(90deg, #38bdf8, #2563eb)",
              }}
            />
          </div>
        </div>

        {/* Clean Numeric Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-900/10 dark:border-white/10">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">Pages</div>
            <div className="text-lg font-semibold font-mono-tabular mt-0.5">{state.pageCount}</div>
          </div>
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">Optimized</div>
            <div className="text-base font-semibold font-mono-tabular mt-1">
              {state.compressedBytes > 0
                ? formatBytes(state.compressedBytes)
                : formatBytes(state.originalBytes)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">Questions</div>
            <div className="text-lg font-semibold font-mono-tabular mt-0.5">{totalQs}</div>
          </div>
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">M / P / C</div>
            <div className="text-base font-semibold font-mono-tabular mt-1">
              {state.counts.Mathematics} / {state.counts.Physics} / {state.counts.Chemistry}
            </div>
          </div>
        </div>

        {state.errorMessage && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-[13px] text-red-800 dark:text-red-200 leading-relaxed">
            {state.errorMessage}
          </div>
        )}

        <div className="flex items-center justify-end pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            {state.phase === "error" ? "Back to Home" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
};
