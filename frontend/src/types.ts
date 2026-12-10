export type ThemeStyle =
  | 'neumorphism'
  | 'liquid-glass'
  | 'flat'
  | 'geometric'
  | 'editorial'
  | 'arch-deck'
  | 'tokyo-tdc'
  | 'dumbar-poster'
  | 'song-celadon'
  | 'cinema-monograph'
  | 'livepaper-dot'
  | 'endfield-protocol';
export type ThemeMode = 'dark' | 'light';
export type AnimIntensity = 'off' | 'subtle' | 'rich';
export type AccentType = 'us' | 'uk';
export type BackendMode = 'server' | 'standalone';

export type NavTab =
  | 'dashboard'
  | 'plan'
  | 'review'
  | 'wordbook'
  | 'wrongbook'
  | 'game'
  | 'student-portal';

export type PortalSection =
  | 'profile'
  | 'appearance'
  | 'report'
  | 'wordbooks'
  | 'security';

export type StudyMode =
  | 'recognize_learn'
  | 'recognize_test'
  | 'dictation_learn'
  | 'dictation_test'
  | 'spelling_learn'
  | 'spelling_test'
  | 'ebbinghaus_review'
  | 'wrongbook_drill';

export interface User {
  id: number;
  username: string;
  display_name: string;
  student_code: string;
  bio: string;
  avatar: string;
  role: string;
  coins: number;
  streak_days: number;
  last_study_date: string | null;
  daily_goal: number;
  active_book_id: string;
  accent: AccentType;
  theme_style: ThemeStyle;
  theme_mode: ThemeMode;
  gradient_preset: string;
  custom_bg: string;
  bg_blur: number;
  exam_name: string;
  exam_date: string;
  anim_speed: number;
  anim_intensity: AnimIntensity;
  anim_specular: boolean;
  anim_ambient: boolean;
  font_family: string;
  share_lexeme_memory?: boolean;
  created_at: string;
}

export interface LocalAccountSummary {
  id: number;
  username: string;
  display_name: string;
  student_code?: string;
  avatar?: string;
  role: string;
  coins: number;
  streak_days: number;
  active_book_id: string;
}

export interface WordMeaning {
  pos: string;
  def: string;
}

export interface WordSentence {
  en: string;
  cn: string;
}

export interface WordPhrase {
  en: string;
  cn: string;
}

export interface WordProgress {
  status: 'new' | 'learning' | 'review' | 'mastered';
  stage: number;
  stage_label: string;
  interval_days: number;
  next_review_at: string | null;
  last_reviewed_at: string | null;
  correct_count: number;
  wrong_count: number;
  consecutive_correct: number;
  in_wrongbook: boolean;
  last_wrong_at: string | null;
  wrong_reason: string;
  note: string;
  shared_from_other_book?: boolean;
}

export interface QuizOption {
  text: string;
  is_correct: boolean;
  word: string;
}

export interface WordItem {
  id: number;
  book_id: string;
  word: string;
  syllables: string;
  phonetic_us: string;
  phonetic_uk: string;
  summary: string;
  meanings: WordMeaning[];
  sentences: WordSentence[];
  phrases: WordPhrase[];
  synonyms: string[];
  tags: string[];
  unit_name: string;
  order_index: number;
  book_name?: string;
  progress: WordProgress;
  options?: QuizOption[];
}

export interface WordbookInfo {
  id: string;
  name: string;
  category: string;
  level: string;
  description: string;
  source_file: string;
  is_builtin: number;
  is_enabled: number;
  total_words: number;
  created_at: string;
  learned_count?: number;
  mastered_count?: number;
  wrong_count?: number;
}

export interface UnitStepStatus {
  step_type: StudyMode;
  title: string;
  subtitle: string;
  is_test: boolean;
  pass_score: number;
  status: 'pending' | 'in_progress' | 'passed';
  best_score: number;
  attempts: number;
  word_count: number;
}

export interface UnitSummary {
  unit_name: string;
  word_count: number;
  passed_steps: number;
  total_steps: number;
  steps: Record<string, { status: string; best_score: number }>;
}

export interface DailyPlanResponse {
  date: string;
  book: WordbookInfo | null;
  unit: { unit_name: string; word_count: number } | null;
  steps: UnitStepStatus[];
  completed_steps: number;
  total_steps: number;
  remaining_units: number;
  due_review_count: number;
  wrongbook_count: number;
  total_learned: number;
  today: {
    new_words: number;
    reviewed_words: number;
    wrong_words: number;
    correct_answers: number;
    total_answers: number;
    study_seconds: number;
    coins_earned: number;
  };
}

export interface StudySessionResponse {
  mode: StudyMode;
  book_id: string;
  unit_name: string | null;
  total: number;
  words: WordItem[];
}

export interface AnswerResponse {
  status: string;
  coins: number;
  coin_delta: number;
  schedule: {
    status: string;
    stage: number;
    stage_label: string;
    interval_days: number;
    next_review_at: string;
    in_wrongbook: boolean;
    schedule_hint: string;
    should_requeue_in_session: boolean;
  };
}

export interface ReviewSummaryResponse {
  due_now: number;
  due_wrong: number;
  due_familiar: number;
  wrongbook_total: number;
  forecast: { day: string; label: string; count: number }[];
  stages: { stage: number; label: string; count: number }[];
}

export interface ReportResponse {
  user: User;
  overview: {
    total_learned: number;
    mastered: number;
    in_review: number;
    in_learning: number;
    wrongbook: number;
    accuracy: number;
    total_answers: number;
    total_study_minutes: number;
    passed_steps: number;
    share_lexeme_memory?: boolean;
    unique_lexemes_learned?: number;
    cross_book_mapped_entries?: number;
  };
  daily_logs: {
    study_date: string;
    new_words: number;
    reviewed_words: number;
    wrong_words: number;
    correct_answers: number;
    total_answers: number;
    study_seconds: number;
    coins_earned: number;
  }[];
  books: {
    id: string;
    name: string;
    category: string;
    total_words: number;
    learned: number;
    mastered: number;
    wrong: number;
  }[];
  stages: { stage: number; label: string; count: number }[];
}

export type LexemeRelType = 'derivative' | 'synonym' | 'phrase' | 'confusable';

export interface LexemeNodeProgress {
  status: 'new' | 'learning' | 'review' | 'mastered';
  stage: number;
  stage_label: string;
  in_wrongbook: boolean;
  correct_count: number;
  wrong_count: number;
}

export interface LexemeGraphNode {
  word: string;
  word_lower: string;
  word_id: number | null;
  rel_type: LexemeRelType;
  rel_label: string;
  weight: number;
  pos: string;
  summary: string;
  phonetic_us: string;
  phonetic_uk: string;
  in_db: boolean;
  can_pivot: boolean;
  book_count: number;
  meta: Record<string, unknown>;
  progress: LexemeNodeProgress;
}

export interface LexemeGraphResponse {
  center: {
    word: string;
    word_lower: string;
    word_id: number | null;
    syllables: string;
    phonetic_us: string;
    phonetic_uk: string;
    summary: string;
    meanings: WordMeaning[];
    etymology: string;
    in_db: boolean;
    book_count: number;
    books: {
      word_id: number;
      book_id: string;
      book_name: string;
      category: string;
      unit_name: string;
      summary: string;
    }[];
    progress: LexemeNodeProgress;
  };
  nodes: LexemeGraphNode[];
  counts: Record<LexemeRelType, number>;
  total_edges: number;
}

export interface LexemeSearchItem {
  word: string;
  word_lower: string;
  summary: string;
  book_count: number;
  edge_count: number;
  status: 'new' | 'learning' | 'review' | 'mastered';
  in_wrongbook: boolean;
}

export interface LexemeHubResponse {
  stats: {
    total_edges: number;
    total_etymologies: number;
  };
  recent_focus: {
    word: string;
    word_lower: string;
    summary: string;
    status: string;
    in_wrongbook: boolean;
    edge_count: number;
  }[];
  showcase: {
    word: string;
    word_lower: string;
    summary: string;
    book_count: number;
    edge_count: number;
  }[];
}

export interface DiagnosticsResponse {
  data_source: {
    event_count: number;
    progress_count: number;
    breakdown_source: 'events' | 'progress_hybrid' | 'progress';
    has_rich_telemetry: boolean;
  };
  mode_breakdown: {
    mode: 'recognize' | 'dictation' | 'spelling';
    label: string;
    total: number;
    correct: number;
    wrong: number;
    accuracy: number | null;
    avg_seconds: number | null;
  }[];
  recognize_vs_spell_gap: {
    recognize_accuracy: number | null;
    write_accuracy: number | null;
    gap_pct: number | null;
    gap_ratio_pct: number;
    gap_word_count: number;
    words: {
      word_id: number | null;
      word: string;
      word_lower: string;
      summary: string;
      recognize_ok: number;
      spell_fail: number;
    }[];
  };
  listen_vs_write_gap: {
    dictation_accuracy: number | null;
    spelling_accuracy: number | null;
    gap_word_count: number;
    words: {
      word_id: number | null;
      word: string;
      word_lower: string;
      summary: string;
      dictation_ok: number;
      spelling_fail: number;
      reason: string;
    }[];
  };
  pos_error_rates: {
    pos: string;
    label: string;
    total: number;
    wrong: number;
    error_rate: number;
  }[];
  length_error_rates: {
    bucket: string;
    label: string;
    total: number;
    wrong: number;
    error_rate: number;
  }[];
  spelling_error_patterns: {
    tag: string;
    label: string;
    tip: string;
    count: number;
    share_pct: number;
    examples: { word: string; typed: string }[];
  }[];
  daily_efficiency: {
    days: {
      study_date: string;
      minutes: number;
      is_estimated_time: boolean;
      words_processed: number;
      accuracy: number;
      retention_gain: number;
      words_per_10min: number;
    }[];
    avg_words_per_10min: number;
    best_day: {
      study_date: string;
      minutes: number;
      words_processed: number;
      retention_gain: number;
      words_per_10min: number;
    } | null;
  };
  workload_forecast: {
    d7: { day: string; label: string; direct: number; projected: number; total: number; wrong: number }[];
    d30: { day: string; label: string; direct: number; projected: number; total: number; cumulative: number }[];
    d90: { week_label: string; range_label: string; direct: number; projected: number; total: number }[];
    summary: {
      total_7d: number;
      total_30d: number;
      total_90d: number;
      peak_7d_day: string;
      peak_7d_count: number;
      peak_30d_day: string;
      peak_30d_count: number;
      recommended_daily_new: number;
    };
  };
  insights: {
    level: 'warn' | 'tip' | 'good';
    title: string;
    detail: string;
    metric: string;
  }[];
}

export type GameZone = 'active_book' | 'wrongbook' | 'confusable' | 'all_books';
export type GameArchetypeId = 'decoder' | 'overclock' | 'acoustic';
export type GameNodeType = 'combat' | 'elite' | 'event' | 'supply' | 'boss';

export interface GameQuizOption extends QuizOption {
  is_confusable?: boolean;
}

export interface GameWordItem extends WordItem {
  etymology: string;
  graph_hints: { type: string; word: string; hint: string }[];
  options: GameQuizOption[];
  elite_options: GameQuizOption[];
  has_confusable_trap: boolean;
}

export interface GameBossPhase {
  name: string;
  mode: 'recognize' | 'dictation' | 'spelling';
  hp_ratio: number;
}

export interface GameBossMeta {
  sector: number;
  code: string;
  name: string;
  title: string;
  hp: number;
  shield: number;
  phases: GameBossPhase[];
  lore: string;
}

export interface GameMapNode {
  id: string;
  col: number;
  row: number;
  type: GameNodeType;
  code: string;
  title: string;
  subtitle: string;
  battle_mode: 'recognize' | 'dictation' | 'spelling' | 'mixed' | 'boss' | 'none';
  enemy_name: string;
  enemy_hp: number;
  enemy_shield: number;
  reward_credits: number;
  next_ids: string[];
  words: GameWordItem[];
  boss?: GameBossMeta;
}

export interface GameSector {
  sector: number;
  name: string;
  code: string;
  nodes: GameMapNode[];
}

export interface GameRunStartResponse {
  run_id: string;
  zone: GameZone;
  archetype: GameArchetypeId;
  book_id: string;
  book_name: string;
  total_word_pool: number;
  sectors: GameSector[];
}

export interface GameRunRecord {
  id: number;
  zone: string;
  archetype: string;
  victory: boolean;
  sectors_cleared: number;
  score: number;
  max_combo: number;
  words_defeated: number;
  words_missed: number;
  coins_earned: number;
  relics: string[];
  duration_seconds: number;
  created_at: string;
}

export interface GameStatsResponse {
  total_runs: number;
  victories: number;
  best_score: number;
  best_combo: number;
  total_words_defeated: number;
  unlocked_relics: string[];
  recent_runs: GameRunRecord[];
}
