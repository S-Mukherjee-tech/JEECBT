import React, { useMemo } from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
  className?: string;
}

interface TextSegment {
  kind: "text" | "inline-math" | "display-math" | "bold" | "newline";
  value: string;
}

function tokenizeMathAndText(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  if (!input) return segments;

  // Match display math ($$...$$ or \[...\]), inline math ($...$ or \(...\)), bold (**...**), or newlines
  const pattern =
    /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+?\$|\*\*[^*\n]+?\*\*|\n)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: "text", value: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token === "\n") {
      segments.push({ kind: "newline", value: "" });
    } else if (token.startsWith("$$") && token.endsWith("$$")) {
      segments.push({ kind: "display-math", value: token.slice(2, -2).trim() });
    } else if (token.startsWith("\\[") && token.endsWith("\\]")) {
      segments.push({ kind: "display-math", value: token.slice(2, -2).trim() });
    } else if (token.startsWith("\\(") && token.endsWith("\\)")) {
      segments.push({ kind: "inline-math", value: token.slice(2, -2).trim() });
    } else if (token.startsWith("$") && token.endsWith("$")) {
      segments.push({ kind: "inline-math", value: token.slice(1, -1).trim() });
    } else if (token.startsWith("**") && token.endsWith("**")) {
      segments.push({ kind: "bold", value: token.slice(2, -2) });
    } else {
      segments.push({ kind: "text", value: token });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: "text", value: input.slice(lastIndex) });
  }
  return segments;
}

function renderLatexSafe(tex: string, displayMode: boolean): string {
  return katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    strict: false,
    trust: false,
  });
}

export const MathText: React.FC<MathTextProps> = ({ text, className = "" }) => {
  const segments = useMemo(() => tokenizeMathAndText(text || ""), [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === "newline") {
          return <br key={idx} />;
        }
        if (seg.kind === "bold") {
          return (
            <strong key={idx} className="font-semibold">
              {seg.value}
            </strong>
          );
        }
        if (seg.kind === "inline-math") {
          const html = renderLatexSafe(seg.value, false);
          return (
            <span
              key={idx}
              className="inline-block align-middle mx-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        if (seg.kind === "display-math") {
          const html = renderLatexSafe(seg.value, true);
          return (
            <div
              key={idx}
              className="my-2 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
      })}
    </span>
  );
};
