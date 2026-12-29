import React, { useState } from "react";

interface BrandMarkProps {
  size?: "sm" | "md";
  showText?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = "md",
  showText = true,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const boxClass = size === "sm" ? "w-7 h-7 rounded-[8px]" : "w-9 h-9 rounded-[10px]";
  const textClass = size === "sm" ? "text-[17px]" : "text-[20px]";

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none group">
      <span
        className={`${boxClass} relative inline-flex items-center justify-center shrink-0 overflow-hidden transition-transform duration-200 group-hover:scale-[1.05]`}
        style={{
          boxShadow:
            "0 8px 18px -6px rgba(14, 165, 233, 0.35), 0 2px 6px rgba(2, 6, 23, 0.35), 0 0 0 1px rgba(56, 189, 248, 0.22)",
        }}
        aria-hidden="true"
      >
        {!imgFailed ? (
          <img
            src="/jeecbt-icon.png"
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span
            className="w-full h-full flex items-center justify-center"
            style={{
              background: "linear-gradient(145deg, #0b162c 0%, #060b16 100%)",
              boxShadow: "inset 0 0 0 1px rgba(56, 189, 248, 0.45)",
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" className="w-[66%] h-[66%]">
              <path
                d="M15.5 6H5.8A1.8 1.8 0 004 7.8v7.4A1.8 1.8 0 005.8 17h12.4a1.8 1.8 0 001.8-1.8v-4.4"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9.5 11.8l2.5 2.5L20 6"
                stroke="#38bdf8"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9 20h6"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>
        )}
      </span>
      {showText && (
        <span
          className={`${textClass} brand-wordmark leading-none tracking-[-0.025em]`}
        >
          JEECBT
        </span>
      )}
    </span>
  );
};
