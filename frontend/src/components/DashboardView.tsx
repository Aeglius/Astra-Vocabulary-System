import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  Coins,
  Flame,
  GraduationCap,
  Layers,
  Library,
  Moon,
  Search,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { getStyleShortLabel } from '../lib/presets';
import type {
  DailyPlanResponse,
  ReportResponse,
  StudyMode,
  User,
  WordbookInfo,
} from '../types';
import {
  CinemaMonographDashboard,
  EndfieldProtocolDashboard,
  LivePaperDotDashboard,
  SongCeladonDashboard,
} from './ParadigmDashboards';

function calcExamDays(examDate?: string): number {
  if (!examDate) return 180;
  const target = new Date(`${examDate}T09:00:00`);
  if (Number.isNaN(target.getTime())) return 180;
  return Math.max(0, Math.floor((target.getTime() - Date.now()) / 86400000));
}

interface Props {
  user: User;
  plan: DailyPlanResponse | null;
  wordbooks: WordbookInfo[];
  onStartStudy: (mode: StudyMode, bookId: string, unitName?: string) => void;
  onChangeBook: (bookId: string) => void;
  onOpenWordbookSearch: (query: string) => void;
  onOpenTab: (tab: 'plan' | 'review' | 'wordbook' | 'wrongbook') => void;
  onOpenPortal: () => void;
  onQuickToggleStyle: () => void;
  onQuickToggleMode: () => void;
  onQuickToggleAccent: () => void;
}

export const DashboardView: React.FC<Props> = ({
  user,
  plan,
  wordbooks,
  onStartStudy,
  onChangeBook,
  onOpenWordbookSearch,
  onOpenTab,
  onOpenPortal,
  onQuickToggleStyle,
  onQuickToggleMode,
  onQuickToggleAccent,
}) => {
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [quickSearch, setQuickSearch] = useState('');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libCategory, setLibCategory] = useState('全部');

  useEffect(() => {
    api.getReport()
      .then((res) => setReport(res))
      .catch(() => {});
  }, [plan?.today?.total_answers]);

  const activeBook = plan?.book || wordbooks[0] || null;
  const activeUnit = plan?.unit?.unit_name || '';

  const logs = report?.daily_logs || [];
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const hit = logs.find((l) => l.study_date === key);
    return {
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      newWords: hit?.new_words || 0,
      reviewed: hit?.reviewed_words || 0,
      wrong: hit?.wrong_words || 0,
    };
  });
  const maxDayVal = Math.max(10, ...last7.map((d) => d.newWords + d.reviewed + d.wrong));
  const nextStepIdx = plan?.steps.findIndex((s) => s.status !== 'passed') ?? 0;
  const examDays = calcExamDays(user.exam_date);

  const featuredBooks = [...wordbooks]
    .sort((a, b) => {
      if (a.id === activeBook?.id) return -1;
      if (b.id === activeBook?.id) return 1;
      const aScore = (a.learned_count || 0) * 10 + (a.id === 'gaokao-4600' || a.id === 'ielts-core' ? 5 : 0);
      const bScore = (b.learned_count || 0) * 10 + (b.id === 'gaokao-4600' || b.id === 'ielts-core' ? 5 : 0);
      return bScore - aScore;
    })
    .slice(0, 4);

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickSearch.trim()) onOpenWordbookSearch(quickSearch.trim());
  };

  const libraryModal =
    libraryOpen &&
    createPortal(
      <div
        className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={() => setLibraryOpen(false)}
      >
        <div
          className="w-full max-w-4xl astra-panel-strong rounded-[28px] p-6 sm:p-7 max-h-[85vh] flex flex-col gap-5 astra-modal-enter"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--brand)' }}>
                ASTRA COMPLETE WORD LIBRARY · 全量考纲词书书架
              </div>
              <h3 className="font-display text-xl font-extrabold mt-0.5">
                选择主修词库（共 {wordbooks.length} 本可选）
              </h3>
            </div>
            <button type="button" onClick={() => setLibraryOpen(false)} className="astra-btn astra-btn-secondary p-2">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {['全部', ...Array.from(new Set(wordbooks.map((b) => b.category)))].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setLibCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all ${
                  libCategory === cat ? 'astra-btn-primary' : 'astra-btn-secondary'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pr-1 pb-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 auto-rows-max">
              {wordbooks
                .filter((b) => libCategory === '全部' || b.category === libCategory)
                .map((b) => {
                  const active = b.id === activeBook?.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        onChangeBook(b.id);
                        setLibraryOpen(false);
                      }}
                      className="astra-card astra-card-interactive astra-specular p-4 rounded-2xl text-left cursor-pointer flex flex-col justify-between gap-2.5 min-h-[144px] transition-all"
                      style={{
                        color: 'var(--text-primary)',
                        borderColor: active ? 'var(--brand)' : undefined,
                        boxShadow: active ? '0 0 0 2px var(--brand)' : undefined,
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold" style={{ color: 'var(--brand)' }}>{b.category}</span>
                          <span className="text-[11px] font-mono font-bold tabular-nums">{b.total_words.toLocaleString()} 词</span>
                        </div>
                        <div className="font-display text-sm font-extrabold mt-1">{b.name}</div>
                        <p className="text-[11px] mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{b.description}</p>
                      </div>
                      <div className="text-[11px] font-semibold flex items-center justify-between pt-1">
                        <span style={{ color: 'var(--text-muted)' }}>已学 {b.learned_count || 0} 词</span>
                        <span style={{ color: active ? 'var(--brand)' : 'var(--text-secondary)' }}>
                          {active ? '✓ 当前主修' : '点击切换 →'}
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      </div>,
      document.body
    );

  // Bespoke Full-Workspace Architectures for Song Celadon, Cinema Monograph, LivePaper & Endfield
  if (
    user.theme_style === 'song-celadon' ||
    user.theme_style === 'cinema-monograph' ||
    user.theme_style === 'livepaper-dot' ||
    user.theme_style === 'endfield-protocol'
  ) {
    const sharedProps = {
      user,
      plan,
      report,
      wordbooks,
      activeBook,
      activeUnit,
      featuredBooks,
      last7,
      maxDayVal,
      nextStepIdx,
      examDays,
      quickSearch,
      onQuickSearchChange: setQuickSearch,
      onQuickSearchSubmit: handleQuickSearchSubmit,
      onOpenLibrary: () => setLibraryOpen(true),
      onStartStudy,
      onChangeBook,
      onOpenTab,
      onOpenPortal,
      onQuickToggleStyle,
      onQuickToggleMode,
      onQuickToggleAccent,
    };

    return (
      <>
        {user.theme_style === 'song-celadon' && <SongCeladonDashboard {...sharedProps} />}
        {user.theme_style === 'cinema-monograph' && <CinemaMonographDashboard {...sharedProps} />}
        {user.theme_style === 'livepaper-dot' && <LivePaperDotDashboard {...sharedProps} />}
        {user.theme_style === 'endfield-protocol' && <EndfieldProtocolDashboard {...sharedProps} />}
        {libraryModal}
      </>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 pb-6 astra-enter">
      {/* ==================== CENTER EDITORIAL COLUMN (8 cols) ==================== */}
      <div className="xl:col-span-8 space-y-6">
        {/* Clean Editorial Greeting Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--text-muted)' }}>
              {plan?.date || 'TODAY'} · PERSONAL WORKSPACE
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-extrabold leading-tight">
              你好，{user.display_name}
            </h1>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              {user.bio} · 今日已新学 <strong className="tabular-nums">{plan?.today.new_words || 0}</strong> 词，复习{' '}
              <strong className="tabular-nums">{plan?.today.reviewed_words || 0}</strong> 词
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 tabular-nums"
              style={{ background: 'var(--coral-soft)', color: 'var(--coral)' }}
            >
              <Flame className="w-3.5 h-3.5" />
              {user.streak_days} 天连胜
            </span>
            <span
              className="px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 tabular-nums"
              style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}
            >
              <Coins className="w-3.5 h-3.5" />
              {user.coins} 金币
            </span>
          </div>
        </div>

        {/* Hero Asymmetric Focal Card with Area-Filled Ebbinghaus Curve */}
        <section className="astra-panel astra-specular astra-glass-shimmer rounded-[28px] p-6 sm:p-7 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3.5 max-w-md">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full"
              style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>双轨艾宾浩斯遗忘曲线调度</span>
            </div>

            <h2 className="font-display text-2xl font-extrabold leading-snug">
              {(plan?.due_review_count || 0) > 0 ? (
                <>
                  有 <span className="tabular-nums" style={{ color: 'var(--coral)' }}>{plan?.due_review_count}</span> 个词汇已抵达复习临界点
                </>
              ) : (
                <>
                  开启 <span style={{ color: 'var(--brand)' }}>{activeUnit || '今日单元'}</span> 六步沉浸闭环
                </>
              )}
            </h2>

            <p className="text-xs sm:text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              初遇错词当场 2~3 题后回炉巩固并入专属错词本；初遇秒对熟词自动排入 <strong>3~5 天</strong> 熟词曲线。
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {(plan?.due_review_count || 0) > 0 ? (
                <button
                  type="button"
                  onClick={() => activeBook && onStartStudy('ebbinghaus_review', activeBook.id)}
                  className="astra-btn astra-btn-primary px-5 py-3 text-xs sm:text-sm"
                >
                  <BrainCircuit className="w-4 h-4" />
                  <span>开始智能复习 ({plan?.due_review_count})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onStartStudy('recognize_learn', activeBook?.id || user.active_book_id, activeUnit || undefined)
                  }
                  className="astra-btn astra-btn-primary px-5 py-3 text-xs sm:text-sm"
                >
                  <span>开始今日新课</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenTab('plan')}
                className="astra-btn astra-btn-secondary px-4 py-3 text-xs sm:text-sm"
              >
                查看 6 步完整计划
              </button>
            </div>
          </div>

          {/* Refined Area-Filled Retention Wave Artwork */}
          <div className="shrink-0 w-full md:w-52 h-36 astra-inset rounded-3xl p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[10px] font-bold px-1">
              <span style={{ color: 'var(--text-muted)' }}>MEMORY RETENTION</span>
              <span className="tabular-nums" style={{ color: 'var(--success)' }}>
                {report?.overview.accuracy ?? 100}%
              </span>
            </div>
            <svg viewBox="0 0 200 84" className="w-full h-20 overflow-visible">
              <defs>
                <linearGradient id="v3WaveStroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--coral)" />
                  <stop offset="52%" stopColor="var(--brand)" />
                  <stop offset="100%" stopColor="var(--success)" />
                </linearGradient>
                <linearGradient id="v3WaveArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d="M 8 68 C 28 24, 44 26, 62 52 C 80 74, 98 28, 126 32 C 150 35, 168 16, 192 14 L 192 78 L 8 78 Z"
                fill="url(#v3WaveArea)"
              />
              <path
                d="M 8 68 C 28 24, 44 26, 62 52 C 80 74, 98 28, 126 32 C 150 35, 168 16, 192 14"
                fill="none"
                stroke="url(#v3WaveStroke)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="42" cy="36" r="4.5" fill="var(--coral)" stroke="var(--surface-bg)" strokeWidth="1.5" />
              <circle cx="118" cy="32" r="4.5" fill="var(--brand)" stroke="var(--surface-bg)" strokeWidth="1.5" />
              <circle cx="190" cy="14" r="5" fill="var(--success)" stroke="var(--surface-bg)" strokeWidth="1.5" />
            </svg>
            <div className="flex justify-between text-[9px] font-semibold px-1" style={{ color: 'var(--text-muted)' }}>
              <span>即时回炉</span>
              <span>3~5天熟词</span>
              <span>长期固化</span>
            </div>
          </div>
        </section>

        {/* Learning Analytics Card (Multi-color Capsule Bars + Micro Sparklines) */}
        <section className="astra-panel astra-specular astra-glass-shimmer rounded-[28px] p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display text-base font-extrabold">近期学习轨迹与记忆分布</h3>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                蓝 · 新学词汇　紫 · 熟词复习　橙 · 错词巩固
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPortal}
              className="text-xs font-bold cursor-pointer hover:underline"
              style={{ color: 'var(--brand)' }}
            >
              深度报告 →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7 flex items-end justify-between gap-3 h-40 px-2 pt-2">
              {last7.map((d, idx) => {
                const hNew = d.newWords > 0 ? Math.max(16, Math.round((d.newWords / maxDayVal) * 100)) : 8;
                const hRev = d.reviewed > 0 ? Math.max(14, Math.round((d.reviewed / maxDayVal) * 100)) : 7;
                const hErr = d.wrong > 0 ? Math.max(12, Math.round((d.wrong / maxDayVal) * 100)) : 0;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <div className="flex flex-col items-center justify-end gap-1.5 h-28 w-2.5">
                      {hErr > 0 && (
                        <div
                          className="w-full rounded-full transition-all"
                          style={{ height: `${Math.min(28, hErr)}%`, background: 'linear-gradient(180deg, #ff8a65, #ff5e3a)' }}
                          title={`错词 ${d.wrong}`}
                        />
                      )}
                      <div
                        className="w-full rounded-full transition-all"
                        style={{
                          height: `${Math.min(48, hRev)}%`,
                          background: 'linear-gradient(180deg, #9c86ff, #6d55fa)',
                          opacity: d.reviewed > 0 ? 1 : 0.16,
                        }}
                        title={`复习 ${d.reviewed}`}
                      />
                      <div
                        className="w-full rounded-full transition-all"
                        style={{
                          height: `${Math.min(48, hNew)}%`,
                          background: 'linear-gradient(180deg, #5cd3ff, #26a8f5)',
                          opacity: d.newWords > 0 ? 1 : 0.16,
                        }}
                        title={`新学 ${d.newWords}`}
                      />
                    </div>
                    <span className="text-[10px] font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="md:col-span-5 space-y-3.5">
              {[
                { label: '累计已学词汇', val: `${report?.overview.total_learned ?? plan?.total_learned ?? 0}`, unit: '词', color: '#26a8f5', path: 'M2 14 C10 10, 18 13, 34 4' },
                { label: '完全掌握 / 标熟', val: `${report?.overview.mastered ?? 0}`, unit: '词', color: '#0ea572', path: 'M2 13 C12 12, 22 7, 34 3' },
                { label: '综合答题正确率', val: `${report?.overview.accuracy ?? 100}%`, unit: '', color: '#6d55fa', path: 'M2 10 C12 6, 22 10, 34 4' },
                { label: '待攻克错词本', val: `${plan?.wrongbook_count ?? 0}`, unit: '词', color: '#ff6e48', path: 'M2 6 C12 9, 24 8, 34 13' },
              ].map((m) => (
                <div key={m.label} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: m.color }} />
                    <div>
                      <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>{m.label}</div>
                      <div className="font-display text-sm font-extrabold tabular-nums">
                        {m.val}
                        {m.unit && <span className="text-[11px] font-normal ml-0.5" style={{ color: 'var(--text-muted)' }}>{m.unit}</span>}
                      </div>
                    </div>
                  </div>
                  <svg viewBox="0 0 36 18" className="w-11 h-5 shrink-0">
                    <path d={m.path} fill="none" stroke={m.color} strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Wordbook Shelf (Shows active + featured books cleanly + 1-click 13-Book Library Picker!) */}
        <section className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h3 className="font-display text-base font-extrabold">
              我的词书课程
              <span className="text-xs font-medium ml-2" style={{ color: 'var(--text-muted)' }}>
                内置 & 挂载共 {wordbooks.length} 本
              </span>
            </h3>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLibraryOpen(true)}
                className="text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:underline"
                style={{ color: 'var(--coral)' }}
              >
                <Library className="w-3.5 h-3.5" />
                切换全部词库 ({wordbooks.length})
              </button>
              <button
                type="button"
                onClick={onOpenPortal}
                className="text-xs font-bold cursor-pointer hover:underline"
                style={{ color: 'var(--brand)' }}
              >
                导入自定义 →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(() => {
              // Show active book first + up to 3 featured / learned books so Dashboard always stays airy!
              const sorted = [...wordbooks].sort((a, b) => {
                if (a.id === activeBook?.id) return -1;
                if (b.id === activeBook?.id) return 1;
                const aScore = (a.learned_count || 0) * 10 + (a.id === 'gaokao-4600' || a.id === 'ielts-core' ? 5 : 0);
                const bScore = (b.learned_count || 0) * 10 + (b.id === 'gaokao-4600' || b.id === 'ielts-core' ? 5 : 0);
                return bScore - aScore;
              });
              return sorted.slice(0, 4);
            })().map((wb, idx) => {
              const isCurrent = wb.id === activeBook?.id;
              const learned = wb.learned_count || 0;
              const pct = wb.total_words > 0 ? Math.round((learned * 100) / wb.total_words) : 0;
              const spineBg =
                idx === 0
                  ? 'linear-gradient(135deg, #ff8562, #f59e0b)'
                  : idx === 1
                    ? 'linear-gradient(135deg, #866eff, #38bdf8)'
                    : idx === 2
                      ? 'linear-gradient(135deg, #34d399, #0ea5e9)'
                      : 'linear-gradient(135deg, #f472b6, #a855f7)';

              return (
                <div
                  key={wb.id}
                  onClick={() => onChangeBook(wb.id)}
                  className="astra-card astra-card-interactive astra-specular rounded-[24px] p-5 cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="astra-squircle w-11 h-11 text-white shrink-0" style={{ background: spineBg }}>
                      {idx % 2 === 0 ? <BookOpen className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-display text-base font-extrabold truncate">{wb.name}</div>
                        {isCurrent && (
                          <span
                            className="text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0"
                            style={{ background: 'var(--coral-soft)', color: 'var(--coral)' }}
                          >
                            主修中
                          </span>
                        )}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {wb.level || wb.category} · {wb.total_words.toLocaleString()} 词
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                        <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
                        已学 <strong className="tabular-nums">{learned}</strong> 词
                      </span>
                      <span className="tabular-nums font-bold" style={{ color: isCurrent ? 'var(--coral)' : 'var(--brand)' }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full astra-inset overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${learned > 0 ? Math.max(5, pct) : 0}%`, background: spineBg }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* ==================== RIGHT RAIL (4 cols) ==================== */}
      <div className="xl:col-span-4 space-y-6">
        {/* Sleek Search Bar + Tactile Circular Controls */}
        <div className="flex items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (quickSearch.trim()) onOpenWordbookSearch(quickSearch.trim());
            }}
            className="flex-1 astra-inset rounded-full px-4 py-2.5 flex items-center gap-2"
          >
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder="搜词 / 释义..."
              className="w-full bg-transparent text-xs sm:text-sm outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
          </form>

          <button
            type="button"
            onClick={onQuickToggleAccent}
            className="astra-card rounded-full px-3 py-2.5 text-[11px] font-bold cursor-pointer shrink-0 inline-flex items-center gap-1 hover:scale-105 transition-transform"
            title="切换默认美音 / 英音"
          >
            <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
            {user.accent.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={onQuickToggleStyle}
            className="astra-card rounded-full px-3 py-2.5 text-[11px] font-bold cursor-pointer shrink-0 inline-flex items-center gap-1 hover:scale-105 transition-transform"
            title={`当前：${getStyleShortLabel(user.theme_style)}（点击循环切换 12 套风格）`}
          >
            <Layers className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
            <span className="hidden sm:inline">{getStyleShortLabel(user.theme_style)}</span>
          </button>

          <button
            type="button"
            onClick={onQuickToggleMode}
            className="astra-card rounded-full p-2.5 cursor-pointer shrink-0 hover:scale-105 transition-transform"
            title="切换明暗色调"
          >
            {user.theme_mode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Claymorphic Pastel Practice Tiles */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display text-sm font-extrabold">今日快捷练习</h3>
            <button
              type="button"
              onClick={() => onOpenTab('review')}
              className="text-xs font-bold cursor-pointer hover:underline"
              style={{ color: 'var(--coral)' }}
            >
              记忆曲线
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() =>
                plan?.due_review_count
                  ? onStartStudy('ebbinghaus_review', activeBook?.id || user.active_book_id)
                  : onOpenTab('review')
              }
              className="astra-tile-peach astra-specular rounded-[24px] p-4 text-left flex flex-col justify-between min-h-[132px] cursor-pointer hover:-translate-y-1 transition-transform"
            >
              <div
                className="astra-squircle w-9 h-9 text-white"
                style={{ background: 'linear-gradient(135deg, #ff8a65, #ff5e3a)' }}
              >
                <BrainCircuit className="w-4.5 h-4.5" />
              </div>
              <div className="mt-3">
                <div className="font-display text-sm font-extrabold" style={{ color: 'var(--coral)' }}>
                  智能复习
                </div>
                <div className="flex items-center justify-between text-xs font-bold mt-1 tabular-nums">
                  <span>{plan?.due_review_count || 0} 词待复</span>
                  <ArrowRight className="w-3.5 h-3.5" style={{ color: 'var(--coral)' }} />
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                plan?.wrongbook_count
                  ? onStartStudy('wrongbook_drill', 'ALL')
                  : onOpenTab('wrongbook')
              }
              className="astra-tile-lavender astra-specular rounded-[24px] p-4 text-left flex flex-col justify-between min-h-[132px] cursor-pointer hover:-translate-y-1 transition-transform"
            >
              <div
                className="astra-squircle w-9 h-9 text-white"
                style={{ background: 'linear-gradient(135deg, #8f7bff, #6448f5)' }}
              >
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
              <div className="mt-3">
                <div className="font-display text-sm font-extrabold" style={{ color: 'var(--brand)' }}>
                  错词消灭战
                </div>
                <div className="flex items-center justify-between text-xs font-bold mt-1 tabular-nums">
                  <span>{plan?.wrongbook_count || 0} 词待清</span>
                  <ArrowRight className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* Whisper-Clean Hairline 6-Step Schedule (No noisy nested box-in-box!) */}
        <section className="astra-panel astra-specular astra-glass-shimmer rounded-[28px] p-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <div>
              <h3 className="font-display text-sm font-extrabold">今日闯关日程</h3>
              <div className="text-[11px] mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {activeUnit} · 进度 {plan?.completed_steps || 0} / {plan?.total_steps || 6}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenTab('plan')}
              className="text-xs font-bold cursor-pointer hover:underline"
              style={{ color: 'var(--brand)' }}
            >
              全部展开
            </button>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--surface-divider)' }}>
            {(plan?.steps || []).map((step, idx) => {
              const isCurrent = idx === nextStepIdx || (nextStepIdx === -1 && idx === 0);
              const isPassed = step.status === 'passed';
              const dotColor = isPassed ? '#0ea572' : idx < 2 ? '#f59e0b' : idx < 4 ? '#26a8f5' : '#6d55fa';

              return (
                <button
                  key={step.step_type}
                  type="button"
                  onClick={() =>
                    onStartStudy(step.step_type, activeBook?.id || user.active_book_id, activeUnit || undefined)
                  }
                  className={`w-full py-3 px-2.5 text-left flex items-center gap-3 cursor-pointer transition-all rounded-2xl ${
                    isCurrent ? 'my-1' : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                  style={
                    isCurrent
                      ? {
                          background: 'var(--brand-soft)',
                          borderColor: 'transparent',
                        }
                      : { borderColor: 'var(--surface-divider)' }
                  }
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      background: dotColor,
                      boxShadow: isCurrent ? `0 0 0 4px ${dotColor}30` : 'none',
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate flex items-center gap-1.5">
                      <span>{step.title} · {step.subtitle}</span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: isPassed ? 'var(--success)' : 'var(--text-muted)' }}>
                      {isPassed ? `已通过 · ${step.best_score}分` : isCurrent ? '推荐下一步 · 点击进入' : step.is_test ? '90 分通关测验' : '含错词回炉'}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: isCurrent ? 'var(--brand)' : 'var(--text-muted)' }} />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Full 16-Wordbook Library Selector Modal — Portaled cleanly to document.body */}
      {libraryModal}
    </div>
  );
};
