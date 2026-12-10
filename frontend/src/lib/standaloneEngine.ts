/**
 * Astra Vocabulary System - Pure Browser Standalone Engine
 * Automatically activates when hosted statically (e.g. GitHub Pages without FastAPI server).
 * Loads built-in wordbooks directly from ./wordbooks/*.json and stores per-account
 * progress, Ebbinghaus schedules, wrongbooks, and custom imports in browser localStorage.
 */

import type {
  AccentType,
  AnimIntensity,
  AnswerResponse,
  DailyPlanResponse,
  DiagnosticsResponse,
  GameArchetypeId,
  GameMapNode,
  GameRunRecord,
  GameRunStartResponse,
  GameSector,
  GameStatsResponse,
  GameWordItem,
  GameZone,
  LexemeGraphNode,
  LexemeGraphResponse,
  LexemeHubResponse,
  LexemeNodeProgress,
  LexemeSearchItem,
  LocalAccountSummary,
  ReportResponse,
  ReviewSummaryResponse,
  StudyMode,
  StudySessionResponse,
  ThemeMode,
  ThemeStyle,
  UnitSummary,
  User,
  WordItem,
  WordProgress,
  WordbookInfo,
} from '../types';
import { idbGet, idbSet } from './idbStore';

const STORAGE_KEY = 'astra_standalone_db_v1';
const STANDARD_CURVE = [0.02, 1, 3, 7, 15, 30, 60];
const FAMILIAR_CURVE = [0.02, 1, 4, 10, 21, 45, 90];
const STAGE_LABELS: Record<number, string> = {
  0: '错词回炉',
  1: '短期巩固 (1天)',
  2: '熟词巩固 (3~5天)',
  3: '中期记忆 (7~10天)',
  4: '长期记忆 (15~21天)',
  5: '深度固化 (30~45天)',
  6: '完全掌握',
};

const STEP_DEFS = [
  { type: 'recognize_learn' as StudyMode, title: '智能认词', subtitle: '新课学习', is_test: false, pass_score: 0 },
  { type: 'recognize_test' as StudyMode, title: '智能认词', subtitle: '单元闯关 (90分)', is_test: true, pass_score: 90 },
  { type: 'dictation_learn' as StudyMode, title: '智能听写', subtitle: '新课学习', is_test: false, pass_score: 0 },
  { type: 'dictation_test' as StudyMode, title: '智能听写', subtitle: '单元闯关 (90分)', is_test: true, pass_score: 90 },
  { type: 'spelling_learn' as StudyMode, title: '智能默写', subtitle: '新课学习', is_test: false, pass_score: 0 },
  { type: 'spelling_test' as StudyMode, title: '智能默写', subtitle: '单元闯关 (90分)', is_test: true, pass_score: 90 },
];

interface StoredUser extends User {
  password: string;
}

interface StandaloneAnswerEvent {
  user_id: number;
  word_id: number;
  book_id: string;
  word_lower: string;
  mode: string;
  sub_mode: string;
  outcome: string;
  typed_input: string;
  error_tags: string[];
  duration_ms: number;
  created_at: string;
}

interface StandaloneDB {
  users: StoredUser[];
  progress: Record<string, WordProgress & { book_id: string; word_id: number }>; // key: `${uid}:${wid}`
  steps: Record<string, { status: 'pending' | 'in_progress' | 'passed'; best_score: number; attempts: number }>; // `${uid}:${book}:${unit}:${step}`
  logs: Record<string, { study_date: string; new_words: number; reviewed_words: number; wrong_words: number; correct_answers: number; total_answers: number; study_seconds: number; coins_earned: number }>; // `${uid}:${date}`
  customBooks: { meta: WordbookInfo; words: WordItem[] }[];
  lexemeProgress?: Record<string, WordProgress & { word_lower: string; last_book_id: string }>;
  answerEvents?: StandaloneAnswerEvent[];
}

interface ManifestItem {
  id: string;
  name: string;
  category: string;
  level: string;
  description: string;
  file: string;
  totalWords: number;
  unitCount: number;
}

const bookCache: Record<string, { meta: WordbookInfo; words: WordItem[] }> = {};
let manifestCache: ManifestItem[] | null = null;
const wordIndexById: Record<number, WordItem> = {};

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function stableWordId(bookId: string, idx: number): number {
  let h = 0;
  for (let i = 0; i < bookId.length; i++) h = (h * 31 + bookId.charCodeAt(i)) % 90000;
  return (h + 1) * 100000 + idx + 1;
}

function defaultProgress(): WordProgress {
  return {
    status: 'new',
    stage: 0,
    stage_label: '未学习',
    interval_days: 0,
    next_review_at: null,
    last_reviewed_at: null,
    correct_count: 0,
    wrong_count: 0,
    consecutive_correct: 0,
    in_wrongbook: false,
    last_wrong_at: null,
    wrong_reason: '',
    note: '',
  };
}

let dbMemCache: StandaloneDB | null = null;
let storageInitialized = false;
let flushTimer: number | null = null;

function createInitialDB(): StandaloneDB {
  return {
    users: [
      {
        id: 1,
        username: 'astra',
        display_name: 'Astra 学员',
        student_code: 'ASTRA-001',
        bio: '高考 & 雅思词汇精进计划',
        avatar: 'preset:peach',
        password: 'astra123',
        role: 'admin',
        coins: 50,
        streak_days: 0,
        last_study_date: null,
        daily_goal: 20,
        active_book_id: 'gaokao-4600',
        accent: 'us',
        theme_style: 'liquid-glass',
        theme_mode: 'light',
        gradient_preset: 'peach-lavender',
        custom_bg: '',
        bg_blur: 18,
        exam_name: '目标考试倒计时',
        exam_date: '2027-06-07',
        anim_speed: 1.0,
        anim_intensity: 'subtle',
        anim_specular: true,
        anim_ambient: true,
        font_family: 'plus-jakarta-sans',
        share_lexeme_memory: true,
        created_at: new Date().toISOString(),
      },
    ],
    progress: {},
    lexemeProgress: {},
    steps: {},
    logs: {},
    customBooks: [],
    answerEvents: [],
  };
}

function flushToStorageNow(db: StandaloneDB): void {
  void idbSet(STORAGE_KEY, db).then((ok) => {
    if (!ok) {
      // Graceful fallback ONLY if IndexedDB is disabled (e.g., restricted private iframe)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      } catch {
        // ignore quota errors
      }
    }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (dbMemCache) {
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
        flushTimer = null;
      }
      flushToStorageNow(dbMemCache);
    }
  });
}

/**
 * Hydrate standalone DB from IndexedDB (auto-migrating any legacy localStorage payload losslessly).
 */
async function initStandaloneStorage(): Promise<void> {
  if (storageInitialized && dbMemCache) return;
  storageInitialized = true;

  // 1. Try IndexedDB first (high capacity, async, non-blocking)
  const fromIdb = await idbGet<StandaloneDB>(STORAGE_KEY);
  if (fromIdb && Array.isArray(fromIdb.users)) {
    dbMemCache = fromIdb;
    return;
  }

  // 2. Seamless one-time migration from legacy localStorage['astra_standalone_db_v1']
  try {
    const legacyRaw = localStorage.getItem(STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as StandaloneDB;
      if (parsed && Array.isArray(parsed.users)) {
        dbMemCache = parsed;
        const migrated = await idbSet(STORAGE_KEY, parsed);
        if (migrated) {
          localStorage.removeItem(STORAGE_KEY);
        }
        return;
      }
    }
  } catch {
    // ignore malformed legacy JSON
  }

  // 3. Fresh install seed
  const fresh = createInitialDB();
  dbMemCache = fresh;
  await idbSet(STORAGE_KEY, fresh);
}

function loadDB(): StandaloneDB {
  if (dbMemCache) return dbMemCache;
  // Synchronous fallback if called before initStandaloneStorage completed
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      dbMemCache = JSON.parse(raw) as StandaloneDB;
      return dbMemCache;
    }
  } catch {
    // ignore
  }
  const init = createInitialDB();
  dbMemCache = init;
  saveDB(init);
  return init;
}

function saveDB(db: StandaloneDB): void {
  dbMemCache = db;
  if (typeof window === 'undefined') return;
  if (flushTimer !== null) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    flushToStorageNow(db);
  }, 80);
}

async function loadManifest(): Promise<ManifestItem[]> {
  if (manifestCache) return manifestCache;
  try {
    const res = await fetch('./wordbooks/manifest.json');
    if (res.ok) {
      manifestCache = (await res.json()) as ManifestItem[];
      return manifestCache;
    }
  } catch {
    // ignore
  }
  manifestCache = [];
  return manifestCache;
}

async function ensureBookLoaded(bookId: string): Promise<{ meta: WordbookInfo; words: WordItem[] } | null> {
  if (bookCache[bookId]) return bookCache[bookId];
  const db = loadDB();
  const custom = db.customBooks.find((b) => b.meta.id === bookId);
  if (custom) {
    bookCache[bookId] = custom;
    for (const w of custom.words) wordIndexById[w.id] = w;
    return custom;
  }

  const manifest = await loadManifest();
  const item = manifest.find((m) => m.id === bookId);
  if (!item) return null;

  const res = await fetch(`./wordbooks/${item.file}`);
  if (!res.ok) return null;
  const raw = await res.json();
  const words: WordItem[] = (raw.words || []).map((w: Record<string, unknown>, idx: number) => {
    const id = stableWordId(item.id, idx);
    const entry: WordItem = {
      id,
      book_id: item.id,
      word: String(w.word || ''),
      syllables: String(w.syllables || w.word || ''),
      phonetic_us: String(w.phonetic_us || ''),
      phonetic_uk: String(w.phonetic_uk || w.phonetic_us || ''),
      summary: String(w.summary || ''),
      meanings: (w.meanings as WordItem['meanings']) || [],
      sentences: (w.sentences as WordItem['sentences']) || [],
      phrases: (w.phrases as WordItem['phrases']) || [],
      synonyms: (w.synonyms as string[]) || [],
      tags: (w.tags as string[]) || [],
      unit_name: String(w.unit || 'Unit1'),
      order_index: idx,
      progress: defaultProgress(),
    };
    wordIndexById[id] = entry;
    return entry;
  });

  const meta: WordbookInfo = {
    id: item.id,
    name: item.name,
    category: item.category,
    level: item.level,
    description: item.description,
    source_file: item.file,
    is_builtin: 1,
    is_enabled: 1,
    total_words: words.length,
    created_at: new Date().toISOString(),
  };
  bookCache[bookId] = { meta, words };
  return bookCache[bookId];
}

function getUserByToken(token: string | null): StoredUser {
  const db = loadDB();
  const uid = Number((token || '').replace('standalone-', ''));
  const u = db.users.find((x) => x.id === uid);
  if (!u) throw new Error('请先登录您的 Astra 账号');
  return u;
}

function stripPassword(u: StoredUser): User {
  const { password: _p, ...rest } = u;
  return rest;
}

function withUserProgress(db: StandaloneDB, uid: number, w: WordItem, shareLexeme = true): WordItem {
  const bp = db.progress[`${uid}:${w.id}`];
  const lp = shareLexeme ? db.lexemeProgress?.[`${uid}:${w.word.toLowerCase()}`] : undefined;
  if (lp) {
    const sharedFromOther = lp.status !== 'new' && (!bp || bp.status === 'new');
    return {
      ...w,
      progress: {
        ...lp,
        note: bp?.note?.trim() ? bp.note : lp.note,
        shared_from_other_book: sharedFromOther,
      },
    };
  }
  return { ...w, progress: bp ? { ...bp, shared_from_other_book: false } : defaultProgress() };
}

function attachDistractors(words: WordItem[], pool: WordItem[]): WordItem[] {
  return words.map((w) => {
    const cands = pool.filter((p) => p.id !== w.id && p.summary !== w.summary);
    const chosen: WordItem[] = [];
    for (let i = 0; i < 3 && cands.length > 0; i++) {
      const idx = Math.floor(Math.random() * cands.length);
      chosen.push(cands.splice(idx, 1)[0]);
    }
    const options = [
      { text: w.summary, is_correct: true, word: w.word },
      ...chosen.map((c) => ({ text: c.summary, is_correct: false, word: c.word })),
    ].sort(() => Math.random() - 0.5);
    return { ...w, options };
  });
}

export const standaloneEngine = {
  initStorage: initStandaloneStorage,
  async listAccounts(): Promise<{ accounts: LocalAccountSummary[] }> {
    const db = loadDB();
    return {
      accounts: db.users.map((u) => ({
        id: u.id,
        username: u.username,
        display_name: u.display_name,
        student_code: u.student_code || `ASTRA-${String(u.id).padStart(3, '0')}`,
        avatar: u.avatar || 'preset:peach',
        role: u.role,
        coins: u.coins,
        streak_days: u.streak_days,
        active_book_id: u.active_book_id,
      })),
    };
  },

  async login(username: string, password: string): Promise<{ token: string; user: User }> {
    const db = loadDB();
    const u = db.users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase() && x.password === password);
    if (!u) throw new Error('用户名或密码错误');
    return { token: `standalone-${u.id}`, user: stripPassword(u) };
  },

  async register(username: string, password: string, displayName?: string): Promise<{ token: string; user: User }> {
    const db = loadDB();
    const uname = username.trim();
    if (uname.length < 2) throw new Error('用户名至少 2 个字符');
    if (password.length < 4) throw new Error('密码至少 4 位字符');
    if (db.users.some((x) => x.username.toLowerCase() === uname.toLowerCase())) {
      throw new Error('该用户名已被注册');
    }
    const id = Math.max(0, ...db.users.map((x) => x.id)) + 1;
    const nu: StoredUser = {
      id,
      username: uname,
      display_name: (displayName || uname).trim(),
      student_code: `ASTRA-${String(id).padStart(3, '0')}`,
      bio: '备考英语冲刺 · 每日精进',
      avatar: 'preset:lavender',
      password,
      role: 'student',
      coins: 20,
      streak_days: 0,
      last_study_date: null,
      daily_goal: 20,
      active_book_id: 'gaokao-4600',
      accent: 'us',
      theme_style: 'liquid-glass',
      theme_mode: 'light',
      gradient_preset: 'peach-lavender',
      custom_bg: '',
      bg_blur: 18,
      exam_name: '目标考试倒计时',
      exam_date: '2027-06-07',
      anim_speed: 1.0,
      anim_intensity: 'subtle',
      anim_specular: true,
      anim_ambient: true,
      font_family: 'plus-jakarta-sans',
      share_lexeme_memory: true,
      created_at: new Date().toISOString(),
    };
    db.users.push(nu);
    saveDB(db);
    return { token: `standalone-${nu.id}`, user: stripPassword(nu) };
  },

  async me(token: string | null): Promise<{ user: User }> {
    return { user: stripPassword(getUserByToken(token)) };
  },

  async updatePreferences(
    token: string | null,
    prefs: Partial<{
      display_name: string;
      student_code: string;
      bio: string;
      avatar: string;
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
      share_lexeme_memory: boolean;
    }>
  ): Promise<{ user: User }> {
    const db = loadDB();
    const u = db.users.find((x) => x.id === getUserByToken(token).id)!;
    Object.assign(u, prefs);
    saveDB(db);
    return { user: stripPassword(u) };
  },

  exportPersonalData(token: string | null): Record<string, unknown> {
    const u = getUserByToken(token);
    const db = loadDB();
    return {
      user: stripPassword(u),
      progress: Object.entries(db.progress).filter(([k]) => k.startsWith(`${u.id}:`)).map(([, v]) => v),
      steps: Object.entries(db.steps).filter(([k]) => k.startsWith(`${u.id}:`)).map(([k, v]) => ({ key: k, ...v })),
      logs: Object.entries(db.logs).filter(([k]) => k.startsWith(`${u.id}:`)).map(([, v]) => v),
    };
  },

  async changePassword(token: string | null, oldPassword: string, newPassword: string): Promise<{ status: string }> {
    const db = loadDB();
    const u = db.users.find((x) => x.id === getUserByToken(token).id)!;
    if (u.password !== oldPassword) throw new Error('原密码不正确');
    if (newPassword.length < 4) throw new Error('新密码至少需要 4 位字符');
    u.password = newPassword;
    saveDB(db);
    return { status: 'ok' };
  },

  async getWordbooks(token: string | null): Promise<{ wordbooks: WordbookInfo[] }> {
    const u = getUserByToken(token);
    const db = loadDB();
    const manifest = await loadManifest();
    const allMeta: WordbookInfo[] = [
      ...manifest.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        level: m.level,
        description: m.description,
        source_file: m.file,
        is_builtin: 1,
        is_enabled: 1,
        total_words: m.totalWords,
        created_at: '',
      })),
      ...db.customBooks.map((b) => b.meta),
    ];

    const progList = Object.entries(db.progress)
      .filter(([k]) => k.startsWith(`${u.id}:`))
      .map(([, v]) => v);

    return {
      wordbooks: allMeta.map((b) => ({
        ...b,
        learned_count: progList.filter((p) => p.book_id === b.id && p.status !== 'new').length,
        mastered_count: progList.filter((p) => p.book_id === b.id && p.status === 'mastered').length,
        wrong_count: progList.filter((p) => p.book_id === b.id && p.in_wrongbook).length,
      })),
    };
  },

  async getUnits(token: string | null, bookId: string): Promise<{ book: WordbookInfo; units: UnitSummary[] }> {
    const u = getUserByToken(token);
    const db = loadDB();
    const loaded = await ensureBookLoaded(bookId);
    if (!loaded) throw new Error('词书加载失败');
    const unitOrder: string[] = [];
    const counts: Record<string, number> = {};
    for (const w of loaded.words) {
      if (!(w.unit_name in counts)) unitOrder.push(w.unit_name);
      counts[w.unit_name] = (counts[w.unit_name] || 0) + 1;
    }
    const units: UnitSummary[] = unitOrder.map((uname) => {
      const stepsObj: Record<string, { status: string; best_score: number }> = {};
      let passed = 0;
      for (const sd of STEP_DEFS) {
        const rec = db.steps[`${u.id}:${bookId}:${uname}:${sd.type}`];
        if (rec) {
          stepsObj[sd.type] = { status: rec.status, best_score: rec.best_score };
          if (rec.status === 'passed') passed++;
        }
      }
      return {
        unit_name: uname,
        word_count: counts[uname],
        passed_steps: passed,
        total_steps: STEP_DEFS.length,
        steps: stepsObj,
      };
    });
    return { book: loaded.meta, units };
  },

  async getWords(
    token: string | null,
    bookId: string,
    opts: { unit?: string; search?: string; page?: number; page_size?: number }
  ): Promise<{ total: number; page: number; page_size: number; words: WordItem[] }> {
    const u = getUserByToken(token);
    const db = loadDB();
    const loaded = await ensureBookLoaded(bookId);
    if (!loaded) return { total: 0, page: 1, page_size: 40, words: [] };

    let list = loaded.words;
    if (opts.unit && opts.unit !== 'ALL') {
      list = list.filter((w) => w.unit_name === opts.unit);
    }
    if (opts.search?.trim()) {
      const q = opts.search.trim().toLowerCase();
      list = list.filter(
        (w) =>
          w.word.toLowerCase().includes(q) ||
          w.summary.toLowerCase().includes(q) ||
          w.meanings.some((m) => m.def.toLowerCase().includes(q))
      );
    }
    const page = opts.page || 1;
    const pageSize = opts.page_size || 40;
    const slice = list.slice((page - 1) * pageSize, page * pageSize).map((w) => withUserProgress(db, u.id, w));
    return { total: list.length, page, page_size: pageSize, words: slice };
  },

  async getTodayPlan(token: string | null, bookId?: string, unitName?: string): Promise<DailyPlanResponse> {
    const u = getUserByToken(token);
    const db = loadDB();
    const effBook = bookId || u.active_book_id || 'gaokao-4600';
    const { book, units } = await this.getUnits(token, effBook);
    const chosen =
      (unitName ? units.find((x) => x.unit_name === unitName) : null) ||
      units.find((x) => x.passed_steps < STEP_DEFS.length) ||
      units[0] ||
      null;

    const steps = chosen
      ? STEP_DEFS.map((sd) => {
          const rec = db.steps[`${u.id}:${effBook}:${chosen.unit_name}:${sd.type}`];
          return {
            step_type: sd.type,
            title: sd.title,
            subtitle: sd.is_test ? sd.subtitle : `${sd.subtitle} (${chosen.word_count}个)`,
            is_test: sd.is_test,
            pass_score: sd.pass_score,
            status: rec?.status || 'pending',
            best_score: rec?.best_score || 0,
            attempts: rec?.attempts || 0,
            word_count: chosen.word_count,
          };
        })
      : [];

    const nowIso = new Date().toISOString();
    const userProg = Object.entries(db.progress)
      .filter(([k]) => k.startsWith(`${u.id}:`))
      .map(([, v]) => v);
    const due = userProg.filter((p) => (p.status === 'learning' || p.status === 'review') && p.next_review_at && p.next_review_at <= nowIso).length;
    const wrong = userProg.filter((p) => p.in_wrongbook).length;
    const tlog = db.logs[`${u.id}:${todayStr()}`] || {
      new_words: 0,
      reviewed_words: 0,
      wrong_words: 0,
      correct_answers: 0,
      total_answers: 0,
      study_seconds: 0,
      coins_earned: 0,
    };

    return {
      date: todayStr(),
      book,
      unit: chosen ? { unit_name: chosen.unit_name, word_count: chosen.word_count } : null,
      steps,
      completed_steps: steps.filter((s) => s.status === 'passed').length,
      total_steps: STEP_DEFS.length,
      remaining_units: units.filter((x) => x.passed_steps < STEP_DEFS.length).length,
      due_review_count: due,
      wrongbook_count: wrong,
      total_learned: userProg.filter((p) => p.status !== 'new').length,
      today: tlog,
    };
  },

  async getStudySession(
    token: string | null,
    params: { mode: StudyMode; book_id?: string; unit_name?: string; limit?: number; skip_mastered?: boolean }
  ): Promise<StudySessionResponse> {
    const u = getUserByToken(token);
    const db = loadDB();
    const shareLexeme = u.share_lexeme_memory !== false;
    const effBook = params.book_id || u.active_book_id || 'gaokao-4600';
    const loaded = await ensureBookLoaded(effBook);
    const manifest = await loadManifest();
    for (const m of manifest) {
      if (!bookCache[m.id] && (params.mode === 'ebbinghaus_review' || params.mode === 'wrongbook_drill')) {
        await ensureBookLoaded(m.id);
      }
    }

    let chosenWords: WordItem[] = [];
    const nowIso = new Date().toISOString();

    if (params.mode === 'ebbinghaus_review') {
      const dueEntries = Object.entries(db.progress)
        .filter(([k, p]) => k.startsWith(`${u.id}:`) && (p.status === 'learning' || p.status === 'review') && p.next_review_at && p.next_review_at <= nowIso)
        .map(([, p]) => p)
        .sort((a, b) => Number(b.in_wrongbook) - Number(a.in_wrongbook) || a.stage - b.stage)
        .slice(0, params.limit || 30);
      chosenWords = dueEntries.map((p) => wordIndexById[p.word_id]).filter(Boolean).map((w) => withUserProgress(db, u.id, w, shareLexeme));
    } else if (params.mode === 'wrongbook_drill') {
      const wrongEntries = Object.entries(db.progress)
        .filter(([k, p]) => k.startsWith(`${u.id}:`) && p.in_wrongbook && (!params.book_id || params.book_id === 'ALL' || p.book_id === params.book_id))
        .map(([, p]) => p)
        .sort((a, b) => b.wrong_count - a.wrong_count)
        .slice(0, params.limit || 30);
      chosenWords = wrongEntries.map((p) => wordIndexById[p.word_id]).filter(Boolean).map((w) => withUserProgress(db, u.id, w, shareLexeme));
    } else if (loaded) {
      const targetUnit = params.unit_name || loaded.words[0]?.unit_name || 'Unit1';
      chosenWords = loaded.words.filter((w) => w.unit_name === targetUnit).map((w) => withUserProgress(db, u.id, w, shareLexeme));
      if (params.skip_mastered && !params.mode.endsWith('_test')) {
        const filtered = chosenWords.filter((w) => w.progress.status !== 'mastered');
        if (filtered.length > 0) chosenWords = filtered;
      }
      if (params.mode.endsWith('_test')) chosenWords.sort(() => Math.random() - 0.5);
    }

    const pool = loaded ? loaded.words : Object.values(wordIndexById);
    const enriched = attachDistractors(chosenWords, pool);
    return {
      mode: params.mode,
      book_id: effBook,
      unit_name: params.unit_name || null,
      total: enriched.length,
      words: enriched,
    };
  },

  async submitAnswer(
    token: string | null,
    payload: {
      word_id: number;
      outcome: 'correct' | 'wrong' | 'timeout' | 'peek' | 'mastered';
      mode: string;
      reason?: string;
      sub_mode?: string;
      typed_input?: string;
      error_tags?: string[];
      duration_ms?: number;
    }
  ): Promise<AnswerResponse> {
    const db = loadDB();
    const u = db.users.find((x) => x.id === getUserByToken(token).id)!;
    const key = `${u.id}:${payload.word_id}`;
    const wordObj = wordIndexById[payload.word_id];
    const wordLower = (wordObj?.word || '').toLowerCase();
    const lexKey = `${u.id}:${wordLower}`;
    const shareLexeme = u.share_lexeme_memory !== false;
    const bookCur = db.progress[key];
    const lexCur = wordLower ? db.lexemeProgress?.[lexKey] : undefined;
    const cur = shareLexeme ? (lexCur || bookCur) : bookCur;
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const isFirst = !cur || (cur.correct_count === 0 && cur.wrong_count === 0);

    // Record granular attempt telemetry in IndexedDB-backed standalone mode
    if (!db.answerEvents) db.answerEvents = [];
    db.answerEvents.push({
      user_id: u.id,
      word_id: payload.word_id,
      book_id: wordObj?.book_id || u.active_book_id,
      word_lower: (wordObj?.word || '').toLowerCase(),
      mode: payload.mode,
      sub_mode: payload.sub_mode || '',
      outcome: payload.outcome,
      typed_input: (payload.typed_input || '').slice(0, 120),
      error_tags: (payload.error_tags || []).slice(0, 8),
      duration_ms: payload.duration_ms || 0,
      created_at: nowIso,
    });
    if (db.answerEvents.length > 5000) {
      db.answerEvents = db.answerEvents.slice(-5000);
    }

    let stage = cur?.stage ?? 0;
    let correctCount = cur?.correct_count ?? 0;
    let wrongCount = cur?.wrong_count ?? 0;
    let consec = cur?.consecutive_correct ?? 0;
    let inWrong = cur?.in_wrongbook ?? false;
    let status: WordProgress['status'] = cur?.status ?? 'new';
    let intervalDays = 0;
    let hint = '';
    let shouldRequeue = false;
    let lastWrongAt = cur?.last_wrong_at ?? null;
    let wrongReason = cur?.wrong_reason ?? '';

    if (payload.outcome === 'mastered') {
      status = 'mastered';
      stage = 6;
      intervalDays = 180;
      correctCount += 1;
      consec += 1;
      inWrong = false;
      hint = '已标熟斩词 · 180天后轻量抽查';
    } else if (payload.outcome === 'wrong' || payload.outcome === 'timeout' || payload.outcome === 'peek') {
      status = 'learning';
      stage = 0;
      intervalDays = 0.02;
      wrongCount += 1;
      consec = 0;
      inWrong = true;
      lastWrongAt = nowIso;
      wrongReason = payload.reason || payload.outcome;
      hint = '已收入错词本 · 本轮即时回炉 & 短期高频复现';
      shouldRequeue = true;
    } else {
      correctCount += 1;
      consec += 1;
      if (isFirst) {
        intervalDays = (payload.word_id % 3) + 3;
        stage = 2;
        status = 'review';
        hint = `首次答对（熟词）· 已排入艾宾浩斯曲线 ${intervalDays} 天后复习`;
      } else {
        stage = Math.min(6, stage + 1);
        const curve = wrongCount > 0 ? STANDARD_CURVE : FAMILIAR_CURVE;
        intervalDays = curve[stage];
        if (stage === 2 && wrongCount === 0) intervalDays = (payload.word_id % 3) + 3;
        status = stage >= 6 ? 'mastered' : 'review';
        if (intervalDays < 1) {
          intervalDays = 1;
          stage = 1;
        }
        hint = `记忆巩固升级 · 下次复习：${Math.round(intervalDays)} 天后`;
      }
      if (inWrong && consec >= 2) {
        inWrong = false;
        hint += '（已移出待攻克错词本）';
      }
    }

    const nextReviewAt = new Date(now + intervalDays * 86400 * 1000).toISOString();
    db.progress[key] = {
      word_id: payload.word_id,
      book_id: wordObj?.book_id || u.active_book_id,
      status,
      stage,
      stage_label: STAGE_LABELS[stage] || '学习中',
      interval_days: intervalDays,
      next_review_at: nextReviewAt,
      last_reviewed_at: nowIso,
      correct_count: correctCount,
      wrong_count: wrongCount,
      consecutive_correct: consec,
      in_wrongbook: inWrong,
      last_wrong_at: lastWrongAt,
      wrong_reason: wrongReason,
      note: bookCur?.note || cur?.note || '',
    };
    if (wordLower) {
      if (!db.lexemeProgress) db.lexemeProgress = {};
      db.lexemeProgress[lexKey] = {
        word_lower: wordLower,
        last_book_id: wordObj?.book_id || u.active_book_id,
        status,
        stage,
        stage_label: STAGE_LABELS[stage] || '学习中',
        interval_days: intervalDays,
        next_review_at: nextReviewAt,
        last_reviewed_at: nowIso,
        correct_count: correctCount,
        wrong_count: wrongCount,
        consecutive_correct: consec,
        in_wrongbook: inWrong,
        last_wrong_at: lastWrongAt,
        wrong_reason: wrongReason,
        note: lexCur?.note || bookCur?.note || '',
      };
    }

    const isOk = payload.outcome === 'correct' || payload.outcome === 'mastered';
    const coinDelta = isOk ? 2 : 0;
    u.coins += coinDelta;
    const td = todayStr();
    if (u.last_study_date !== td) {
      u.streak_days = u.streak_days + 1;
      u.last_study_date = td;
    }
    const logKey = `${u.id}:${td}`;
    const log = db.logs[logKey] || {
      study_date: td,
      new_words: 0,
      reviewed_words: 0,
      wrong_words: 0,
      correct_answers: 0,
      total_answers: 0,
      study_seconds: 0,
      coins_earned: 0,
    };
    if (isFirst) log.new_words += 1;
    else log.reviewed_words += 1;
    if (!isOk) log.wrong_words += 1;
    if (isOk) log.correct_answers += 1;
    log.total_answers += 1;
    log.coins_earned += coinDelta;
    db.logs[logKey] = log;
    saveDB(db);

    return {
      status: 'ok',
      coins: u.coins,
      coin_delta: coinDelta,
      schedule: {
        status,
        stage,
        stage_label: STAGE_LABELS[stage] || '学习中',
        interval_days: intervalDays,
        next_review_at: nextReviewAt,
        in_wrongbook: inWrong,
        schedule_hint: hint,
        should_requeue_in_session: shouldRequeue,
      },
    };
  },

  async completeStep(
    token: string | null,
    payload: { book_id: string; unit_name: string; step_type: StudyMode; score: number; duration_seconds: number }
  ): Promise<{ passed: boolean; best_score: number; bonus_coins: number; coins: number }> {
    const db = loadDB();
    const u = db.users.find((x) => x.id === getUserByToken(token).id)!;
    const def = STEP_DEFS.find((s) => s.type === payload.step_type);
    const passed = payload.score >= (def?.pass_score ?? 0);
    const k = `${u.id}:${payload.book_id}:${payload.unit_name}:${payload.step_type}`;
    const prev = db.steps[k];
    const best = Math.max(payload.score, prev?.best_score ?? 0);
    db.steps[k] = {
      status: passed || prev?.status === 'passed' ? 'passed' : 'in_progress',
      best_score: best,
      attempts: (prev?.attempts ?? 0) + 1,
    };
    const bonus = passed ? 15 : 5;
    u.coins += bonus;
    const td = todayStr();
    const logKey = `${u.id}:${td}`;
    const log = db.logs[logKey] || {
      study_date: td,
      new_words: 0,
      reviewed_words: 0,
      wrong_words: 0,
      correct_answers: 0,
      total_answers: 0,
      study_seconds: 0,
      coins_earned: 0,
    };
    log.study_seconds += payload.duration_seconds;
    log.coins_earned += bonus;
    db.logs[logKey] = log;
    saveDB(db);
    return { passed, best_score: best, bonus_coins: bonus, coins: u.coins };
  },

  async getReviewSummary(token: string | null): Promise<ReviewSummaryResponse> {
    const u = getUserByToken(token);
    const db = loadDB();
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const progs = Object.entries(db.progress)
      .filter(([k]) => k.startsWith(`${u.id}:`))
      .map(([, v]) => v);
    const dueNow = progs.filter((p) => (p.status === 'learning' || p.status === 'review') && p.next_review_at && p.next_review_at <= nowIso);
    const dueWrong = dueNow.filter((p) => p.in_wrongbook).length;
    const forecast = Array.from({ length: 7 }, (_, i) => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() + i);
      const end = new Date(start.getTime() + 86400 * 1000);
      const count =
        i === 0
          ? dueNow.length
          : progs.filter(
              (p) =>
                (p.status === 'learning' || p.status === 'review') &&
                p.next_review_at &&
                p.next_review_at >= start.toISOString() &&
                p.next_review_at < end.toISOString()
            ).length;
      return {
        day: `${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`,
        label: i === 0 ? '今天' : `+${i}天`,
        count,
      };
    });
    const stages = [0, 1, 2, 3, 4, 5, 6].map((s) => ({
      stage: s,
      label: STAGE_LABELS[s],
      count: progs.filter((p) => p.status !== 'new' && p.stage === s).length,
    }));
    return {
      due_now: dueNow.length,
      due_wrong: dueWrong,
      due_familiar: Math.max(0, dueNow.length - dueWrong),
      wrongbook_total: progs.filter((p) => p.in_wrongbook).length,
      forecast,
      stages,
    };
  },

  async getWrongbook(token: string | null, bookId = 'ALL', search = '', sort = 'recent'): Promise<{ total: number; words: WordItem[] }> {
    const u = getUserByToken(token);
    const db = loadDB();
    const manifest = await loadManifest();
    for (const m of manifest) {
      if (!bookCache[m.id]) await ensureBookLoaded(m.id);
    }
    const progs = Object.entries(db.progress)
      .filter(([k, p]) => k.startsWith(`${u.id}:`) && p.in_wrongbook && (bookId === 'ALL' || p.book_id === bookId))
      .map(([, p]) => p);

    let list = progs
      .map((p) => {
        const w = wordIndexById[p.word_id];
        if (!w) return null;
        return { ...w, book_name: bookCache[w.book_id]?.meta.name || w.book_id, progress: { ...p } };
      })
      .filter(Boolean) as WordItem[];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((w) => w.word.toLowerCase().includes(q) || w.summary.toLowerCase().includes(q));
    }
    list.sort((a, b) =>
      sort === 'count'
        ? b.progress.wrong_count - a.progress.wrong_count
        : (b.progress.last_wrong_at || '').localeCompare(a.progress.last_wrong_at || '')
    );
    return { total: list.length, words: list };
  },

  async toggleWrongbook(token: string | null, wordId: number): Promise<{ word_id: number; in_wrongbook: boolean }> {
    const u = getUserByToken(token);
    const db = loadDB();
    const k = `${u.id}:${wordId}`;
    const cur = db.progress[k];
    const nowIso = new Date().toISOString();
    if (cur) {
      cur.in_wrongbook = !cur.in_wrongbook;
      if (cur.in_wrongbook) {
        cur.last_wrong_at = nowIso;
        cur.wrong_reason = 'manual';
        cur.next_review_at = nowIso;
      }
      saveDB(db);
      return { word_id: wordId, in_wrongbook: cur.in_wrongbook };
    }
    const w = wordIndexById[wordId];
    db.progress[k] = {
      ...defaultProgress(),
      word_id: wordId,
      book_id: w?.book_id || u.active_book_id,
      status: 'learning',
      stage_label: STAGE_LABELS[0],
      in_wrongbook: true,
      wrong_count: 1,
      last_wrong_at: nowIso,
      next_review_at: nowIso,
      wrong_reason: 'manual',
    };
    saveDB(db);
    return { word_id: wordId, in_wrongbook: true };
  },

  async saveNote(token: string | null, wordId: number, note: string): Promise<{ status: string; note: string }> {
    const u = getUserByToken(token);
    const db = loadDB();
    const k = `${u.id}:${wordId}`;
    const w = wordIndexById[wordId];
    if (!db.progress[k]) {
      db.progress[k] = { ...defaultProgress(), word_id: wordId, book_id: w?.book_id || u.active_book_id };
    }
    db.progress[k].note = note.slice(0, 500);
    saveDB(db);
    return { status: 'ok', note: db.progress[k].note };
  },

  async getReport(token: string | null): Promise<ReportResponse> {
    const u = getUserByToken(token);
    const db = loadDB();
    const progs = Object.entries(db.progress)
      .filter(([k]) => k.startsWith(`${u.id}:`))
      .map(([, v]) => v);
    const logs = Object.entries(db.logs)
      .filter(([k]) => k.startsWith(`${u.id}:`))
      .map(([, v]) => v)
      .sort((a, b) => a.study_date.localeCompare(b.study_date))
      .slice(-30);
    const totalAns = logs.reduce((s, l) => s + l.total_answers, 0);
    const totalCorrect = logs.reduce((s, l) => s + l.correct_answers, 0);
    const totalSec = logs.reduce((s, l) => s + l.study_seconds, 0);
    const passedSteps = Object.entries(db.steps).filter(([k, v]) => k.startsWith(`${u.id}:`) && v.status === 'passed').length;
    const { wordbooks } = await this.getWordbooks(token);

    return {
      user: stripPassword(u),
      overview: {
        total_learned: progs.filter((p) => p.status !== 'new').length,
        mastered: progs.filter((p) => p.status === 'mastered').length,
        in_review: progs.filter((p) => p.status === 'review').length,
        in_learning: progs.filter((p) => p.status === 'learning').length,
        wrongbook: progs.filter((p) => p.in_wrongbook).length,
        accuracy: totalAns > 0 ? Math.round((totalCorrect * 1000) / totalAns) / 10 : 100,
        total_answers: totalAns,
        total_study_minutes: Math.round((totalSec / 60) * 10) / 10,
        passed_steps: passedSteps,
      },
      daily_logs: logs,
      books: wordbooks.map((b) => ({
        id: b.id,
        name: b.name,
        category: b.category,
        total_words: b.total_words,
        learned: b.learned_count || 0,
        mastered: b.mastered_count || 0,
        wrong: b.wrong_count || 0,
      })),
      stages: [0, 1, 2, 3, 4, 5, 6].map((s) => ({
        stage: s,
        label: STAGE_LABELS[s],
        count: progs.filter((p) => p.status !== 'new' && p.stage === s).length,
      })),
    };
  },

  async getDiagnostics(token: string | null): Promise<DiagnosticsResponse> {
    const u = getUserByToken(token);
    const db = loadDB();
    const shareLexeme = u.share_lexeme_memory !== false;
    const events = (db.answerEvents || []).filter((e) => e.user_id === u.id);
    const progs = shareLexeme && db.lexemeProgress && Object.keys(db.lexemeProgress).length > 0
      ? Object.entries(db.lexemeProgress)
          .filter(([k, p]) => k.startsWith(`${u.id}:`) && p.status !== 'new')
          .map(([, p]) => ({
            word_lower: p.word_lower,
            status: p.status,
            stage: p.stage,
            next_review_at: p.next_review_at,
            correct_count: p.correct_count,
            wrong_count: p.wrong_count,
            in_wrongbook: p.in_wrongbook,
            wrong_reason: p.wrong_reason,
          }))
      : Object.entries(db.progress)
          .filter(([k, p]) => k.startsWith(`${u.id}:`) && p.status !== 'new')
          .map(([, p]) => ({
            word_lower: (wordIndexById[p.word_id]?.word || '').toLowerCase(),
            status: p.status,
            stage: p.stage,
            next_review_at: p.next_review_at,
            correct_count: p.correct_count,
            wrong_count: p.wrong_count,
            in_wrongbook: p.in_wrongbook,
            wrong_reason: p.wrong_reason,
          }));

    const wordByLower: Record<string, WordItem> = {};
    for (const w of Object.values(wordIndexById)) {
      const wl = w.word.toLowerCase();
      if (!wordByLower[wl] || w.book_id === u.active_book_id) wordByLower[wl] = w;
    }

    const modeMap: Record<'recognize' | 'dictation' | 'spelling', { total: number; correct: number; wrong: number; durSum: number; durCnt: number }> = {
      recognize: { total: 0, correct: 0, wrong: 0, durSum: 0, durCnt: 0 },
      dictation: { total: 0, correct: 0, wrong: 0, durSum: 0, durCnt: 0 },
      spelling: { total: 0, correct: 0, wrong: 0, durSum: 0, durCnt: 0 },
    };
    const perWord: Record<string, Record<'recognize' | 'dictation' | 'spelling', { ok: number; fail: number }>> = {};
    const tagCounts: Record<string, number> = {};
    const tagExamples: Record<string, { word: string; typed: string }[]> = {};
    const posAgg: Record<string, { total: number; wrong: number }> = {};
    const lenAgg: Record<string, { total: number; wrong: number }> = {};

    const normPos = (w?: WordItem): string => {
      if (!w) return 'other';
      if (w.word.includes(' ')) return 'phrase';
      const raw = (w.meanings?.[0]?.pos || '').toLowerCase().replace(/\.$/, '');
      if (raw === 'n') return 'n.';
      if (raw === 'v' || raw === 'vt' || raw === 'vi') return 'v.';
      if (raw === 'adj' || raw === 'a') return 'adj.';
      if (raw === 'adv') return 'adv.';
      if (['prep', 'conj', 'pron'].includes(raw)) return 'prep.';
      return 'other';
    };
    const lenBucket = (word: string): string => {
      if (word.includes(' ')) return 'phrase';
      const n = word.length;
      if (n <= 4) return '1-4';
      if (n <= 6) return '5-6';
      if (n <= 8) return '7-8';
      if (n <= 10) return '9-10';
      return '11+';
    };

    for (const ev of events) {
      const sub: 'recognize' | 'dictation' | 'spelling' =
        ev.sub_mode === 'dictation' || ev.mode.includes('dictation')
          ? 'dictation'
          : ev.sub_mode === 'spelling' || ev.mode.includes('spelling')
            ? 'spelling'
            : 'recognize';
      const isOk = ev.outcome === 'correct' || ev.outcome === 'mastered';
      modeMap[sub].total += 1;
      if (isOk) modeMap[sub].correct += 1;
      else modeMap[sub].wrong += 1;
      if (ev.duration_ms >= 100 && ev.duration_ms <= 120000) {
        modeMap[sub].durSum += ev.duration_ms;
        modeMap[sub].durCnt += 1;
      }
      if (!perWord[ev.word_lower]) {
        perWord[ev.word_lower] = {
          recognize: { ok: 0, fail: 0 },
          dictation: { ok: 0, fail: 0 },
          spelling: { ok: 0, fail: 0 },
        };
      }
      if (isOk) perWord[ev.word_lower][sub].ok += 1;
      else perWord[ev.word_lower][sub].fail += 1;

      const w = wordByLower[ev.word_lower];
      const pb = normPos(w);
      posAgg[pb] = posAgg[pb] || { total: 0, wrong: 0 };
      posAgg[pb].total += 1;
      if (!isOk) posAgg[pb].wrong += 1;
      const lb = lenBucket(w?.word || ev.word_lower);
      lenAgg[lb] = lenAgg[lb] || { total: 0, wrong: 0 };
      lenAgg[lb].total += 1;
      if (!isOk) lenAgg[lb].wrong += 1;

      if (!isOk && ev.error_tags) {
        for (const t of ev.error_tags) {
          tagCounts[t] = (tagCounts[t] || 0) + 1;
          if (ev.typed_input) {
            tagExamples[t] = tagExamples[t] || [];
            if (tagExamples[t].length < 4) tagExamples[t].push({ word: w?.word || ev.word_lower, typed: ev.typed_input });
          }
        }
      }
    }

    const breakdownSource: 'events' | 'progress_hybrid' | 'progress' =
      events.length >= 15 ? 'events' : events.length > 0 ? 'progress_hybrid' : 'progress';
    if (events.length < 15) {
      for (const p of progs) {
        const tot = p.correct_count + p.wrong_count;
        if (tot <= 0 || !p.word_lower) continue;
        const w = wordByLower[p.word_lower];
        const pb = normPos(w);
        posAgg[pb] = posAgg[pb] || { total: 0, wrong: 0 };
        posAgg[pb].total += tot;
        posAgg[pb].wrong += p.wrong_count;
        const lb = lenBucket(w?.word || p.word_lower);
        lenAgg[lb] = lenAgg[lb] || { total: 0, wrong: 0 };
        lenAgg[lb].total += tot;
        lenAgg[lb].wrong += p.wrong_count;
      }
    }

    const modeLabels: Record<'recognize' | 'dictation' | 'spelling', string> = {
      recognize: '智能认词',
      dictation: '智能听写',
      spelling: '智能默写',
    };
    const modeBreakdown = (['recognize', 'dictation', 'spelling'] as const).map((m) => ({
      mode: m,
      label: modeLabels[m],
      total: modeMap[m].total,
      correct: modeMap[m].correct,
      wrong: modeMap[m].wrong,
      accuracy: modeMap[m].total > 0 ? Math.round((modeMap[m].correct * 1000) / modeMap[m].total) / 10 : null,
      avg_seconds: modeMap[m].durCnt > 0 ? Math.round((modeMap[m].durSum / modeMap[m].durCnt) / 100) / 10 : null,
    }));

    const rsGap: DiagnosticsResponse['recognize_vs_spell_gap']['words'] = [];
    const lwGap: DiagnosticsResponse['listen_vs_write_gap']['words'] = [];
    let recOkWords = 0;
    for (const [wl, rec] of Object.entries(perWord)) {
      const w = wordByLower[wl];
      if (rec.recognize.ok > 0) recOkWords += 1;
      if (rec.recognize.ok > 0 && (rec.spelling.fail > 0 || rec.dictation.fail > 0)) {
        rsGap.push({
          word_id: w?.id ?? null,
          word: w?.word || wl,
          word_lower: wl,
          summary: w?.summary || '',
          recognize_ok: rec.recognize.ok,
          spell_fail: rec.spelling.fail + rec.dictation.fail,
        });
      }
      if ((rec.dictation.ok > 0 || rec.recognize.ok > 0) && rec.spelling.fail > 0) {
        lwGap.push({
          word_id: w?.id ?? null,
          word: w?.word || wl,
          word_lower: wl,
          summary: w?.summary || '',
          dictation_ok: rec.dictation.ok,
          spelling_fail: rec.spelling.fail,
          reason: '听/认通过但默写失误',
        });
      }
    }

    const posLabels: Record<string, string> = {
      'n.': '名词 n.',
      'v.': '动词 v.',
      'adj.': '形容词 adj.',
      'adv.': '副词 adv.',
      'prep.': '介词/连词',
      phrase: '短语/词组',
      other: '其他词性',
    };
    const lenLabels: Record<string, string> = {
      '1-4': '1–4 字母',
      '5-6': '5–6 字母',
      '7-8': '7–8 字母',
      '9-10': '9–10 字母',
      '11+': '11+ 长难词',
      phrase: '短语词组',
    };
    const tagMeta: Record<string, [string, string]> = {
      vowel_swap: ['元音替换混淆', '重点辨析 a/e/i/o/u 轻读音节，配合 0.75× 慢速听写'],
      double_letter: ['双写字母失误', '留意重读闭音节及拉丁前缀同化引起的双写辅音'],
      transposition: ['相邻字母倒置', '默写后对照音节慢读一遍再回车确认'],
      suffix_error: ['词尾/词缀变形错误', '重点巩固 -ance/-ence、-able/-ible、-tion/-sion 规则'],
      omission: ['漏拼字母', '弱读音节与不发音字母建议按音节拆分记忆'],
      insertion: ['多写冗余字母', '结合词汇知识图谱对比形近词'],
      substitution: ['辅音替换失误', '注意 c/s、c/k、ph/f 同音异形拼写对应'],
      word_boundary: ['词组边界空格', '默写短语前先核对词数与连字符'],
    };
    const totalTagHits = Object.values(tagCounts).reduce((a, b) => a + b, 0);

    // 7 / 30 / 90 day workload forecast with Ebbinghaus cascade
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const directDay = new Array(90).fill(0);
    const echoDay = new Array(90).fill(0);
    const wrongDay = new Array(90).fill(0);
    for (const p of progs) {
      if (p.status !== 'learning' && p.status !== 'review') continue;
      if (!p.next_review_at) continue;
      const dt = new Date(p.next_review_at);
      const offset = Math.max(0, Math.floor((dt.getTime() - todayStart.getTime()) / 86400000));
      const curve = p.in_wrongbook || p.wrong_count > 0 ? STANDARD_CURVE : FAMILIAR_CURVE;
      if (offset < 90) {
        directDay[offset] += 1;
        if (p.in_wrongbook) wrongDay[offset] += 1;
      }
      let curDay = offset;
      let st = p.stage;
      while (st < 6) {
        st += 1;
        curDay += Math.max(1, Math.round(curve[st]));
        if (curDay >= 90) break;
        echoDay[curDay] += 1;
      }
    }
    const fmtMd = (d: Date, sep = '-') => `${String(d.getMonth() + 1).padStart(2, '0')}${sep}${String(d.getDate()).padStart(2, '0')}`;
    const d7 = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(todayStart.getTime() + i * 86400000);
      return { day: fmtMd(dt), label: i === 0 ? '今天' : `+${i}天`, direct: directDay[i], projected: echoDay[i], total: directDay[i] + echoDay[i], wrong: wrongDay[i] };
    });
    let cum = 0;
    const d30 = Array.from({ length: 30 }, (_, i) => {
      const dt = new Date(todayStart.getTime() + i * 86400000);
      const tot = directDay[i] + echoDay[i];
      cum += tot;
      return { day: fmtMd(dt), label: i === 0 ? '今天' : fmtMd(dt, '/'), direct: directDay[i], projected: echoDay[i], total: tot, cumulative: cum };
    });
    const d90 = Array.from({ length: 13 }, (_, w) => {
      const s = w * 7;
      const e = Math.min(90, s + 7);
      const sd = new Date(todayStart.getTime() + s * 86400000);
      const ed = new Date(todayStart.getTime() + (e - 1) * 86400000);
      const dir = directDay.slice(s, e).reduce((a, b) => a + b, 0);
      const proj = echoDay.slice(s, e).reduce((a, b) => a + b, 0);
      return { week_label: `W${w + 1}`, range_label: `${fmtMd(sd, '/')}–${fmtMd(ed, '/')}`, direct: dir, projected: proj, total: dir + proj };
    });

    const logs = Object.entries(db.logs)
      .filter(([k]) => k.startsWith(`${u.id}:`))
      .map(([, v]) => v)
      .sort((a, b) => a.study_date.localeCompare(b.study_date))
      .slice(-14);
    const daysEff = logs.map((l) => {
      const mins = l.study_seconds >= 30 ? Math.round((l.study_seconds / 60) * 10) / 10 : Math.round(Math.max(1, l.total_answers * 0.18) * 10) / 10;
      const acc = l.total_answers > 0 ? Math.round((l.correct_answers * 1000) / l.total_answers) / 10 : 100;
      const wp = l.new_words + l.reviewed_words;
      const gain = Math.round(wp * (acc / 100) * 10) / 10;
      return {
        study_date: l.study_date,
        minutes: mins,
        is_estimated_time: l.study_seconds < 30,
        words_processed: wp,
        accuracy: acc,
        retention_gain: gain,
        words_per_10min: Math.round((gain / Math.max(mins, 1)) * 100) / 10,
      };
    });

    const writeTot = modeMap.dictation.total + modeMap.spelling.total;
    const writeAcc = writeTot > 0 ? Math.round(((modeMap.dictation.correct + modeMap.spelling.correct) * 1000) / writeTot) / 10 : null;
    const recAcc = modeBreakdown[0].accuracy;
    const total7 = d7.reduce((s, x) => s + x.total, 0);
    const total30 = d30.reduce((s, x) => s + x.total, 0);
    const total90 = d90.reduce((s, x) => s + x.total, 0);
    const peak7 = d7.reduce((best, x) => (x.total > best.total ? x : best), d7[0]);
    const peak30 = d30.reduce((best, x) => (x.total > best.total ? x : best), d30[0]);

    return {
      data_source: {
        event_count: events.length,
        progress_count: progs.length,
        breakdown_source: breakdownSource,
        has_rich_telemetry: events.length >= 10,
      },
      mode_breakdown: modeBreakdown,
      recognize_vs_spell_gap: {
        recognize_accuracy: recAcc,
        write_accuracy: writeAcc,
        gap_pct: recAcc !== null && writeAcc !== null ? Math.round((recAcc - writeAcc) * 10) / 10 : null,
        gap_ratio_pct: Math.max(recOkWords, rsGap.length) > 0 ? Math.round((rsGap.length * 1000) / Math.max(recOkWords, rsGap.length)) / 10 : 0,
        gap_word_count: rsGap.length,
        words: rsGap.slice(0, 16),
      },
      listen_vs_write_gap: {
        dictation_accuracy: modeBreakdown[1].accuracy,
        spelling_accuracy: modeBreakdown[2].accuracy,
        gap_word_count: lwGap.length,
        words: lwGap.slice(0, 16),
      },
      pos_error_rates: Object.entries(posAgg)
        .filter(([, v]) => v.total > 0)
        .map(([k, v]) => ({ pos: k, label: posLabels[k] || k, total: v.total, wrong: v.wrong, error_rate: Math.round((v.wrong * 1000) / v.total) / 10 })),
      length_error_rates: Object.entries(lenAgg)
        .filter(([, v]) => v.total > 0)
        .map(([k, v]) => ({ bucket: k, label: lenLabels[k] || k, total: v.total, wrong: v.wrong, error_rate: Math.round((v.wrong * 1000) / v.total) / 10 })),
      spelling_error_patterns: Object.entries(tagCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([tag, count]) => ({
          tag,
          label: tagMeta[tag]?.[0] || tag,
          tip: tagMeta[tag]?.[1] || '',
          count,
          share_pct: totalTagHits > 0 ? Math.round((count * 1000) / totalTagHits) / 10 : 0,
          examples: tagExamples[tag] || [],
        })),
      daily_efficiency: {
        days: daysEff,
        avg_words_per_10min: daysEff.length > 0 ? Math.round((daysEff.reduce((s, x) => s + x.words_per_10min, 0) / daysEff.length) * 10) / 10 : 0,
        best_day: daysEff.reduce<(typeof daysEff)[number] | null>((best, x) => (!best || x.retention_gain > best.retention_gain ? x : best), null),
      },
      workload_forecast: {
        d7,
        d30,
        d90,
        summary: {
          total_7d: total7,
          total_30d: total30,
          total_90d: total90,
          peak_7d_day: peak7?.day || '-',
          peak_7d_count: peak7?.total || 0,
          peak_30d_day: peak30?.day || '-',
          peak_30d_count: peak30?.total || 0,
          recommended_daily_new: u.daily_goal || 20,
        },
      },
      insights: [
        {
          level: 'good',
          title: `离线行为诊断已就绪（已记录 ${events.length} 次答题）`,
          detail: `未来 7 日预计复习 ${total7} 词、30 日累计 ${total30} 词；继续学习即可实时累积拼写错误模式与词性薄弱点。`,
          metric: `${total7} 词/7d`,
        },
      ],
    };
  },

  async getLexemeGraph(token: string | null, word: string): Promise<LexemeGraphResponse> {
    const u = getUserByToken(token);
    const db = loadDB();
    await ensureBookLoaded(u.active_book_id);
    const wl = word.trim().toLowerCase();
    const shareLexeme = u.share_lexeme_memory !== false;
    const allWords = Object.values(wordIndexById);
    const matches = allWords.filter((w) => w.word.toLowerCase() === wl);
    const primary = matches.find((w) => w.book_id === u.active_book_id) || matches[0];

    const getProg = (targetLower: string, wObj?: WordItem): LexemeNodeProgress => {
      const lp = shareLexeme ? db.lexemeProgress?.[`${u.id}:${targetLower}`] : undefined;
      const bp = wObj ? db.progress[`${u.id}:${wObj.id}`] : undefined;
      const p = lp || bp;
      if (!p) return { status: 'new', stage: 0, stage_label: '未学习', in_wrongbook: false, correct_count: 0, wrong_count: 0 };
      return {
        status: p.status,
        stage: p.stage,
        stage_label: STAGE_LABELS[p.stage] || '学习中',
        in_wrongbook: p.in_wrongbook,
        correct_count: p.correct_count,
        wrong_count: p.wrong_count,
      };
    };

    const byLower = new Map<string, WordItem>();
    for (const w of allWords) {
      const k = w.word.toLowerCase();
      if (!byLower.has(k) || w.book_id === u.active_book_id) byLower.set(k, w);
    }

    const nodes: LexemeGraphNode[] = [];
    const seen = new Set<string>();
    const pushNode = (dstLower: string, rel_type: LexemeGraphNode['rel_type'], rel_label: string, summaryFallback = '', displayOverride?: string) => {
      const key = `${rel_type}:${dstLower}`;
      if (!dstLower || dstLower === wl || seen.has(key)) return;
      seen.add(key);
      const target = byLower.get(dstLower);
      nodes.push({
        word: displayOverride || target?.word || dstLower,
        word_lower: dstLower,
        word_id: target?.id ?? null,
        rel_type,
        rel_label,
        weight: target ? 0.95 : 0.72,
        pos: target?.meanings?.[0]?.pos || '',
        summary: target?.summary || summaryFallback,
        phonetic_us: target?.phonetic_us || '',
        phonetic_uk: target?.phonetic_uk || '',
        in_db: Boolean(target),
        can_pivot: Boolean(target),
        book_count: target ? 1 : 0,
        meta: {},
        progress: getProg(dstLower, target),
      });
    };

    // Synonyms & Phrases from loaded word
    for (const sy of (primary?.synonyms || []).slice(0, 6)) {
      pushNode(sy.toLowerCase(), 'synonym', '近义辨析');
    }
    for (const ph of (primary?.phrases || []).slice(0, 5)) {
      pushNode(ph.en.toLowerCase(), 'phrase', '固定搭配', ph.cn, ph.en);
    }
    // Stem derivatives & Edit-distance <= 2 confusables across loaded words
    const stem = wl.length >= 5 ? wl.slice(0, Math.max(4, wl.length - 2)) : wl;
    let dCount = 0;
    let cCount = 0;
    for (const [cand, w] of byLower.entries()) {
      if (cand === wl || cand.includes(' ')) continue;
      if (dCount < 6 && stem.length >= 4 && (cand.startsWith(stem) || (wl.startsWith(cand) && cand.length >= 4))) {
        pushNode(cand, 'derivative', '同根派生', w.summary);
        dCount += 1;
        continue;
      }
      if (cCount < 5 && !wl.includes(' ') && Math.abs(cand.length - wl.length) <= 1 && cand[0] === wl[0]) {
        let diff = 0;
        const maxL = Math.max(cand.length, wl.length);
        for (let i = 0; i < maxL; i++) if (cand[i] !== wl[i]) diff++;
        if (diff <= 2) {
          pushNode(cand, 'confusable', '易混淆词', w.summary);
          cCount += 1;
        }
      }
    }

    const counts = {
      derivative: nodes.filter((n) => n.rel_type === 'derivative').length,
      synonym: nodes.filter((n) => n.rel_type === 'synonym').length,
      phrase: nodes.filter((n) => n.rel_type === 'phrase').length,
      confusable: nodes.filter((n) => n.rel_type === 'confusable').length,
    };

    return {
      center: {
        word: primary?.word || word.trim(),
        word_lower: wl,
        word_id: primary?.id ?? null,
        syllables: primary?.syllables || word.trim(),
        phonetic_us: primary?.phonetic_us || '',
        phonetic_uk: primary?.phonetic_uk || '',
        summary: primary?.summary || '离线模式扩展词条',
        meanings: (primary?.meanings || []).slice(0, 5),
        etymology: '',
        in_db: Boolean(primary),
        book_count: matches.length,
        books: matches.map((m) => ({
          word_id: m.id,
          book_id: m.book_id,
          book_name: bookCache[m.book_id]?.meta.name || m.book_id,
          category: bookCache[m.book_id]?.meta.category || '',
          unit_name: m.unit_name,
          summary: m.summary,
        })),
        progress: getProg(wl, primary),
      },
      nodes,
      counts,
      total_edges: nodes.length,
    };
  },

  async searchLexemes(token: string | null, q: string, limit = 12): Promise<{ items: LexemeSearchItem[] }> {
    const u = getUserByToken(token);
    await ensureBookLoaded(u.active_book_id);
    const term = q.trim().toLowerCase();
    if (!term) return { items: [] };
    const seen = new Set<string>();
    const items: LexemeSearchItem[] = [];
    for (const w of Object.values(wordIndexById)) {
      const wl = w.word.toLowerCase();
      if (seen.has(wl)) continue;
      if (wl.includes(term) || w.summary.toLowerCase().includes(term)) {
        seen.add(wl);
        items.push({ word: w.word, word_lower: wl, summary: w.summary, book_count: 1, edge_count: w.synonyms.length + w.phrases.length, status: 'new', in_wrongbook: false });
        if (items.length >= limit) break;
      }
    }
    return { items };
  },

  async getLexemeHub(token: string | null): Promise<LexemeHubResponse> {
    const u = getUserByToken(token);
    await ensureBookLoaded(u.active_book_id);
    const loaded = bookCache[u.active_book_id]?.words || [];
    const showcase = loaded.slice(0, 8).map((w) => ({
      word: w.word,
      word_lower: w.word.toLowerCase(),
      summary: w.summary,
      book_count: 1,
      edge_count: w.synonyms.length + w.phrases.length,
    }));
    return {
      stats: { total_edges: loaded.length * 4, total_etymologies: 0 },
      recent_focus: [],
      showcase,
    };
  },

  async startGameRun(
    token: string | null,
    payload: { zone: GameZone; archetype: GameArchetypeId; book_id?: string }
  ): Promise<GameRunStartResponse> {
    const u = getUserByToken(token);
    const db = loadDB();
    const effBook = payload.book_id || u.active_book_id;
    const loaded = await ensureBookLoaded(effBook);
    const poolRaw = (loaded?.words || Object.values(wordIndexById)).filter((w) => w.word.length <= 24);
    const shuffled = [...poolRaw].sort(() => Math.random() - 0.5).slice(0, 46);
    const enriched = attachDistractors(shuffled.map((w) => withUserProgress(db, u.id, w, u.share_lexeme_memory !== false)), poolRaw);
    const gameWords: GameWordItem[] = enriched.map((w) => ({
      ...w,
      etymology: '',
      graph_hints: (w.synonyms || []).slice(0, 2).map((s) => ({ type: '近义', word: s, hint: '' })),
      options: (w.options || []).map((o) => ({ ...o, is_confusable: false })),
      elite_options: (w.options || []).map((o) => ({ ...o, is_confusable: false })),
      has_confusable_trap: false,
    }));

    let cursor = 0;
    const take = (cnt: number): GameWordItem[] => {
      const out: GameWordItem[] = [];
      for (let i = 0; i < cnt && gameWords.length > 0; i++) {
        out.push(gameWords[(cursor + i) % gameWords.length]);
      }
      cursor = (cursor + cnt) % Math.max(1, gameWords.length);
      return out;
    };

    const sectors: GameSector[] = [1, 2, 3].map((s) => {
      const p = `s${s}`;
      const bossNames = ['同音拟态体 · MIMIC', '长词巨石 · MONOLITH', '遗忘奇点 · ENTROPY CORE'];
      const nodes: GameMapNode[] = [
        { id: `${p}-0a`, col: 0, row: 0, type: 'combat', code: `S0${s}-A1`, title: '前哨信号校准', subtitle: '认词突击', battle_mode: 'recognize', enemy_name: `信标拦截机 // MK-${s}A`, enemy_hp: 55 + s * 18, enemy_shield: 0, reward_credits: 24 + s * 6, next_ids: [`${p}-1a`, `${p}-1b`], words: take(4) },
        { id: `${p}-0b`, col: 0, row: 1, type: 'combat', code: `S0${s}-B1`, title: '声波信道截获', subtitle: '听写/拼写', battle_mode: s === 1 ? 'dictation' : 'spelling', enemy_name: `回声侦察体 // MK-${s}B`, enemy_hp: 60 + s * 18, enemy_shield: 1, reward_credits: 30 + s * 6, next_ids: [`${p}-1b`, `${p}-1c`], words: take(4) },
        { id: `${p}-1a`, col: 1, row: 0, type: 'elite', code: `S0${s}-ELT`, title: '险路恶敌 · 形近干扰', subtitle: '高危混淆战', battle_mode: 'recognize', enemy_name: `形近拟态精英 // ELITE-${s}`, enemy_hp: 88 + s * 26, enemy_shield: 2, reward_credits: 48 + s * 10, next_ids: [`${p}-2a`, `${p}-2b`], words: take(5) },
        { id: `${p}-1b`, col: 1, row: 1, type: 'event', code: `S0${s}-SIG`, title: '不期而遇 · 失联终端', subtitle: '协议博弈', battle_mode: 'spelling', enemy_name: '未知数据节点', enemy_hp: 0, enemy_shield: 0, reward_credits: 0, next_ids: [`${p}-2a`, `${p}-2b`], words: take(2) },
        { id: `${p}-1c`, col: 1, row: 2, type: 'combat', code: `S0${s}-C2`, title: '高频频段清扫', subtitle: '混合校验', battle_mode: 'mixed', enemy_name: `脉冲巡逻单元 // UNIT-${s}C`, enemy_hp: 68 + s * 20, enemy_shield: 1, reward_credits: 32 + s * 8, next_ids: [`${p}-2b`], words: take(4) },
        { id: `${p}-2a`, col: 2, row: 0, type: 'supply', code: `S0${s}-SUP`, title: '帝江号战术补给', subtitle: '源石锭商店', battle_mode: 'none', enemy_name: 'DIJIANG SUPPLY DEPOT', enemy_hp: 0, enemy_shield: 0, reward_credits: 0, next_ids: [`${p}-boss`], words: [] },
        { id: `${p}-2b`, col: 2, row: 1, type: 'elite', code: `S0${s}-HVY`, title: '重甲词元拦截', subtitle: '听写/默写攻坚', battle_mode: s === 2 ? 'spelling' : 'dictation', enemy_name: `重型音素壁垒 // AEGIS-${s}`, enemy_hp: 92 + s * 26, enemy_shield: 2, reward_credits: 52 + s * 10, next_ids: [`${p}-boss`], words: take(5) },
        {
          id: `${p}-boss`, col: 3, row: 0, type: 'boss', code: `BOSS-0${s}`, title: bossNames[s - 1], subtitle: `SECTOR 0${s} BOSS`, battle_mode: 'boss', enemy_name: bossNames[s - 1], enemy_hp: 100 + s * 45, enemy_shield: 2, reward_credits: 70 + s * 20, next_ids: [], words: take(8),
          boss: {
            sector: s, code: `BOSS-0${s}`, name: bossNames[s - 1], title: `SECTOR 0${s} BOSS`, hp: 100 + s * 45, shield: 2, lore: '扇区终局词元构筑体',
            phases: s === 3
              ? [{ name: 'PHASE 01 · 混沌辨析', mode: 'recognize', hp_ratio: 1 }, { name: 'PHASE 02 · 声呐听写', mode: 'dictation', hp_ratio: 0.66 }, { name: 'PHASE 03 · 盲拼奇点', mode: 'spelling', hp_ratio: 0.34 }]
              : [{ name: 'PHASE 01 · 视觉破盾', mode: 'recognize', hp_ratio: 1 }, { name: s === 1 ? 'PHASE 02 · 强制听写' : 'PHASE 02 · 强制默写', mode: s === 1 ? 'dictation' : 'spelling', hp_ratio: 0.55 }],
          },
        },
      ];
      return { sector: s, name: `SECTOR 0${s}`, code: `TALOS-II // SECTOR 0${s}`, nodes };
    });

    return {
      run_id: `RUN-${Math.floor(100000 + Math.random() * 899999)}`,
      zone: payload.zone,
      archetype: payload.archetype,
      book_id: effBook,
      book_name: loaded?.meta.name || effBook,
      total_word_pool: gameWords.length,
      sectors,
    };
  },

  async finishGameRun(
    token: string | null,
    payload: {
      zone: GameZone;
      archetype: GameArchetypeId;
      victory: boolean;
      sectors_cleared: number;
      score: number;
      max_combo: number;
      words_defeated: number;
      words_missed: number;
      relics: string[];
      duration_seconds: number;
    }
  ): Promise<{ status: string; coins_earned: number; coins: number }> {
    const u = getUserByToken(token);
    const db = loadDB();
    const userObj = db.users.find((x) => x.id === u.id)!;
    const coinsEarned = Math.min(260, Math.max(5, Math.floor(payload.score / 45)) + (payload.victory ? 40 : 0));
    userObj.coins += coinsEarned;
    const key = `astra_game_runs_${u.id}`;
    const prev: GameRunRecord[] = JSON.parse(localStorage.getItem(key) || '[]');
    prev.unshift({ id: Date.now(), ...payload, coins_earned: coinsEarned, created_at: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(prev.slice(0, 30)));
    saveDB(db);
    return { status: 'ok', coins_earned: coinsEarned, coins: userObj.coins };
  },

  async getGameStats(token: string | null): Promise<GameStatsResponse> {
    const u = getUserByToken(token);
    const key = `astra_game_runs_${u.id}`;
    const runs: GameRunRecord[] = JSON.parse(localStorage.getItem(key) || '[]');
    const unlocked = new Set<string>();
    runs.forEach((r) => r.relics.forEach((id) => unlocked.add(id)));
    return {
      total_runs: runs.length,
      victories: runs.filter((r) => r.victory).length,
      best_score: runs.reduce((m, r) => Math.max(m, r.score), 0),
      best_combo: runs.reduce((m, r) => Math.max(m, r.max_combo), 0),
      total_words_defeated: runs.reduce((s, r) => s + r.words_defeated, 0),
      unlocked_relics: Array.from(unlocked),
      recent_runs: runs.slice(0, 10),
    };
  },

  async importFileStandalone(
    file: File,
    name: string,
    category: string,
    description: string
  ): Promise<{ status: string; result: { book_id: string; name: string; total_words: number } }> {
    const text = await file.text();
    const ext = file.name.toLowerCase().split('.').pop();
    let rawList: Record<string, unknown>[] = [];
    if (ext === 'json') {
      const parsed = JSON.parse(text);
      rawList = Array.isArray(parsed) ? parsed : parsed.words || [];
    } else if (ext === 'csv') {
      const lines = text.split(/\r?\n/).filter(Boolean);
      const headers = (lines[0] || '').split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
      for (const ln of lines.slice(1)) {
        const cols = ln.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const obj: Record<string, unknown> = {};
        headers.forEach((h, i) => (obj[h] = cols[i] || ''));
        rawList.push(obj);
      }
    } else if (ext === 'txt') {
      for (const ln of text.split(/\r?\n/)) {
        const s = ln.trim();
        if (!s) continue;
        const [w, ...rest] = s.split(/\t| - |,/);
        rawList.push({ word: w?.trim(), summary: rest.join(' ').trim() });
      }
    } else {
      throw new Error('静态浏览器模式支持 JSON / CSV / TXT，Excel (.xlsx) 请使用本地服务模式导入');
    }

    const slug = `custom-${Date.now().toString(36)}`;
    const bookName = name.trim() || file.name.replace(/\.[^.]+$/, '');
    const words: WordItem[] = rawList
      .filter((r) => String(r.word || r.headWord || '').trim())
      .map((r, idx) => {
        const w = String(r.word || r.headWord || '').trim();
        const summary = String(r.summary || r.meaning || r.translation || '暂无释义').trim();
        const id = stableWordId(slug, idx);
        const item: WordItem = {
          id,
          book_id: slug,
          word: w,
          syllables: String(r.syllables || w),
          phonetic_us: String(r.phonetic_us || r.phonetic || ''),
          phonetic_uk: String(r.phonetic_uk || r.phonetic || ''),
          summary,
          meanings: Array.isArray(r.meanings)
            ? (r.meanings as WordItem['meanings'])
            : [{ pos: '释义', def: summary }],
          sentences: Array.isArray(r.sentences)
            ? (r.sentences as WordItem['sentences'])
            : r.sentence_en
              ? [{ en: String(r.sentence_en), cn: String(r.sentence_cn || '') }]
              : [],
          phrases: [],
          synonyms: [],
          tags: [],
          unit_name: String(r.unit || `Unit${Math.floor(idx / 20) + 1}`),
          order_index: idx,
          progress: defaultProgress(),
        };
        wordIndexById[id] = item;
        return item;
      });

    if (words.length === 0) throw new Error('未能解析出有效单词');
    const meta: WordbookInfo = {
      id: slug,
      name: bookName,
      category: category || '自定义导入',
      level: '浏览器本地词书',
      description: description || `由 ${file.name} 导入`,
      source_file: file.name,
      is_builtin: 0,
      is_enabled: 1,
      total_words: words.length,
      created_at: new Date().toISOString(),
    };
    const db = loadDB();
    db.customBooks.push({ meta, words });
    saveDB(db);
    bookCache[slug] = { meta, words };
    return { status: 'ok', result: { book_id: slug, name: bookName, total_words: words.length } };
  },
};
