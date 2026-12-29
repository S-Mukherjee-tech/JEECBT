import React, { useState } from "react";
import { ArrowLeft, User } from "lucide-react";
import type { ExamPaper } from "../types/exam";
import { formatMarkingShort, formatQuestionTypeLabel } from "../lib/scoring";
import { NtaStatusBadge } from "./NtaStatusBadge";

interface ExamInstructionsProps {
  paper: ExamPaper;
  candidateName: string;
  rollNumber: string;
  onUpdateCandidate: (name: string, roll: string) => void;
  onBack: () => void;
  onProceed: () => void;
}

export const ExamInstructions: React.FC<ExamInstructionsProps> = ({
  paper,
  candidateName,
  rollNumber,
  onUpdateCandidate,
  onBack,
  onProceed,
}) => {
  const [agreed, setAgreed] = useState(false);
  const isAdv = paper.pattern === "advanced";

  const headerBg = isAdv ? "#2b6e98" : "#194985";
  const accentBtn = isAdv ? "#2c7da0" : "#194985";

  const totalMarks = paper.questions.reduce((acc, q) => {
    const sec = paper.sections.find((s) => s.id === q.sectionId);
    return acc + (q.marking?.correct ?? sec?.marking.correct ?? (isAdv ? 3 : 4));
  }, 0);

  return (
    <div className="cbt-root min-h-screen flex flex-col bg-white text-[#1a1a1a]">
      {/* Official Exam Header */}
      <header
        className="w-full px-5 py-3 text-white flex items-center justify-between gap-4 border-b border-black/10"
        style={{ backgroundColor: headerBg }}
      >
        <div className="min-w-0">
          <div className="text-base md:text-lg font-bold tracking-tight truncate">
            {isAdv ? "JEE (Advanced) Computer Based Test" : "National Testing Agency — JEE (Main) CBT"}
          </div>
          <div className="text-xs text-white/85 truncate">
            {paper.title}
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1.5 text-xs font-semibold rounded border border-white/30 hover:bg-white/15 transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Main Instructions Column */}
        <main className="flex-1 px-6 md:px-10 py-6 max-w-4xl overflow-y-auto space-y-6">
          <div className="border-b border-gray-300 pb-3">
            <h1 className="text-xl font-bold text-[#111827]">
              General Instructions — Please read carefully
            </h1>
            <p className="text-xs text-gray-600 mt-1 font-mono-tabular">
              Total Duration: {paper.durationMinutes} minutes · Total Questions: {paper.questions.length} · Maximum Marks: {totalMarks}
            </p>
          </div>

          <ol className="list-decimal pl-5 space-y-2.5 text-sm leading-relaxed text-[#222]">
            <li>
              Total duration of the examination is{" "}
              <strong className="font-mono-tabular">{paper.durationMinutes} minutes</strong>. The clock is set at the top right corner of your screen and counts down to zero. When the timer reaches zero, the examination ends automatically.
            </li>
            <li>
              The Question Palette displayed on the right side of the screen shows the status of each question using the following symbols:
            </li>
          </ol>

          {/* Official Legend Grid */}
          <div className="border border-gray-300 rounded-sm bg-[#fafafa] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#222]">
            <div className="flex items-center gap-3">
              <NtaStatusBadge status="not_visited" label="1" size="md" />
              <span>You have not visited the question yet.</span>
            </div>
            <div className="flex items-center gap-3">
              <NtaStatusBadge status="not_answered" label="2" size="md" />
              <span>You have not answered the question.</span>
            </div>
            <div className="flex items-center gap-3">
              <NtaStatusBadge status="answered" label="3" size="md" />
              <span>You have answered the question.</span>
            </div>
            <div className="flex items-center gap-3">
              <NtaStatusBadge status="marked_review" label="4" size="md" />
              <span>You have NOT answered, but marked for review.</span>
            </div>
            <div className="flex items-center gap-3 sm:col-span-2">
              <NtaStatusBadge status="answered_marked" label="5" size="md" />
              <span>
                Answered and marked for review —{" "}
                <strong>this WILL be considered for evaluation.</strong>
              </span>
            </div>
          </div>

          {/* Paper-Specific Section & Marking Table */}
          <div>
            <h2 className="text-sm font-bold text-[#111827] mb-2">
              Paper Structure &amp; Marking Scheme
            </h2>
            <div className="overflow-x-auto border border-gray-300">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#eaf0f6] border-b border-gray-300 text-[#1e293b]">
                    <th className="px-3 py-2 font-semibold">Subject</th>
                    <th className="px-3 py-2 font-semibold">Section</th>
                    <th className="px-3 py-2 font-semibold">Type</th>
                    <th className="px-3 py-2 font-semibold text-right">Questions</th>
                    <th className="px-3 py-2 font-semibold">Marking Scheme</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {paper.sections.map((sec) => {
                    const count = paper.questions.filter((q) => q.sectionId === sec.id).length;
                    return (
                      <tr key={sec.id}>
                        <td className="px-3 py-2 font-medium">{sec.subject}</td>
                        <td className="px-3 py-2">{sec.name}</td>
                        <td className="px-3 py-2">{formatQuestionTypeLabel(sec.type)}</td>
                        <td className="px-3 py-2 text-right font-mono-tabular">{count}</td>
                        <td className="px-3 py-2 font-mono-tabular">
                          {formatMarkingShort(sec.marking)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Partial marking note for Advanced */}
          {isAdv && paper.sections.some((s) => s.marking.partialMarking) && (
            <div className="p-3.5 border border-amber-300 bg-amber-50 text-xs text-amber-950 leading-relaxed">
              <strong>Partial Marking (One or More Correct):</strong> Full marks if all correct options are chosen; +3 if all 4 are correct and 3 chosen; +2 if 3 or more are correct and 2 chosen; +1 if 2 or more are correct and 1 chosen; negative marks apply if any incorrect option is selected; 0 if unattempted.
            </div>
          )}

          {/* Declaration Checkbox */}
          <div className="pt-4 border-t border-gray-300 space-y-4">
            <label className="flex items-start gap-3 text-xs leading-relaxed cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#194985] cursor-pointer shrink-0"
              />
              <span>
                I have read and understood the instructions. I agree that I am attempting this mock examination in real CBT conditions and will abide by the timer and marking scheme shown above.
              </span>
            </label>

            <div className="flex items-center justify-end gap-3 pb-4">
              <button
                type="button"
                disabled={!agreed}
                onClick={onProceed}
                className="px-8 py-2.5 text-sm font-bold text-white rounded-sm transition-opacity cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                style={{ backgroundColor: accentBtn }}
              >
                I AM READY TO BEGIN
              </button>
            </div>
          </div>
        </main>

        {/* Right Candidate Profile Strip */}
        <aside className="lg:w-72 border-t lg:border-t-0 lg:border-l border-gray-300 bg-[#f6f8fa] p-6 flex flex-col items-center gap-4 shrink-0">
          <div className="w-24 h-28 border border-gray-400 bg-white flex items-center justify-center">
            <User className="w-12 h-12 text-gray-400" />
          </div>
          <div className="w-full space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                Candidate Name
              </label>
              <input
                type="text"
                value={candidateName}
                onChange={(e) => onUpdateCandidate(e.target.value, rollNumber)}
                className="w-full px-2.5 py-1.5 border border-gray-300 bg-white rounded-sm text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1">
                Roll Number
              </label>
              <input
                type="text"
                value={rollNumber}
                onChange={(e) => onUpdateCandidate(candidateName, e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 bg-white rounded-sm text-xs font-mono-tabular text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
            <div className="pt-2 border-t border-gray-200 text-gray-600 space-y-1">
              <div className="flex justify-between">
                <span>Pattern:</span>
                <span className="font-semibold text-gray-900">
                  {isAdv ? "JEE Advanced" : "JEE Main"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Default Language:</span>
                <span className="font-semibold text-gray-900">English</span>
              </div>
              <div className="flex justify-between">
                <span>Paper Questions:</span>
                <span className="font-semibold font-mono-tabular text-gray-900">
                  {paper.questions.length}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
