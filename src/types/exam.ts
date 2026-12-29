export type ExamPattern = 'mains' | 'advanced';

export type SubjectName = 'Physics' | 'Chemistry' | 'Mathematics';

export type QuestionType =
  | 'single_correct'
  | 'multiple_correct'
  | 'numerical'
  | 'matrix_match'
  | 'paragraph';

export type QuestionStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_review'
  | 'answered_marked';

export interface BoundingBox {
  pageNumber: number; // 1-indexed
  ymin: number; // 0..1000
  xmin: number; // 0..1000
  ymax: number; // 0..1000
  xmax: number; // 0..1000
}

export interface MarkingScheme {
  correct: number;
  incorrect: number;
  unattempted: number;
  partialMarking?: boolean; // Authentic JEE Advanced partial marking for multiple_correct
  partialPerCorrect?: number;
  numericalTolerance?: number;
}

export interface QuestionOption {
  label: string; // 'A', 'B', 'C', 'D'
  text: string;  // Markdown/LaTeX string
}

export interface ExamQuestion {
  id: string;
  questionNumber: number;
  subject: SubjectName;
  sectionId: string;
  type: QuestionType;
  text: string; // Question stem with LaTeX ($...$, $$...$$)
  passage?: string; // Shared comprehension passage for paragraph questions
  passageTitle?: string;
  options?: QuestionOption[];
  correctOptions?: string[]; // e.g., ['A'] or ['A', 'C']
  numericalAnswer?: string; // e.g., '42' or '3.14'
  marking?: MarkingScheme; // Optional per-question override
  diagramBox?: BoundingBox | null;
  diagramUrl?: string; // Cropped dataURL from PDF canvas
  questionBox?: BoundingBox | null;
  questionCropUrl?: string; // Full question region crop for instant visual verification
  sourcePage?: number;
  matrixColumns?: {
    list1Label: string;
    list2Label: string;
    list1: string[];
    list2: string[];
  };
  explanation?: string;
  isSample?: boolean;
}

export interface ExamSection {
  id: string;
  subject: SubjectName;
  name: string; // e.g., 'Section A' or 'Section 1 (One or More Correct)'
  shortName: string; // e.g., 'Sec A' or 'Sec 1'
  type: QuestionType;
  marking: MarkingScheme;
  instructions?: string;
  attemptLimit?: number; // e.g., optional limit if a legacy paper has attempt 5 of 10
}

export interface ExamPaper {
  id: string;
  title: string;
  pattern: ExamPattern;
  durationMinutes: number;
  createdAt: string;
  sourceFileName?: string;
  totalPages?: number;
  originalSizeBytes?: number;
  compressedSizeBytes?: number;
  sections: ExamSection[];
  questions: ExamQuestion[];
  isSample?: boolean;
  defaultCandidateName?: string;
  paperLabel?: string; // e.g. "Paper 1" / "Shift 1"
}

export interface UserAnswer {
  selectedOptions?: string[]; // ['A'] or ['A', 'C']
  numericalValue?: string;
  status: QuestionStatus;
  timeSpentSeconds: number;
  visitedAt?: number;
}

export interface ActiveExamSession {
  paperId: string;
  candidateName: string;
  rollNumber: string;
  startedAt: number;
  remainingSeconds: number;
  currentSectionId: string;
  currentQuestionId: string;
  answers: Record<string, UserAnswer>;
  language: 'English';
  fontScale: number;
}

export interface QuestionEvalResult {
  questionId: string;
  questionNumber: number;
  subject: SubjectName;
  sectionId: string;
  type: QuestionType;
  outcome: 'correct' | 'partial' | 'incorrect' | 'unattempted' | 'pending_key';
  marksAwarded: number;
  maxMarks: number;
  timeSpentSeconds: number;
  userDisplay: string;
  correctDisplay: string;
}

export interface SubjectScoreSummary {
  subject: SubjectName;
  totalQuestions: number;
  attempted: number;
  correct: number;
  partial: number;
  incorrect: number;
  unattempted: number;
  pendingKey: number;
  score: number;
  maxScore: number;
  timeSpentSeconds: number;
}

export interface AttemptRecord {
  id: string;
  paperId: string;
  paperTitle: string;
  pattern: ExamPattern;
  candidateName: string;
  submittedAt: string;
  durationMinutes: number;
  timeTakenSeconds: number;
  totalScore: number;
  maxScore: number;
  accuracy: number;
  totalQuestions: number;
  attempted: number;
  correct: number;
  partial: number;
  incorrect: number;
  unattempted: number;
  pendingKey: number;
  subjectSummaries: SubjectScoreSummary[];
  answers: Record<string, UserAnswer>;
  questionResults: QuestionEvalResult[];
}

export type WallpaperId = 'alpine' | 'coastal' | 'obsidian' | 'dunes';
export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentId = 'blue' | 'slate' | 'emerald' | 'amber';

export interface ThemeSettings {
  mode: ThemeMode;
  wallpaper: WallpaperId;
  accent: AccentId;
  glassBlur: number; // 10..40
  soundCue: boolean;
}

export interface PdfCompressionSummary {
  fileName: string;
  pageCount: number;
  originalBytes: number;
  compressedBytes: number;
  dpiScale: number;
  jpegQuality: number;
  selectedPages: number[];
  withinOperationalRange: boolean;
}

export interface ExtractedPageBatchResult {
  questions: Array<{
    questionNumber: number;
    subject: SubjectName;
    sectionName?: string;
    type: QuestionType;
    text: string;
    passage?: string;
    passageTitle?: string;
    options?: QuestionOption[];
    correctOptions?: string[];
    numericalAnswer?: string;
    marksCorrect?: number;
    marksIncorrect?: number;
    partialMarking?: boolean;
    hasDiagram?: boolean;
    diagramBox?: {
      ymin: number;
      xmin: number;
      ymax: number;
      xmax: number;
    } | null;
    questionBox?: {
      ymin: number;
      xmin: number;
      ymax: number;
      xmax: number;
    } | null;
    pageNumber: number;
    matrixColumns?: {
      list1Label: string;
      list2Label: string;
      list1: string[];
      list2: string[];
    };
  }>;
  answerKeys: Array<{
    questionNumber: number;
    subject?: SubjectName;
    correctOptions?: string[];
    numericalAnswer?: string;
  }>;
  detectedPaperTitle?: string;
  detectedDurationMinutes?: number;
}

export type AppView = 'home' | 'extracting' | 'review' | 'instructions' | 'exam' | 'results';
