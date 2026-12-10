import type {
  AccentType,
  AnimIntensity,
  AnswerResponse,
  BackendMode,
  DailyPlanResponse,
  DiagnosticsResponse,
  GameArchetypeId,
  GameRunStartResponse,
  GameStatsResponse,
  GameZone,
  LexemeGraphResponse,
  LexemeHubResponse,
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
  WordbookInfo,
} from '../types';
import { setAudioApiBase, setAudioBackendMode } from './audio';
import { desktopGetBackendUrl, isDesktopApp } from './desktopBridge';
import { standaloneEngine } from './standaloneEngine';

const TOKEN_KEY = 'astra_auth_token_v1';

let backendMode: BackendMode = 'server';
let apiBase = '';
let modeDetected = false;

export function getApiBase(): string {
  return apiBase;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getBackendMode(): BackendMode {
  return backendMode;
}

export async function detectBackendMode(): Promise<BackendMode> {
  if (modeDetected) return backendMode;

  // Native Desktop EXE (Tauri v2): acquire live sidecar engine URL & wait cleanly until ready
  if (isDesktopApp()) {
    const baseUrl = await desktopGetBackendUrl();
    if (baseUrl) {
      const cleanBase = baseUrl.replace(/\/+$/, '');
      for (let attempt = 0; attempt < 25; attempt++) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 900);
          const resp = await fetch(`${cleanBase}/api/health`, { signal: ctrl.signal });
          clearTimeout(timer);
          if (resp.ok) {
            const data = await resp.json();
            if (data?.status === 'ok') {
              apiBase = cleanBase;
              backendMode = 'server';
              modeDetected = true;
              setAudioApiBase(cleanBase);
              setAudioBackendMode('server');
              return 'server';
            }
          }
        } catch {
          // engine warming up
        }
        await new Promise((r) => setTimeout(r, 260));
      }
    }
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1400);
    const resp = await fetch(`${apiBase}/api/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      if (data?.status === 'ok') {
        backendMode = 'server';
        modeDetected = true;
        setAudioApiBase(apiBase);
        setAudioBackendMode('server');
        return 'server';
      }
    }
  } catch {
    // No FastAPI server reachable -> switch smoothly to standalone browser engine (e.g. GitHub Pages)
  }
  backendMode = 'standalone';
  modeDetected = true;
  setAudioBackendMode('standalone');
  await standaloneEngine.initStorage();
  return 'standalone';
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers || {});
  if (token) headers.set('X-Astra-Token', token);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${apiBase}${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = `请求失败 (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) msg = String(err.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export const api = {
  async listAccounts(): Promise<{ accounts: LocalAccountSummary[] }> {
    await detectBackendMode();
    if (backendMode === 'standalone') return standaloneEngine.listAccounts();
    return req('/api/auth/accounts');
  },

  async login(username: string, password: string): Promise<{ token: string; user: User }> {
    await detectBackendMode();
    const res =
      backendMode === 'standalone'
        ? await standaloneEngine.login(username, password)
        : await req<{ token: string; user: User }>('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password }),
          });
    setStoredToken(res.token);
    return res;
  },

  async register(username: string, password: string, displayName?: string): Promise<{ token: string; user: User }> {
    await detectBackendMode();
    const res =
      backendMode === 'standalone'
        ? await standaloneEngine.register(username, password, displayName)
        : await req<{ token: string; user: User }>('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({ username, password, display_name: displayName }),
          });
    setStoredToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    if (backendMode === 'server' && getStoredToken()) {
      try {
        await req('/api/auth/logout', { method: 'POST' });
      } catch {
        // ignore
      }
    }
    setStoredToken(null);
  },

  async me(): Promise<{ user: User }> {
    await detectBackendMode();
    if (backendMode === 'standalone') return standaloneEngine.me(getStoredToken());
    return req('/api/auth/me');
  },

  async updatePreferences(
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
    if (backendMode === 'standalone') return standaloneEngine.updatePreferences(getStoredToken(), prefs);
    return req('/api/user/preferences', { method: 'PATCH', body: JSON.stringify(prefs) });
  },

  async changePassword(old_password: string, new_password: string): Promise<{ status: string }> {
    if (backendMode === 'standalone') return standaloneEngine.changePassword(getStoredToken(), old_password, new_password);
    return req('/api/user/change-password', { method: 'POST', body: JSON.stringify({ old_password, new_password }) });
  },

  async downloadPersonalData(username: string): Promise<void> {
    if (backendMode === 'standalone') {
      const data = standaloneEngine.exportPersonalData(getStoredToken());
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `astra-backup-${username}.json`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const token = getStoredToken();
    const res = await fetch(`${apiBase}/api/user/export-data`, {
      headers: token ? { 'X-Astra-Token': token } : {},
    });
    if (!res.ok) throw new Error('导出个人备份失败');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astra-backup-${username}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  async downloadWordbook(bookId: string, fmt: 'json' | 'csv'): Promise<void> {
    const token = getStoredToken();
    const res = await fetch(`${apiBase}/api/admin/wordbooks/${encodeURIComponent(bookId)}/export?fmt=${fmt}`, {
      headers: token ? { 'X-Astra-Token': token } : {},
    });
    if (!res.ok) throw new Error('导出词书失败');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bookId}.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
  },

  async getWordbooks(includeDisabled = false): Promise<{ wordbooks: WordbookInfo[] }> {
    if (backendMode === 'standalone') return standaloneEngine.getWordbooks(getStoredToken());
    return req(`/api/wordbooks?include_disabled=${includeDisabled}`);
  },

  async getUnits(bookId: string): Promise<{ book: WordbookInfo; units: UnitSummary[] }> {
    if (backendMode === 'standalone') return standaloneEngine.getUnits(getStoredToken(), bookId);
    return req(`/api/wordbooks/${encodeURIComponent(bookId)}/units`);
  },

  async getWords(
    bookId: string,
    opts: { unit?: string; search?: string; page?: number; page_size?: number } = {}
  ): Promise<{ total: number; page: number; page_size: number; words: WordItem[] }> {
    if (backendMode === 'standalone') return standaloneEngine.getWords(getStoredToken(), bookId, opts);
    const qs = new URLSearchParams();
    if (opts.unit) qs.set('unit', opts.unit);
    if (opts.search) qs.set('search', opts.search);
    if (opts.page) qs.set('page', String(opts.page));
    if (opts.page_size) qs.set('page_size', String(opts.page_size));
    return req(`/api/wordbooks/${encodeURIComponent(bookId)}/words?${qs.toString()}`);
  },

  async getTodayPlan(bookId?: string, unitName?: string): Promise<DailyPlanResponse> {
    if (backendMode === 'standalone') return standaloneEngine.getTodayPlan(getStoredToken(), bookId, unitName);
    const qs = new URLSearchParams();
    if (bookId) qs.set('book_id', bookId);
    if (unitName) qs.set('unit_name', unitName);
    return req(`/api/plan/today?${qs.toString()}`);
  },

  async getStudySession(params: {
    mode: StudyMode;
    book_id?: string;
    unit_name?: string;
    limit?: number;
    skip_mastered?: boolean;
  }): Promise<StudySessionResponse> {
    if (backendMode === 'standalone') return standaloneEngine.getStudySession(getStoredToken(), params);
    const qs = new URLSearchParams({ mode: params.mode });
    if (params.book_id) qs.set('book_id', params.book_id);
    if (params.unit_name) qs.set('unit_name', params.unit_name);
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.skip_mastered) qs.set('skip_mastered', 'true');
    return req(`/api/study/session?${qs.toString()}`);
  },

  async submitAnswer(payload: {
    word_id: number;
    outcome: 'correct' | 'wrong' | 'timeout' | 'peek' | 'mastered';
    mode: string;
    reason?: string;
    sub_mode?: string;
    typed_input?: string;
    error_tags?: string[];
    duration_ms?: number;
  }): Promise<AnswerResponse> {
    if (backendMode === 'standalone') return standaloneEngine.submitAnswer(getStoredToken(), payload);
    return req('/api/study/answer', { method: 'POST', body: JSON.stringify(payload) });
  },

  async completeStep(payload: {
    book_id: string;
    unit_name: string;
    step_type: StudyMode;
    score: number;
    duration_seconds: number;
  }): Promise<{ passed: boolean; best_score: number; bonus_coins: number; coins: number }> {
    if (backendMode === 'standalone') return standaloneEngine.completeStep(getStoredToken(), payload);
    return req('/api/study/complete-step', { method: 'POST', body: JSON.stringify(payload) });
  },

  async heartbeat(seconds = 30): Promise<void> {
    if (backendMode === 'standalone') return;
    try {
      await req('/api/study/heartbeat', { method: 'POST', body: JSON.stringify({ seconds }) });
    } catch {
      // ignore
    }
  },

  async getReviewSummary(): Promise<ReviewSummaryResponse> {
    if (backendMode === 'standalone') return standaloneEngine.getReviewSummary(getStoredToken());
    return req('/api/review/summary');
  },

  async getWrongbook(bookId = 'ALL', search = '', sort = 'recent'): Promise<{ total: number; words: WordItem[] }> {
    if (backendMode === 'standalone') return standaloneEngine.getWrongbook(getStoredToken(), bookId, search, sort);
    const qs = new URLSearchParams({ book_id: bookId, search, sort });
    return req(`/api/wrongbook?${qs.toString()}`);
  },

  async toggleWrongbook(wordId: number): Promise<{ word_id: number; in_wrongbook: boolean }> {
    if (backendMode === 'standalone') return standaloneEngine.toggleWrongbook(getStoredToken(), wordId);
    return req(`/api/wrongbook/${wordId}/toggle`, { method: 'POST' });
  },

  async saveNote(wordId: number, note: string): Promise<{ status: string; note: string }> {
    if (backendMode === 'standalone') return standaloneEngine.saveNote(getStoredToken(), wordId, note);
    return req(`/api/words/${wordId}/note`, { method: 'PATCH', body: JSON.stringify({ note }) });
  },

  async getReport(): Promise<ReportResponse> {
    if (backendMode === 'standalone') return standaloneEngine.getReport(getStoredToken());
    return req('/api/stats/report');
  },

  async getDiagnostics(): Promise<DiagnosticsResponse> {
    if (backendMode === 'standalone') return standaloneEngine.getDiagnostics(getStoredToken());
    return req('/api/stats/diagnostics');
  },

  async getLexemeGraph(word: string): Promise<LexemeGraphResponse> {
    if (backendMode === 'standalone') return standaloneEngine.getLexemeGraph(getStoredToken(), word);
    return req(`/api/lexeme/graph?word=${encodeURIComponent(word)}`);
  },

  async searchLexemes(q: string, limit = 12): Promise<{ items: LexemeSearchItem[] }> {
    if (backendMode === 'standalone') return standaloneEngine.searchLexemes(getStoredToken(), q, limit);
    return req(`/api/lexeme/search?q=${encodeURIComponent(q)}&limit=${limit}`);
  },

  async getLexemeHub(): Promise<LexemeHubResponse> {
    if (backendMode === 'standalone') return standaloneEngine.getLexemeHub(getStoredToken());
    return req('/api/lexeme/hub');
  },

  async startGameRun(payload: {
    zone: GameZone;
    archetype: GameArchetypeId;
    book_id?: string;
  }): Promise<GameRunStartResponse> {
    if (backendMode === 'standalone') return standaloneEngine.startGameRun(getStoredToken(), payload);
    return req('/api/game/run/start', { method: 'POST', body: JSON.stringify(payload) });
  },

  async finishGameRun(payload: {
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
  }): Promise<{ status: string; coins_earned: number; coins: number }> {
    if (backendMode === 'standalone') return standaloneEngine.finishGameRun(getStoredToken(), payload);
    return req('/api/game/run/finish', { method: 'POST', body: JSON.stringify(payload) });
  },

  async getGameStats(): Promise<GameStatsResponse> {
    if (backendMode === 'standalone') return standaloneEngine.getGameStats(getStoredToken());
    return req('/api/game/stats');
  },

  async getWordbooksDirInfo(): Promise<{ directory: string; files: { name: string; size_kb: number }[] }> {
    if (backendMode === 'standalone') {
      return { directory: './wordbooks (GitHub Pages 静态挂载目录)', files: [] };
    }
    return req('/api/admin/wordbooks-dir');
  },

  async scanWordbooks(force = false): Promise<{ status: string; results: unknown[] }> {
    if (backendMode === 'standalone') return { status: 'ok', results: [] };
    return req(`/api/admin/scan-wordbooks?force=${force}`, { method: 'POST' });
  },

  async importWordbook(formData: FormData, file: File, meta: { name: string; category: string; description: string }): Promise<{ status: string; result: Record<string, unknown> }> {
    if (backendMode === 'standalone') {
      return standaloneEngine.importFileStandalone(file, meta.name, meta.category, meta.description);
    }
    return req('/api/admin/import', { method: 'POST', body: formData });
  },

  async updateWordbook(bookId: string, body: { name?: string; is_enabled?: boolean }): Promise<{ wordbook: WordbookInfo }> {
    return req(`/api/admin/wordbooks/${encodeURIComponent(bookId)}`, { method: 'PATCH', body: JSON.stringify(body) });
  },

  async deleteWordbook(bookId: string): Promise<{ status: string }> {
    return req(`/api/admin/wordbooks/${encodeURIComponent(bookId)}`, { method: 'DELETE' });
  },

  async upsertWord(
    bookId: string,
    payload: {
      word: string;
      syllables: string;
      phonetic_us: string;
      phonetic_uk: string;
      summary: string;
      meanings: { pos: string; def: string }[];
      sentences: { en: string; cn: string }[];
      unit_name: string;
    }
  ): Promise<{ status: string; total_words: number }> {
    return req(`/api/admin/wordbooks/${encodeURIComponent(bookId)}/words`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  exportWordbookUrl(bookId: string, fmt: 'json' | 'csv'): string {
    return `${apiBase}/api/admin/wordbooks/${encodeURIComponent(bookId)}/export?fmt=${fmt}`;
  },
};
