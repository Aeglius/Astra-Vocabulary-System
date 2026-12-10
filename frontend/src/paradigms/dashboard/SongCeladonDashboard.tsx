import React from 'react';
import { ArrowRight, Layers, Moon, Search, Sun } from 'lucide-react';
import { AnimatedNumber } from '../../components/MotionPrimitives';
import { getStyleShortLabel } from '../../lib/presets';
import type { ParadigmDashboardProps } from './types';

export const SongCeladonDashboard: React.FC<ParadigmDashboardProps> = ({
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
  onQuickSearchChange,
  onQuickSearchSubmit,
  onOpenLibrary,
  onStartStudy,
  onChangeBook,
  onOpenTab,
  onOpenPortal,
  onQuickToggleStyle,
  onQuickToggleMode,
  onQuickToggleAccent,
}) => {
  const dueCount = plan?.due_review_count || 0;
  const wrongCount = plan?.wrongbook_count || 0;
  const accuracy = report?.overview.accuracy ?? 100;
  const totalLearned = report?.overview.total_learned ?? plan?.total_learned ?? 0;
  const mastered = report?.overview.mastered ?? 0;

  return (
    <div className="max-w-[1120px] mx-auto pt-4 sm:pt-8 pb-16 space-y-16 celadon-enter">
      {/* PRIMARY GALLERY STAGE: Open Moon-White Silk (Left) + Solitary Porcelain Tablet (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        {/* LEFT 7 COLS: Unframed Breathing Silk Space */}
        <div className="lg:col-span-7 space-y-11">
          {/* Serene Editorial Opening */}
          <section className="space-y-5">
            <div className="font-mono text-xs tracking-[0.2em] uppercase" style={{ color: 'var(--text-muted)' }}>
              {activeBook?.name || 'ASTRA LEXICON'} · {activeUnit || 'UNIT 01'}
            </div>

            <h1 className="font-display text-4xl sm:text-[48px] font-light tracking-[-0.015em] leading-[1.22]">
              {dueCount > 0 ? (
                <>
                  有 <span className="tabular-nums font-normal" style={{ color: 'var(--brand)' }}>{dueCount}</span> 词临近遗忘，
                  <span className="block mt-1 opacity-75">静候重逢。</span>
                </>
              ) : (
                <>
                  {activeUnit || '今日词章'}，
                  <span className="block mt-1 opacity-70">从容启卷。</span>
                </>
              )}
            </h1>

            <div className="flex flex-wrap items-center gap-6 pt-3">
              <button
                type="button"
                onClick={() =>
                  dueCount > 0 && activeBook
                    ? onStartStudy('ebbinghaus_review', activeBook.id)
                    : onStartStudy('recognize_learn', activeBook?.id || user.active_book_id, activeUnit || undefined)
                }
                className="px-7 py-2.5 rounded-full text-sm font-normal tracking-wide inline-flex items-center gap-2.5 cursor-pointer transition-opacity hover:opacity-85"
                style={{ background: 'var(--cta-bg)', color: 'var(--cta-fg)' }}
              >
                <span>{dueCount > 0 ? `启卷复习 (${dueCount})` : '启卷学习新课'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenLibrary}
                className="text-sm pb-0.5 border-b cursor-pointer transition-opacity hover:opacity-65"
                style={{ borderColor: 'var(--surface-border-strong)', color: 'var(--text-primary)' }}
              >
                藏书 ({wordbooks.length})
              </button>

              <button
                type="button"
                onClick={() => onOpenTab('plan')}
                className="text-sm cursor-pointer transition-opacity hover:opacity-65"
                style={{ color: 'var(--text-secondary)' }}
              >
                六步卷轴 →
              </button>
            </div>
          </section>

          {/* Borderless Hairline Six-Step Scroll (Soft Dissolving Celadon Haze!) */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between font-mono text-[11px] tracking-[0.18em] uppercase" style={{ color: 'var(--text-muted)' }}>
              <span>SIX STEPS · {plan?.completed_steps || 0} / {plan?.total_steps || 6}</span>
              <span>点击即入</span>
            </div>

            <div className="border-t" style={{ borderColor: 'var(--surface-divider)' }}>
              {(plan?.steps || []).map((step, idx) => {
                const isCurrent = idx === nextStepIdx || (nextStepIdx === -1 && idx === 0);
                const isPassed = step.status === 'passed';
                return (
                  <button
                    key={step.step_type}
                    type="button"
                    onClick={() =>
                      onStartStudy(step.step_type, activeBook?.id || user.active_book_id, activeUnit || undefined)
                    }
                    className={`celadon-choice astra-stagger astra-press w-full py-3.5 px-2 text-left flex items-center justify-between gap-4 cursor-pointer ${
                      isCurrent ? 'is-mist' : ''
                    }`}
                    style={{ ['--stagger-i' as string]: idx }}
                  >
                    <div className="flex items-baseline gap-4 min-w-0">
                      <span className="font-mono text-xs shrink-0" style={{ color: isCurrent ? 'var(--brand)' : 'var(--text-muted)' }}>
                        0{idx + 1}
                      </span>
                      <span className="text-sm sm:text-[15px] font-normal truncate">
                        {step.title}
                        <span className="text-xs ml-3 opacity-60">{step.subtitle}</span>
                      </span>
                    </div>

                    <span className="flex items-center gap-2.5 shrink-0 text-xs" style={{ color: isPassed ? 'var(--success)' : isCurrent ? 'var(--brand)' : 'var(--text-muted)' }}>
                      <span>{isPassed ? `已过 · ${step.best_score}` : isCurrent ? '推荐此步' : step.is_test ? '90分达标' : '回炉巩固'}</span>
                      {isCurrent && <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--coral)' }} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT 5 COLS: ONE Solitary Floating Porcelain Tablet (Generous Air Around It!) */}
        <aside className="lg:col-span-5 flex justify-end">
          <div className="celadon-porcelain-card w-full max-w-[360px] p-8 sm:p-10 text-center space-y-7">
            <div className="space-y-3">
              <div className="text-xs tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
                Retention · 记忆曲线
              </div>
              <div className="flex justify-center py-1">
                <svg viewBox="0 0 220 88" className="w-full max-w-[210px] h-22 overflow-visible">
                  <defs>
                    <radialGradient id="celadonHaloV2" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <ellipse cx="110" cy="46" rx="84" ry="34" fill="url(#celadonHaloV2)" />
                  <path
                    d="M 18 14 C 38 14, 56 46, 88 62 C 122 78, 166 80, 202 81"
                    fill="none"
                    stroke="var(--text-primary)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    opacity="0.8"
                    className="celadon-brush-path"
                  />
                </svg>
              </div>
            </div>

            <div className="border-t pt-6 space-y-1.5" style={{ borderColor: 'var(--surface-divider)' }}>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Exam countdown
              </div>
              <div className="font-display text-6xl font-light tracking-tight tabular-nums leading-none pt-1">
                <AnimatedNumber value={examDays} durationMs={640} />
              </div>
              <div className="font-mono text-[11px] tracking-[0.2em] uppercase pt-1" style={{ color: 'var(--text-muted)' }}>
                DAYS REMAINING
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-y py-4 text-center" style={{ borderColor: 'var(--surface-divider)' }}>
              <div>
                <div className="font-display text-base font-normal tabular-nums"><AnimatedNumber value={totalLearned} /></div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>已阅</div>
              </div>
              <div className="border-x" style={{ borderColor: 'var(--surface-divider)' }}>
                <div className="font-display text-base font-normal tabular-nums"><AnimatedNumber value={mastered} /></div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>掌握</div>
              </div>
              <div>
                <div className="font-display text-base font-normal tabular-nums"><AnimatedNumber value={accuracy} decimals={1} suffix="%" /></div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>留存</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-6 text-xs pt-1">
              <button
                type="button"
                onClick={() => (dueCount > 0 && activeBook ? onStartStudy('ebbinghaus_review', activeBook.id) : onOpenTab('review'))}
                className="cursor-pointer hover:opacity-70 transition-opacity"
                style={{ color: 'var(--brand)' }}
              >
                智能复习 · {dueCount}
              </button>
              <span className="opacity-25">|</span>
              <button
                type="button"
                onClick={() => (wrongCount > 0 ? onStartStudy('wrongbook_drill', 'ALL') : onOpenTab('wrongbook'))}
                className="cursor-pointer hover:opacity-70 transition-opacity inline-flex items-center gap-1.5"
                style={{ color: 'var(--text-primary)' }}
              >
                {wrongCount > 0 && <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--coral)' }} />}
                <span>错词修习 · {wrongCount}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* LOWER QUIET CATALOGUE & INK HORIZON (Clean Below-Fold Breathing Rhythm) */}
      <section className="pt-8 border-t grid grid-cols-1 lg:grid-cols-12 gap-12 items-start" style={{ borderColor: 'var(--surface-divider)' }}>
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[11px] tracking-[0.2em] uppercase" style={{ color: 'var(--text-muted)' }}>
              案头词卷 · ARCHIVE
            </span>
            <form onSubmit={onQuickSearchSubmit} className="flex items-center gap-1.5 border-b pb-0.5 text-xs" style={{ borderColor: 'var(--surface-border)' }}>
              <Search className="w-3.5 h-3.5 opacity-55" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => onQuickSearchChange(e.target.value)}
                placeholder="寻词 / 释义..."
                className="w-32 bg-transparent outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-3">
            {featuredBooks.map((wb, i) => {
              const isCurrent = wb.id === activeBook?.id;
              const learned = wb.learned_count || 0;
              const pct = wb.total_words > 0 ? Math.round((learned * 100) / wb.total_words) : 0;
              return (
                <button
                  key={wb.id}
                  type="button"
                  onClick={() => onChangeBook(wb.id)}
                  className="celadon-choice py-3 px-2 text-left cursor-pointer space-y-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-normal">
                      <span className="font-mono text-xs mr-2 opacity-50">0{i + 1}</span>
                      {wb.name}
                    </span>
                    {isCurrent && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: 'var(--coral)' }} />}
                  </div>
                  <div className="flex items-center justify-between font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    <span>{wb.total_words.toLocaleString()} 词</span>
                    <span>{pct}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Minimal 7-Day Bamboo-Stem Ink Cadence + Quiet Preferences */}
        <div className="lg:col-span-5 space-y-6 lg:pl-8">
          <div className="space-y-3">
            <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>
              <span>七日墨迹</span>
              <button type="button" onClick={onOpenPortal} className="cursor-pointer hover:underline" style={{ color: 'var(--brand)' }}>
                学情报告 →
              </button>
            </div>
            <div className="flex items-end justify-between gap-3 h-14 px-1">
              {last7.map((d, idx) => {
                const tot = d.newWords + d.reviewed;
                const h = tot > 0 ? Math.max(20, Math.round((tot / maxDayVal) * 100)) : 8;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full flex flex-col items-center justify-end h-9">
                      {d.wrong > 0 && <span className="w-1.5 h-1.5 rounded-full mb-1" style={{ background: 'var(--coral)' }} />}
                      <div className="w-[2.5px] rounded-full" style={{ height: `${h}%`, background: tot > 0 ? 'var(--brand)' : 'var(--surface-divider)' }} />
                    </div>
                    <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{d.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-4 text-xs pt-2" style={{ color: 'var(--text-muted)' }}>
            <button type="button" onClick={onQuickToggleAccent} className="cursor-pointer hover:opacity-75 font-mono">{user.accent.toUpperCase()}</button>
            <button type="button" onClick={onQuickToggleStyle} className="cursor-pointer hover:opacity-75 inline-flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
              <span>{getStyleShortLabel(user.theme_style)}</span>
            </button>
            <button type="button" onClick={onQuickToggleMode} className="cursor-pointer hover:opacity-75">
              {user.theme_mode === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// WORLD C · 11 独立电影画廊志 (Airy A24 / MUBI Screening Room)

export default SongCeladonDashboard;
