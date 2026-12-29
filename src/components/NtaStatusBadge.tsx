import React from "react";
import type { QuestionStatus } from "../types/exam";

interface NtaStatusBadgeProps {
  status: QuestionStatus;
  label: number | string;
  size?: "sm" | "md" | "lg";
  active?: boolean;
}

/**
 * Renders the exact official NTA / TCS iON question status shapes:
 * - not_visited: light grey square
 * - not_answered: orange-red notched bottom polygon
 * - answered: green notched top polygon
 * - marked_review: purple circle
 * - answered_marked: purple circle with green checkmark badge
 */
export const NtaStatusBadge: React.FC<NtaStatusBadgeProps> = ({
  status,
  label,
  size = "md",
  active = false,
}) => {
  const dims =
    size === "sm"
      ? "w-8 h-7 text-[12px]"
      : size === "lg"
      ? "w-11 h-10 text-sm"
      : "w-10 h-9 text-[13px]";

  const ringClass = active ? "ring-2 ring-offset-1 ring-blue-700" : "";

  if (status === "not_visited") {
    return (
      <span
        className={`relative inline-flex items-center justify-center font-semibold font-mono-tabular select-none rounded-[4px] border border-[#9aa5b1] bg-[#eceff3] text-[#1f2933] ${dims} ${ringClass}`}
      >
        {label}
      </span>
    );
  }

  if (status === "not_answered") {
    return (
      <span className={`relative inline-flex items-center justify-center select-none ${dims} ${ringClass}`}>
        <svg viewBox="0 0 36 32" className="w-full h-full" aria-hidden="true">
          <path
            d="M2,2 H34 V22 L18,30 L2,22 Z"
            fill="#e04a1b"
            stroke="#b63710"
            strokeWidth="1"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center pb-1 text-white font-semibold font-mono-tabular">
          {label}
        </span>
      </span>
    );
  }

  if (status === "answered") {
    return (
      <span className={`relative inline-flex items-center justify-center select-none ${dims} ${ringClass}`}>
        <svg viewBox="0 0 36 32" className="w-full h-full" aria-hidden="true">
          <path
            d="M2,10 L18,2 L34,10 V30 H2 Z"
            fill="#4ca82d"
            stroke="#367d1e"
            strokeWidth="1"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center pt-1 text-white font-semibold font-mono-tabular">
          {label}
        </span>
      </span>
    );
  }

  if (status === "marked_review") {
    return (
      <span className={`relative inline-flex items-center justify-center select-none ${dims} ${ringClass}`}>
        <span className="w-8 h-8 rounded-full bg-[#5b3a82] border border-[#452866] text-white font-semibold font-mono-tabular flex items-center justify-center">
          {label}
        </span>
      </span>
    );
  }

  // answered_marked
  return (
    <span className={`relative inline-flex items-center justify-center select-none ${dims} ${ringClass}`}>
      <span className="w-8 h-8 rounded-full bg-[#5b3a82] border border-[#452866] text-white font-semibold font-mono-tabular flex items-center justify-center">
        {label}
      </span>
      <span
        className="absolute -bottom-0.5 right-0 w-3.5 h-3.5 rounded-full bg-[#4ca82d] border border-white flex items-center justify-center"
        aria-hidden="true"
      >
        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-white">
          <path
            d="M2 6.2 L4.8 9 L10 3.2"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
};
