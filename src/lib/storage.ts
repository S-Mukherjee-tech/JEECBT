import type {
  ActiveExamSession,
  AttemptRecord,
  ExamPaper,
  ThemeSettings,
} from "../types/exam";
import { DEFAULT_THEME, WALLPAPERS } from "./defaults";

const KEYS = {
  papers: "parikshacbt_papers_v1",
  attempts: "parikshacbt_attempts_v1",
  session: "parikshacbt_active_session_v1",
  theme: "parikshacbt_theme_v1",
};

export function loadThemeSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(KEYS.theme);
    if (!raw) return DEFAULT_THEME;
    const merged = { ...DEFAULT_THEME, ...(JSON.parse(raw) as Partial<ThemeSettings>) };
    const validWallpaper = WALLPAPERS.some((w) => w.id === merged.wallpaper);
    return validWallpaper ? merged : { ...merged, wallpaper: DEFAULT_THEME.wallpaper };
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveThemeSettings(settings: ThemeSettings): void {
  try {
    localStorage.setItem(KEYS.theme, JSON.stringify(settings));
  } catch {
    // Ignore storage errors for preference writes
  }
}

export function loadSavedPapers(): ExamPaper[] {
  try {
    const raw = localStorage.getItem(KEYS.papers);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExamPaper[]) : [];
  } catch {
    return [];
  }
}

export function savePaperList(papers: ExamPaper[]): boolean {
  // Never persist sample papers into localStorage unnecessarily
  const userPapers = papers.filter((p) => !p.isSample);
  try {
    localStorage.setItem(KEYS.papers, JSON.stringify(userPapers));
    return true;
  } catch {
    // Fallback: strip heavy questionCropUrl snapshots while keeping text + diagramUrl
    try {
      const compact = userPapers.map((p) => ({
        ...p,
        questions: p.questions.map((q) => ({ ...q, questionCropUrl: undefined })),
      }));
      localStorage.setItem(KEYS.papers, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function upsertSavedPaper(paper: ExamPaper): ExamPaper[] {
  if (paper.isSample) return loadSavedPapers();
  const list = loadSavedPapers().filter((p) => p.id !== paper.id);
  const next = [paper, ...list].slice(0, 12);
  savePaperList(next);
  return next;
}

export function deleteSavedPaper(paperId: string): ExamPaper[] {
  const next = loadSavedPapers().filter((p) => p.id !== paperId);
  savePaperList(next);
  return next;
}

export function loadAttempts(): AttemptRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.attempts);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AttemptRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveAttempt(attempt: AttemptRecord): AttemptRecord[] {
  const list = loadAttempts().filter((a) => a.id !== attempt.id);
  const next = [attempt, ...list].slice(0, 30);
  try {
    localStorage.setItem(KEYS.attempts, JSON.stringify(next));
  } catch {
    // Keep UI functional even if quota reached
  }
  return next;
}

export function loadActiveSession(): ActiveExamSession | null {
  try {
    const raw = localStorage.getItem(KEYS.session);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveExamSession;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveExamSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(KEYS.session);
    } else {
      localStorage.setItem(KEYS.session, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAllStudyData(): void {
  try {
    localStorage.removeItem(KEYS.papers);
    localStorage.removeItem(KEYS.attempts);
    localStorage.removeItem(KEYS.session);
  } catch {
    // Ignore storage removal errors
  }
}
