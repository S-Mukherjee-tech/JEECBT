import type {
  AttemptRecord,
  ExamPaper,
  ExamPattern,
  ExamQuestion,
  ExamSection,
  ExtractedPageBatchResult,
  MarkingScheme,
  QuestionEvalResult,
  QuestionType,
  SubjectName,
  SubjectScoreSummary,
  UserAnswer,
} from "../types/exam";
import { PATTERN_DEFAULTS } from "./defaults";

const SUBJECT_ORDER: SubjectName[] = ["Mathematics", "Physics", "Chemistry"];

export function getDefaultMarking(pattern: ExamPattern, type: QuestionType): MarkingScheme {
  const d = PATTERN_DEFAULTS[pattern];
  switch (type) {
    case "single_correct":
      return { ...d.singleCorrect };
    case "multiple_correct":
      return { ...d.multipleCorrect };
    case "numerical":
      return { ...d.numerical };
    case "matrix_match":
      return { ...d.matrixMatch };
    case "paragraph":
      return { ...d.paragraph };
  }
}

export function getEffectiveMarking(question: ExamQuestion, paper: ExamPaper): MarkingScheme {
  if (question.marking) return question.marking;
  const sec = paper.sections.find((s) => s.id === question.sectionId);
  if (sec) return sec.marking;
  return getDefaultMarking(paper.pattern, question.type);
}

export function formatMarkingShort(m: MarkingScheme): string {
  const neg = m.incorrect > 0 ? `−${m.incorrect}` : "0";
  return `+${m.correct} / ${neg}${m.partialMarking ? " (Partial)" : ""}`;
}

export function formatQuestionTypeLabel(t: QuestionType): string {
  switch (t) {
    case "single_correct":
      return "Single Correct";
    case "multiple_correct":
      return "One or More Correct";
    case "numerical":
      return "Numerical Value";
    case "matrix_match":
      return "Matrix Match";
    case "paragraph":
      return "Paragraph";
  }
}

export function normalizeNumericString(val: string | undefined): number | null {
  if (!val) return null;
  const cleaned = val.trim().replace(/[,\s]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function isAnswerProvided(answer: UserAnswer | undefined, type: QuestionType): boolean {
  if (!answer) return false;
  if (type === "numerical") {
    return typeof answer.numericalValue === "string" && answer.numericalValue.trim().length > 0;
  }
  return Array.isArray(answer.selectedOptions) && answer.selectedOptions.length > 0;
}

export function evaluateQuestion(
  question: ExamQuestion,
  paper: ExamPaper,
  answer: UserAnswer | undefined
): QuestionEvalResult {
  const marking = getEffectiveMarking(question, paper);
  const timeSpentSeconds = answer?.timeSpentSeconds ?? 0;

  const hasKey =
    question.type === "numerical"
      ? typeof question.numericalAnswer === "string" && question.numericalAnswer.trim() !== ""
      : Array.isArray(question.correctOptions) && question.correctOptions.length > 0;

  const attempted = isAnswerProvided(answer, question.type);

  const userDisplay =
    question.type === "numerical"
      ? answer?.numericalValue?.trim() || "—"
      : answer?.selectedOptions?.length
      ? [...answer.selectedOptions].sort().join(", ")
      : "—";

  const correctDisplay =
    question.type === "numerical"
      ? question.numericalAnswer?.trim() || "Pending key"
      : question.correctOptions?.length
      ? [...question.correctOptions].sort().join(", ")
      : "Pending key";

  if (!attempted) {
    return {
      questionId: question.id,
      questionNumber: question.questionNumber,
      subject: question.subject,
      sectionId: question.sectionId,
      type: question.type,
      outcome: hasKey ? "unattempted" : "unattempted",
      marksAwarded: marking.unattempted,
      maxMarks: marking.correct,
      timeSpentSeconds,
      userDisplay,
      correctDisplay,
    };
  }

  if (!hasKey) {
    return {
      questionId: question.id,
      questionNumber: question.questionNumber,
      subject: question.subject,
      sectionId: question.sectionId,
      type: question.type,
      outcome: "pending_key",
      marksAwarded: 0,
      maxMarks: marking.correct,
      timeSpentSeconds,
      userDisplay,
      correctDisplay,
    };
  }

  if (question.type === "numerical") {
    const userNum = normalizeNumericString(answer?.numericalValue);
    const keyNum = normalizeNumericString(question.numericalAnswer);
    const tol = marking.numericalTolerance ?? 0.01;
    const isCorrect =
      userNum !== null && keyNum !== null
        ? Math.abs(userNum - keyNum) <= tol
        : answer?.numericalValue?.trim().toLowerCase() === question.numericalAnswer?.trim().toLowerCase();

    return {
      questionId: question.id,
      questionNumber: question.questionNumber,
      subject: question.subject,
      sectionId: question.sectionId,
      type: question.type,
      outcome: isCorrect ? "correct" : "incorrect",
      marksAwarded: isCorrect ? marking.correct : -Math.abs(marking.incorrect),
      maxMarks: marking.correct,
      timeSpentSeconds,
      userDisplay,
      correctDisplay,
    };
  }

  const userSet = new Set((answer?.selectedOptions ?? []).map((s) => s.toUpperCase()));
  const keySet = new Set((question.correctOptions ?? []).map((s) => s.toUpperCase()));

  if (question.type === "multiple_correct") {
    let hasWrong = false;
    for (const u of userSet) {
      if (!keySet.has(u)) {
        hasWrong = true;
        break;
      }
    }
    if (hasWrong) {
      return {
        questionId: question.id,
        questionNumber: question.questionNumber,
        subject: question.subject,
        sectionId: question.sectionId,
        type: question.type,
        outcome: "incorrect",
        marksAwarded: -Math.abs(marking.incorrect),
        maxMarks: marking.correct,
        timeSpentSeconds,
        userDisplay,
        correctDisplay,
      };
    }

    if (userSet.size === keySet.size) {
      return {
        questionId: question.id,
        questionNumber: question.questionNumber,
        subject: question.subject,
        sectionId: question.sectionId,
        type: question.type,
        outcome: "correct",
        marksAwarded: marking.correct,
        maxMarks: marking.correct,
        timeSpentSeconds,
        userDisplay,
        correctDisplay,
      };
    }

    if (marking.partialMarking) {
      // Official IIT JEE Advanced partial marking scheme
      const k = keySet.size;
      const u = userSet.size;
      let partial = 0;
      if (k === 4 && u === 3) partial = Math.min(3, marking.correct - 1);
      else if (k >= 3 && u === 2) partial = Math.min(2, marking.correct - 1);
      else if (k >= 2 && u === 1) partial = Math.min(1, marking.correct - 1);
      else partial = u * (marking.partialPerCorrect ?? 1);

      return {
        questionId: question.id,
        questionNumber: question.questionNumber,
        subject: question.subject,
        sectionId: question.sectionId,
        type: question.type,
        outcome: "partial",
        marksAwarded: Math.max(0, partial),
        maxMarks: marking.correct,
        timeSpentSeconds,
        userDisplay,
        correctDisplay,
      };
    }

    return {
      questionId: question.id,
      questionNumber: question.questionNumber,
      subject: question.subject,
      sectionId: question.sectionId,
      type: question.type,
      outcome: "incorrect",
      marksAwarded: -Math.abs(marking.incorrect),
      maxMarks: marking.correct,
      timeSpentSeconds,
      userDisplay,
      correctDisplay,
    };
  }

  // single_correct, matrix_match, paragraph
  const isExact =
    userSet.size === keySet.size && [...userSet].every((opt) => keySet.has(opt));

  return {
    questionId: question.id,
    questionNumber: question.questionNumber,
    subject: question.subject,
    sectionId: question.sectionId,
    type: question.type,
    outcome: isExact ? "correct" : "incorrect",
    marksAwarded: isExact ? marking.correct : -Math.abs(marking.incorrect),
    maxMarks: marking.correct,
    timeSpentSeconds,
    userDisplay,
    correctDisplay,
  };
}

export function buildAttemptRecord(
  paper: ExamPaper,
  answers: Record<string, UserAnswer>,
  candidateName: string,
  timeTakenSeconds: number,
  existingAttemptId?: string
): AttemptRecord {
  const questionResults = paper.questions.map((q) => evaluateQuestion(q, paper, answers[q.id]));
  const subjectMap = new Map<SubjectName, SubjectScoreSummary>();

  for (const r of questionResults) {
    let s = subjectMap.get(r.subject);
    if (!s) {
      s = {
        subject: r.subject,
        totalQuestions: 0,
        attempted: 0,
        correct: 0,
        partial: 0,
        incorrect: 0,
        unattempted: 0,
        pendingKey: 0,
        score: 0,
        maxScore: 0,
        timeSpentSeconds: 0,
      };
      subjectMap.set(r.subject, s);
    }
    s.totalQuestions += 1;
    s.maxScore += r.maxMarks;
    s.score += r.marksAwarded;
    s.timeSpentSeconds += r.timeSpentSeconds;
    if (r.outcome === "correct") {
      s.attempted += 1;
      s.correct += 1;
    } else if (r.outcome === "partial") {
      s.attempted += 1;
      s.partial += 1;
    } else if (r.outcome === "incorrect") {
      s.attempted += 1;
      s.incorrect += 1;
    } else if (r.outcome === "pending_key") {
      s.attempted += 1;
      s.pendingKey += 1;
    } else {
      s.unattempted += 1;
    }
  }

  const orderedSubjects = SUBJECT_ORDER.filter((subj) => subjectMap.has(subj)).map(
    (subj) => subjectMap.get(subj)!
  );

  const totalScore = questionResults.reduce((acc, r) => acc + r.marksAwarded, 0);
  const maxScore = questionResults.reduce((acc, r) => acc + r.maxMarks, 0);
  const correct = questionResults.filter((r) => r.outcome === "correct").length;
  const partial = questionResults.filter((r) => r.outcome === "partial").length;
  const incorrect = questionResults.filter((r) => r.outcome === "incorrect").length;
  const unattempted = questionResults.filter((r) => r.outcome === "unattempted").length;
  const pendingKey = questionResults.filter((r) => r.outcome === "pending_key").length;
  const gradedAttempts = correct + partial + incorrect;
  const accuracy = gradedAttempts > 0 ? Math.round(((correct + partial * 0.5) / gradedAttempts) * 100) : 0;

  return {
    id: existingAttemptId ?? `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    paperId: paper.id,
    paperTitle: paper.title,
    pattern: paper.pattern,
    candidateName: candidateName || "Candidate",
    submittedAt: new Date().toISOString(),
    durationMinutes: paper.durationMinutes,
    timeTakenSeconds,
    totalScore,
    maxScore,
    accuracy,
    totalQuestions: paper.questions.length,
    attempted: correct + partial + incorrect + pendingKey,
    correct,
    partial,
    incorrect,
    unattempted,
    pendingKey,
    subjectSummaries: orderedSubjects,
    answers,
    questionResults,
  };
}

export function buildPaperFromExtractedBatches(params: {
  title: string;
  pattern: ExamPattern;
  durationMinutes: number;
  sourceFileName: string;
  totalPages: number;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  batches: ExtractedPageBatchResult[];
  diagramUrls: Map<string, string>;
  questionCropUrls: Map<string, string>;
}): ExamPaper {
  const rawQuestions = params.batches.flatMap((b) => b.questions ?? []);
  const rawKeys = params.batches.flatMap((b) => b.answerKeys ?? []);

  // Deduplicate questions by subject + questionNumber + text fingerprint
  const seen = new Map<string, ExtractedPageBatchResult["questions"][number]>();
  for (const q of rawQuestions) {
    const subj = (["Physics", "Chemistry", "Mathematics"].includes(q.subject)
      ? q.subject
      : "Physics") as SubjectName;
    const key = `${subj}::${q.questionNumber}`;
    if (!seen.has(key)) {
      seen.set(key, { ...q, subject: subj });
    } else {
      const existing = seen.get(key)!;
      // Prefer the more complete extraction
      if ((q.options?.length ?? 0) > (existing.options?.length ?? 0) || q.text.length > existing.text.length) {
        seen.set(key, { ...q, subject: subj });
      }
    }
  }

  // Group into clean sections per subject
  const sectionMap = new Map<string, ExamSection>();
  const questions: ExamQuestion[] = [];

  const sortedRaw = Array.from(seen.values()).sort((a, b) => {
    const sIdxA = SUBJECT_ORDER.indexOf(a.subject);
    const sIdxB = SUBJECT_ORDER.indexOf(b.subject);
    if (sIdxA !== sIdxB) return sIdxA - sIdxB;
    return a.questionNumber - b.questionNumber;
  });

  // Index answer keys for matching
  const keyBySubjNum = new Map<string, { correctOptions?: string[]; numericalAnswer?: string }>();
  const keyByNum = new Map<number, { correctOptions?: string[]; numericalAnswer?: string }>();
  for (const k of rawKeys) {
    if (k.subject) {
      keyBySubjNum.set(`${k.subject}::${k.questionNumber}`, k);
    }
    if (!keyByNum.has(k.questionNumber)) {
      keyByNum.set(k.questionNumber, k);
    }
  }

  for (let i = 0; i < sortedRaw.length; i++) {
    const q = sortedRaw[i];
    const cleanType: QuestionType = q.type || "single_correct";

    let rawSectionLabel = (q.sectionName || "").trim();
    if (!rawSectionLabel) {
      if (params.pattern === "mains") {
        rawSectionLabel = cleanType === "numerical" ? "Section B" : "Section A";
      } else {
        rawSectionLabel =
          cleanType === "multiple_correct"
            ? "Section 2 (One or More Correct)"
            : cleanType === "numerical"
            ? "Section 3 (Numerical)"
            : cleanType === "matrix_match"
            ? "Section 4 (Matrix Match)"
            : cleanType === "paragraph"
            ? "Section 5 (Paragraph)"
            : "Section 1 (Single Correct)";
      }
    }

    const sectionKey = `${q.subject}::${rawSectionLabel.toLowerCase()}`;
    let section = sectionMap.get(sectionKey);
    if (!section) {
      const def = getDefaultMarking(params.pattern, cleanType);
      const marking: MarkingScheme = {
        correct: q.marksCorrect && q.marksCorrect > 0 ? q.marksCorrect : def.correct,
        incorrect:
          typeof q.marksIncorrect === "number" && q.marksIncorrect >= 0
            ? q.marksIncorrect
            : def.incorrect,
        unattempted: 0,
        partialMarking:
          cleanType === "multiple_correct"
            ? typeof q.partialMarking === "boolean"
              ? q.partialMarking
              : def.partialMarking
            : false,
        numericalTolerance: 0.01,
      };
      const shortMatch = rawSectionLabel.match(/^(Section|Sec|Part)\s*[A-Z0-9]+/i);
      section = {
        id: `sec-${q.subject.toLowerCase()}-${sectionMap.size + 1}`,
        subject: q.subject,
        name: `${q.subject} ${rawSectionLabel}`.trim(),
        shortName: shortMatch ? shortMatch[0] : rawSectionLabel.slice(0, 12),
        type: cleanType,
        marking,
      };
      sectionMap.set(sectionKey, section);
    }

    const matchKey =
      keyBySubjNum.get(`${q.subject}::${q.questionNumber}`) ?? keyByNum.get(q.questionNumber);

    const cropMapKey = `${q.pageNumber}::${q.questionNumber}`;
    const qId = `q-${q.subject.toLowerCase()}-${q.questionNumber}-${i}`;

    const options =
      cleanType === "numerical"
        ? undefined
        : (q.options ?? []).map((opt, idx) => ({
            label: (opt.label || String.fromCharCode(65 + idx)).toUpperCase().replace(/[^A-D]/g, "") || String.fromCharCode(65 + idx),
            text: opt.text || "",
          }));

    questions.push({
      id: qId,
      questionNumber: q.questionNumber,
      subject: q.subject,
      sectionId: section.id,
      type: cleanType,
      text: q.text || "",
      passage: q.passage || undefined,
      passageTitle: q.passageTitle || undefined,
      options,
      matrixColumns: q.matrixColumns?.list1?.length ? q.matrixColumns : undefined,
      correctOptions:
        q.correctOptions?.length
          ? q.correctOptions.map((c) => c.toUpperCase().trim())
          : matchKey?.correctOptions?.map((c) => c.toUpperCase().trim()),
      numericalAnswer: q.numericalAnswer?.trim() || matchKey?.numericalAnswer?.trim(),
      diagramBox: q.hasDiagram && q.diagramBox ? { ...q.diagramBox, pageNumber: q.pageNumber } : null,
      diagramUrl: params.diagramUrls.get(cropMapKey),
      questionBox: q.questionBox ? { ...q.questionBox, pageNumber: q.pageNumber } : null,
      questionCropUrl: params.questionCropUrls.get(cropMapKey),
      sourcePage: q.pageNumber,
    });
  }

  // Order sections by Subject Order then insertion order
  const sections = Array.from(sectionMap.values()).sort((a, b) => {
    const idxA = SUBJECT_ORDER.indexOf(a.subject);
    const idxB = SUBJECT_ORDER.indexOf(b.subject);
    if (idxA !== idxB) return idxA - idxB;
    return a.name.localeCompare(b.name);
  });

  return {
    id: `paper-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: params.title || `${params.pattern === "mains" ? "JEE Main" : "JEE Advanced"} Mock Test`,
    pattern: params.pattern,
    durationMinutes: params.durationMinutes,
    createdAt: new Date().toISOString(),
    sourceFileName: params.sourceFileName,
    totalPages: params.totalPages,
    originalSizeBytes: params.originalSizeBytes,
    compressedSizeBytes: params.compressedSizeBytes,
    sections,
    questions,
  };
}

export function applyAnswerKeysToPaper(
  paper: ExamPaper,
  entries: Array<{
    questionNumber: number;
    subject?: SubjectName;
    correctOptions?: string[];
    numericalAnswer?: string;
  }>
): { updatedPaper: ExamPaper; matchedCount: number } {
  let matchedCount = 0;
  const updatedQuestions = paper.questions.map((q) => {
    const exact = entries.find(
      (e) =>
        e.questionNumber === q.questionNumber &&
        (!e.subject || e.subject === q.subject)
    );
    if (!exact) return q;
    if (q.type === "numerical" && exact.numericalAnswer) {
      matchedCount += 1;
      return { ...q, numericalAnswer: String(exact.numericalAnswer).trim() };
    }
    if (q.type !== "numerical" && exact.correctOptions?.length) {
      matchedCount += 1;
      return {
        ...q,
        correctOptions: exact.correctOptions.map((c) => c.toUpperCase().replace(/[^A-D]/g, "")).filter(Boolean),
      };
    }
    return q;
  });

  return {
    updatedPaper: { ...paper, questions: updatedQuestions },
    matchedCount,
  };
}
