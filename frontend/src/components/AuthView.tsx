import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Layers,
  Lock,
  Moon,
  Plus,
  Sparkles,
  Sun,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import { api, getBackendMode } from '../lib/api';
import { playEnglishAudio } from '../lib/audio';
import { GRADIENT_PRESETS, getStyleShortLabel, nextThemeStyle } from '../lib/presets';
import type { LocalAccountSummary, ThemeMode, ThemeStyle, User } from '../types';
import { UserAvatar } from './UserAvatar';

interface Props {
  themeStyle: ThemeStyle;
  themeMode: ThemeMode;
  gradientPreset: string;
  onChangeTheme: (style: ThemeStyle, mode: ThemeMode, gradient?: string) => void;
  onAuthenticated: (user: User) => void;
}

const SHOWCASE_WORDS = [
  {
    word: 'resilient',
    syllables: 're•sil•ient',
    phonetic: '/rɪˈzɪljənt/',
    tag: '雅思 · 高考高频',
    curve: '3~5天熟词轨',
    meanings: [
      { pos: 'adj.', def: '有弹性的；可迅速复原的' },
      { pos: 'adj.', def: '有韧性的；能从挫折中快速恢复的' },
      { pos: 'adj.', def: '适应力强的；生机勃勃的' },
    ],
    sentence: 'She proved remarkably resilient after every setback.',
  },
  {
    word: 'catalyst',
    syllables: 'cat•a•lyst',
    phonetic: '/ˈkætəlɪst/',
    tag: '雅思写作 7.5+',
    curve: '艾宾浩斯巩固',
    meanings: [
      { pos: 'n.', def: '催化剂；触媒' },
      { pos: 'n.', def: '促成变化的人或因素' },
      { pos: 'n.', def: '引发重大变革的导火索' },
    ],
    sentence: 'Curiosity often serves as the catalyst for mastery.',
  },
  {
    word: 'target',
    syllables: 'tar•get',
    phonetic: '/ˈtɑːrɡɪt/',
    tag: '高考核心 4600',
    curve: '6步闭环闯关',
    meanings: [
      { pos: 'n.', def: '目标，指标；预期成果' },
      { pos: 'n.', def: '靶子；受批评的对象' },
      { pos: 'v.', def: '把……作为目标；瞄准；针对' },
    ],
    sentence: 'Set a calm daily target and let spaced repetition do the rest.',
  },
];

export const AuthView: React.FC<Props> = ({
  themeStyle,
  themeMode,
  gradientPreset,
  onChangeTheme,
  onAuthenticated,
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('astra');
  const [password, setPassword] = useState('astra123');
  const [displayName, setDisplayName] = useState('');
  const [accounts, setAccounts] = useState<LocalAccountSummary[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [showcaseIdx, setShowcaseIdx] = useState(0);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    api.listAccounts()
      .then((res) => setAccounts(res.accounts || []))
      .catch(() => {});
  }, []);

  const showcase = SHOWCASE_WORDS[showcaseIdx];

  const handlePlayShowcase = async () => {
    setSpeaking(true);
    await playEnglishAudio(showcase.word, 'us');
    setSpeaking(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        tab === 'login'
          ? await api.login(username, password)
          : await api.register(username, password, displayName || username);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请检查账号或密码');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col justify-between px-5 sm:px-10 py-6">
      {/* Top Minimal Header: Brand + Live Theme Preview Capsule */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className="astra-squircle w-10 h-10 text-white"
            style={{ background: 'linear-gradient(135deg, #ff8562 0%, #6d55fa 100%)' }}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-lg font-extrabold tracking-tight">Astra Vocabulary</div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              星穹智能英语词库 · 离线智学工作站
            </div>
          </div>
        </div>

        {/* Live Theme / Diffused Gradient Preview Switcher */}
        <div className="astra-panel rounded-full px-3 py-1.5 flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 pr-2 border-r" style={{ borderColor: 'var(--surface-divider)' }}>
            {GRADIENT_PRESETS.slice(0, 5).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onChangeTheme(themeStyle, g.recommendedMode, g.id)}
                className="w-5 h-5 rounded-full cursor-pointer transition-transform hover:scale-115"
                style={{
                  background: g.swatch,
                  boxShadow: gradientPreset === g.id ? '0 0 0 2px var(--brand)' : 'inset 0 0 0 1px rgba(0,0,0,0.12)',
                }}
                title={g.name}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => onChangeTheme(nextThemeStyle(themeStyle), themeMode)}
            className="px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-80"
            title="切换 12 套风格（含外刊对页 / 建筑卡盒 / Tokyo TDC / Dumbar / 宋瓷天青 / 独立电影画廊 / 墨水点阵 / 终末地工业终端）"
          >
            <Layers className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
            <span>{getStyleShortLabel(themeStyle)}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTheme(themeStyle, themeMode === 'dark' ? 'light' : 'dark')}
            className="p-1.5 rounded-full cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text-secondary)' }}
            title="切换明暗模式"
          >
            {themeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Open Asymmetric Split Composition */}
      <main className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center py-8 sm:py-10">
        {/* Left Open Editorial Showcase (6 cols) */}
        <div className="lg:col-span-6 space-y-8 astra-enter">
          <div className="space-y-4">
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold"
              style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>双轨艾宾浩斯 · 高考 4,600 + 雅思 6,528 核心词</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-extrabold leading-[1.15]">
              在遗忘到来之前，
              <span
                className="block mt-1.5 bg-clip-text text-transparent"
                style={{ backgroundImage: 'linear-gradient(120deg, var(--brand) 0%, var(--coral) 100%)' }}
              >
                让每个词如约重逢。
              </span>
            </h1>

            <p className="text-sm sm:text-base leading-relaxed max-w-lg" style={{ color: 'var(--text-secondary)' }}>
              融合 6 步沉浸式认词、听写与默写闯关，初遇错词当场回炉，初遇熟词自动排入 3~5 天记忆曲线。每位学员均拥有独立错词本、自定义头像与专属弥散空间。
            </p>
          </div>

          {/* Interactive Stacked Tactile Flashcard Showcase */}
          <div className="relative max-w-md pt-2">
            {/* Ghost back card for spatial depth */}
            <div
              className="absolute inset-x-4 -bottom-3 h-full rounded-[28px] opacity-45 pointer-events-none"
              style={{ background: 'var(--surface-card)', border: '1px solid var(--surface-border)', transform: 'scale(0.96)' }}
            />
            <div className="relative astra-panel astra-specular astra-glass-shimmer rounded-[28px] p-6 space-y-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold px-2.5 py-1 rounded-full" style={{ background: 'var(--coral-soft)', color: 'var(--coral)' }}>
                  {showcase.tag}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold" style={{ color: 'var(--success)' }}>{showcase.curve}</span>
                  <button
                    type="button"
                    onClick={() => setShowcaseIdx((i) => (i + 1) % SHOWCASE_WORDS.length)}
                    className="p-1 rounded-full astra-inset cursor-pointer hover:scale-105 transition-transform"
                    title="切换试听词卡"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-display text-3xl font-extrabold" style={{ color: 'var(--brand)' }}>
                    {showcase.syllables}
                  </div>
                  <div className="font-mono text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    US {showcase.phonetic}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handlePlayShowcase()}
                  className="astra-squircle w-12 h-12 text-white cursor-pointer hover:scale-105 transition-transform"
                  style={{ background: 'linear-gradient(135deg, #866eff, #6448f5)' }}
                  title="零延迟试听美音"
                >
                  {speaking ? (
                    <div className="flex items-center gap-0.5 h-4">
                      <span className="w-0.5 h-3 bg-white rounded-full astra-wave-bar" />
                      <span className="w-0.5 h-4 bg-white rounded-full astra-wave-bar" style={{ animationDelay: '0.15s' }} />
                      <span className="w-0.5 h-2.5 bg-white rounded-full astra-wave-bar" style={{ animationDelay: '0.3s' }} />
                    </div>
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </button>
              </div>

              <div className="space-y-1.5 pt-1">
                {showcase.meanings.map((m, i) => (
                  <div key={i} className="text-xs sm:text-sm flex items-start gap-2">
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 mt-0.5"
                      style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
                    >
                      {m.pos}
                    </span>
                    <span style={{ color: 'var(--text-primary)' }}>{m.def}</span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t text-xs italic" style={{ borderColor: 'var(--surface-divider)', color: 'var(--text-secondary)' }}>
                “{showcase.sentence}”
              </div>
            </div>
          </div>
        </div>

        {/* Right Floating Sculpted Auth Card (6 cols) */}
        <div className="lg:col-span-6 flex justify-center lg:justify-end astra-enter" style={{ animationDelay: '0.06s' }}>
          <div className="w-full max-w-[448px] astra-panel astra-specular astra-glass-shimmer rounded-[32px] p-8 sm:p-10 space-y-6">
            {/* Local Accounts Avatar Bubble Strip */}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
                本地学员快速切换
              </div>
              <div className="flex items-center gap-3.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setUsername('');
                    setPassword('');
                    setDisplayName('');
                    setError('');
                  }}
                  className="flex flex-col items-center gap-1.5 cursor-pointer shrink-0 group"
                >
                  <div
                    className="w-11 h-11 rounded-full border-2 border-dashed flex items-center justify-center transition-all group-hover:scale-105"
                    style={{
                      borderColor: tab === 'register' ? 'var(--brand)' : 'var(--text-muted)',
                      color: tab === 'register' ? 'var(--brand)' : 'var(--text-muted)',
                    }}
                  >
                    <Plus className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-semibold" style={{ color: tab === 'register' ? 'var(--brand)' : 'var(--text-secondary)' }}>
                    新账号
                  </span>
                </button>

                {accounts.map((acc) => {
                  const selected = tab === 'login' && username.toLowerCase() === acc.username.toLowerCase();
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setTab('login');
                        setUsername(acc.username);
                        setPassword(acc.username === 'astra' ? 'astra123' : '');
                        setError('');
                      }}
                      className="flex flex-col items-center gap-1.5 cursor-pointer shrink-0 group"
                    >
                      <div
                        className="p-0.5 rounded-full transition-all group-hover:scale-105"
                        style={{ boxShadow: selected ? '0 0 0 2.5px var(--brand)' : 'none' }}
                      >
                        <UserAvatar avatar={acc.avatar} name={acc.display_name} size="md" />
                      </div>
                      <span
                        className="text-[11px] font-semibold max-w-[60px] truncate"
                        style={{ color: selected ? 'var(--brand)' : 'var(--text-secondary)' }}
                      >
                        {acc.display_name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Form Title */}
            <div>
              <h2 className="font-display text-2xl font-extrabold">
                {tab === 'login' ? '欢迎回到 Astra' : '创建你的独立账号'}
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {tab === 'login'
                  ? '演示账号 astra / 密码 astra123，或直接点选上方头像'
                  : '每个账号拥有完全隔离的错词本、曲线进度与个性化空间'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  账号名
                </label>
                <div className="astra-inset rounded-2xl px-4 py-3 flex items-center gap-3">
                  <UserIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="例如：astra 或你的英文名"
                    className="w-full bg-transparent text-sm outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              {tab === 'register' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    学生昵称
                  </label>
                  <div className="astra-inset rounded-2xl px-4 py-3 flex items-center gap-3">
                    <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="例如：AstraLearner"
                      className="w-full bg-transparent text-sm outline-none"
                      style={{ color: 'var(--text-primary)' }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  密码
                </label>
                <div className="astra-inset rounded-2xl px-4 py-3 flex items-center gap-3">
                  <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="至少 4 位字符"
                    className="w-full bg-transparent text-sm outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              {error && (
                <div
                  className="rounded-2xl px-4 py-2.5 text-xs font-semibold"
                  style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                >
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="w-full astra-btn astra-btn-primary py-3.5 text-sm mt-1">
                <span>{tab === 'login' ? '进入 Astra 学习空间' : '注册并进入学习空间'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-4 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--surface-divider)', color: 'var(--text-muted)' }}>
              <span>{tab === 'login' ? '还没有独立账号？' : '已有账号？'}</span>
              <button
                type="button"
                onClick={() => {
                  setTab(tab === 'login' ? 'register' : 'login');
                  setError('');
                }}
                className="font-bold cursor-pointer hover:underline"
                style={{ color: 'var(--brand)' }}
              >
                {tab === 'login' ? '立即创建 →' : '返回登录 →'}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
        <span>Astra Vocabulary System · UI v3 Atelier Edition</span>
        <span>
          {getBackendMode() === 'server' ? '已连接本地高速 SQLite 服务 · 零延迟语音引擎' : 'GitHub Pages 静态离线引擎 · 纯本地存储'}
        </span>
      </footer>
    </div>
  );
};
