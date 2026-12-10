import type React from 'react';
import type {
  DailyPlanResponse,
  ReportResponse,
  StudyMode,
  User,
  WordbookInfo,
} from '../../types';

export interface DayActivityPoint {
  label: string;
  newWords: number;
  reviewed: number;
  wrong: number;
}

export interface ParadigmDashboardProps {
  user: User;
  plan: DailyPlanResponse | null;
  report: ReportResponse | null;
  wordbooks: WordbookInfo[];
  activeBook: WordbookInfo | null;
  activeUnit: string;
  featuredBooks: WordbookInfo[];
  last7: DayActivityPoint[];
  maxDayVal: number;
  nextStepIdx: number;
  examDays: number;
  quickSearch: string;
  onQuickSearchChange: (v: string) => void;
  onQuickSearchSubmit: (e: React.FormEvent) => void;
  onOpenLibrary: () => void;
  onStartStudy: (mode: StudyMode, bookId: string, unitName?: string) => void;
  onChangeBook: (bookId: string) => void;
  onOpenTab: (tab: 'plan' | 'review' | 'wordbook' | 'wrongbook') => void;
  onOpenPortal: () => void;
  onQuickToggleStyle: () => void;
  onQuickToggleMode: () => void;
  onQuickToggleAccent: () => void;
}
