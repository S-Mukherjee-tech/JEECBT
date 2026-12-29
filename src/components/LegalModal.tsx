import React, { useEffect, useState } from "react";
import { X, ShieldCheck, FileText, Scale, Database, Trash2, CheckCircle2 } from "lucide-react";

export type LegalTab = "privacy" | "terms" | "disclaimer" | "data";

interface LegalModalProps {
  open: boolean;
  activeTab: LegalTab;
  onTabChange: (tab: LegalTab) => void;
  onClose: () => void;
  onClearLocalData?: () => void;
  paperCount?: number;
  attemptCount?: number;
}

const TABS: Array<{ id: LegalTab; label: string; shortLabel: string; icon: React.ReactNode }> = [
  { id: "privacy", label: "Privacy Policy", shortLabel: "Privacy", icon: <ShieldCheck className="w-4 h-4" strokeWidth={2.2} /> },
  { id: "terms", label: "Terms of Service", shortLabel: "Terms", icon: <FileText className="w-4 h-4" strokeWidth={2.2} /> },
  { id: "disclaimer", label: "Disclaimer", shortLabel: "Disclaimer", icon: <Scale className="w-4 h-4" strokeWidth={2.2} /> },
  { id: "data", label: "Data & Storage", shortLabel: "Data", icon: <Database className="w-4 h-4" strokeWidth={2.2} /> },
];

export const LegalModal: React.FC<LegalModalProps> = ({
  open,
  activeTab,
  onTabChange,
  onClose,
  onClearLocalData,
  paperCount = 0,
  attemptCount = 0,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    setConfirmClear(false);
    setCleared(false);
  }, [activeTab, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  const handleConfirmClear = () => {
    onClearLocalData?.();
    setConfirmClear(false);
    setCleared(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={activeMeta.label}
      onClick={onClose}
    >
      <div
        className="liquid-glass w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl text-slate-900 dark:text-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-slate-900/10 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{
                background: "linear-gradient(145deg, #38bdf8 0%, #2563eb 100%)",
                boxShadow:
                  "0 8px 18px -8px rgba(37, 99, 235, 0.65), inset 0 1px 0 rgba(255,255,255,0.45)",
              }}
              aria-hidden="true"
            >
              {activeMeta.icon}
            </span>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-[-0.025em] truncate">
                {activeMeta.label}
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
                JEECBT · Last updated December 2026
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal notice"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 sm:px-6 pt-3.5 pb-2 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/[0.07] dark:bg-white/[0.07]">
            {TABS.map((t) => {
              const active = t.id === activeTab;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onTabChange(t.id)}
                  className={`py-2 px-2.5 rounded-lg text-xs sm:text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                  }`}
                >
                  <span className="sm:hidden">{t.shortLabel}</span>
                  <span className="hidden sm:inline">{t.label.replace(" of Service", "").replace(" Policy", "").replace(" & Storage", "")}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
          {activeTab === "privacy" && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  What we process
                </h3>
                <p>
                  JEECBT does not require an account, email address, or sign-in. When you upload a test PDF or answer key PDF, pages are compressed inside your browser first and transmitted securely solely to extract questions, math expressions, diagrams, and section rules for your mock test.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  Local-first storage
                </h3>
                <p>
                  Your converted mock papers, unfinished test timers, score reports, and theme settings are saved directly in your browser on this device. JEECBT does not maintain user profiles or sell personal information.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  No advertising trackers
                </h3>
                <p>
                  This workspace does not embed third-party advertising networks or cross-site tracking cookies. Your study activity stays private to your browser session.
                </p>
              </section>
            </>
          )}

          {activeTab === "terms" && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  Permitted use
                </h3>
                <p>
                  JEECBT is built for personal, non-commercial exam preparation. You agree to upload only PDF files that you own, have permission to study, or are publicly distributed for educational practice.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  File validation &amp; limits
                </h3>
                <p>
                  Only valid PDF documents are accepted. Larger files are automatically resized in your browser to keep processing reliable and fast. Automated extraction may occasionally miss symbols or figures from low-resolution scans.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  Provided as-is
                </h3>
                <p>
                  This tool is provided on an as-is basis without warranties regarding uninterrupted availability or automated conversion accuracy. Always review extracted questions, diagrams, and answer keys before relying on test scores.
                </p>
              </section>
            </>
          )}

          {activeTab === "disclaimer" && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  No official affiliation
                </h3>
                <p>
                  JEECBT is an independent educational practice platform. It is not affiliated with, endorsed by, sponsored by, or officially connected to the National Testing Agency (NTA), any Indian Institute of Technology (IIT), TCS iON, or the Joint Entrance Examination (JEE) Apex Board.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  Trademarks &amp; exam formats
                </h3>
                <p>
                  References to &ldquo;JEE Main&rdquo;, &ldquo;JEE Advanced&rdquo;, and &ldquo;NTA&rdquo; are used purely to describe familiar exam patterns, timing conventions, and practice layouts. All official trademarks belong to their respective authorities.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  Score &amp; extraction accuracy
                </h3>
                <p>
                  Scores generated inside JEECBT depend on the extracted question text, section rules, and answer keys you provide or edit. Treat mock results as study guidance rather than official exam evaluations.
                </p>
              </section>
            </>
          )}

          {activeTab === "data" && (
            <>
              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  Stored on this device
                </h3>
                <p>
                  Everything in your library is kept in your browser&apos;s local storage so you can revisit papers and score reports across refreshes without signing in.
                </p>
                <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <div className="rounded-xl border border-slate-900/10 dark:border-white/12 bg-white/45 dark:bg-slate-900/35 px-4 py-3">
                    <div className="text-slate-600 dark:text-slate-400">Saved mock papers</div>
                    <div className="text-lg font-bold font-mono-tabular text-slate-950 dark:text-white mt-0.5">
                      {paperCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-900/10 dark:border-white/12 bg-white/45 dark:bg-slate-900/35 px-4 py-3">
                    <div className="text-slate-600 dark:text-slate-400">Saved score reports</div>
                    <div className="text-lg font-bold font-mono-tabular text-slate-950 dark:text-white mt-0.5">
                      {attemptCount}
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-[15px] font-bold text-slate-950 dark:text-white">
                  Temporary PDF processing
                </h3>
                <p>
                  When you convert a PDF, page images are resized and compressed in your browser first and sent over HTTPS purely to extract question structure. Original PDF files are never permanently stored in JEECBT.
                </p>
              </section>

              {onClearLocalData && (
                <section className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-2.5">
                  {cleared ? (
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                      <span>Saved papers, attempts, and unfinished sessions have been cleared.</span>
                    </div>
                  ) : !confirmClear ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-[13px] text-slate-600 dark:text-slate-300">
                        Want a fresh start? Remove all saved papers and reports from this browser.
                      </p>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(true)}
                        disabled={paperCount === 0 && attemptCount === 0}
                        className="px-3.5 py-2 rounded-xl text-[13px] font-semibold border border-red-500/30 text-red-700 dark:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                        Clear Local Data
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/8 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-[13px] font-medium text-red-800 dark:text-red-200">
                        Remove all saved papers, reports, and active test progress?
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="px-3 py-1.5 rounded-lg text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmClear}
                          className="px-3.5 py-1.5 rounded-lg text-[13px] font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer"
                        >
                          Confirm Clear
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="btn-glossy px-5 py-2 rounded-xl text-[13px] font-bold text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
