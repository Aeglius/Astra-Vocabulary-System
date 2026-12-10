import React from 'react';
import { ArrowUpRight, Moon, Play, Search, Sun } from 'lucide-react';
import { getStyleShortLabel } from '../../lib/presets';
import type { ParadigmDashboardProps } from './types';

export const CinemaMonographDashboard: React.FC<ParadigmDashboardProps> = ({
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

  return (
    <div className="max-w-[1160px] mx-auto pb-12 space-y-14 cinema-dissolve">
      {/* ACT I: Uncluttered 2.39:1 Spotlight Screening Stage (Maximum Theater Breathing Room) */}
      <section
        className="cinema-spotlight border-y py-12 sm:py-16 px-6 text-center space-y-7"
        style={{ borderColor: 'var(--surface-divider)' }}
      >
        <div className="inline-flex items-center gap-2.5 font-mono text-xs tracking-[0.24em] uppercase" style={{ color: 'var(--text-muted)' }}>
          <span className="w-2 h-2 rounded-full cinema-rec-dot" style={{ background: 'var(--coral)' }} />
          <span style={{ color: 'var(--coral)' }}>NOW SCREENING</span>
          <span>· {activeUnit || 'UNIT 01'}</span>
        </div>

        <h1 className="font-display text-4xl sm:text-6xl font-light tracking-[-0.015em] leading-[1.1]">
          {dueCount > 0 ? `${dueCount} Entries Due` : activeBook?.name || 'Astra Monograph'}
        </h1>

        <p className="font-mono text-xs tracking-[0.18em] uppercase" style={{ color: 'var(--text-secondary)' }}>
          {activeBook?.name} · REELS {plan?.completed_steps || 0}/{plan?.total_steps || 6} · RETENTION {accuracy}% · T-{examDays}D
        </p>

        <div className="flex flex-wrap items-center justify-center gap-5 pt-2">
          <button
            type="button"
            onClick={() =>
              dueCount > 0 && activeBook
                ? onStartStudy('ebbinghaus_review', activeBook.id)
                : onStartStudy('recognize_learn', activeBook?.id || user.active_book_id, activeUnit || undefined)
            }
            className="px-7 py-3 text-xs font-mono tracking-[0.2em] uppercase inline-flex items-center gap-2.5 cursor-pointer transition-opacity hover:opacity-85"
            style={{ background: 'var(--cta-bg)', color: 'var(--cta-fg)' }}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{dueCount > 0 ? `START REVIEW (${dueCount})` : 'BEGIN SCREENING'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLibrary}
            className="px-5 py-3 border text-xs font-mono tracking-[0.18em] uppercase cursor-pointer transition-opacity hover:opacity-75"
            style={{ borderColor: 'var(--surface-border-strong)', color: 'var(--text-primary)' }}
          >
            ARCHIVE ({wordbooks.length})
          </button>
        </div>
      </section>

      {/* ACT II: Airy Festival Programme (Left 7) + Silver-Halide Exposure Log (Right 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b font-mono text-xs tracking-[0.2em] uppercase" style={{ borderColor: 'var(--surface-divider)', color: 'var(--text-muted)' }}>
            <span>PROGRAMME · 6 REELS</span>
            <button type="button" onClick={() => onOpenTab('plan')} className="cursor-pointer hover:opacity-75">
              FULL SCHEDULE →
            </button>
          </div>

          <div className="space-y-1">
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
                  className="cinema-sub-choice astra-stagger astra-press w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 cursor-pointer"
                  style={
                    isCurrent
                      ? { background: 'var(--surface-hover)', borderColor: 'var(--surface-border)', ['--stagger-i' as string]: idx }
                      : { ['--stagger-i' as string]: idx }
                  }
                >
                  <div className="flex items-baseline gap-4 min-w-0">
                    <span className="font-mono text-xs shrink-0" style={{ color: 'var(--text-muted)' }}>0{idx + 1}</span>
                    <span className="text-sm sm:text-[15px] font-normal truncate">
                      {step.title}
                      <span className="text-xs ml-3 opacity-55">{step.subtitle}</span>
                    </span>
                  </div>
                  <span className="font-mono text-xs shrink-0 inline-flex items-center gap-2" style={{ color: isPassed ? 'var(--success)' : isCurrent ? 'var(--coral)' : 'var(--text-muted)' }}>
                    {isCurrent && <span className="w-1.5 h-1.5 rounded-full cinema-rec-dot" style={{ background: 'var(--coral)' }} />}
                    {isPassed ? `PASS ${step.best_score}` : isCurrent ? 'NEXT' : step.is_test ? '≥90' : 'DRILL'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <aside className="lg:col-span-5 space-y-8">
          {/* Monochrome Silver-Halide 7-Day Exposure Timeline */}
          <div className="space-y-4">
            <div className="flex items-center justify-between font-mono text-xs tracking-[0.18em] uppercase" style={{ color: 'var(--text-muted)' }}>
              <span>35MM EXPOSURE LOG</span>
              <button type="button" onClick={onOpenPortal} className="cursor-pointer hover:underline">REPORT ↗</button>
            </div>
            <div className="flex items-end justify-between gap-3 h-24 pt-2">
              {last7.map((d, i) => {
                const tot = d.newWords + d.reviewed;
                const h = tot > 0 ? Math.max(16, Math.round((tot / maxDayVal) * 100)) : 8;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center justify-end gap-2 h-full">
                    <div className="w-full flex flex-col items-center justify-end h-16">
                      {d.wrong > 0 && <div className="w-1.5 h-1.5 mb-1" style={{ background: 'var(--coral)' }} />}
                      <div className="w-1.5" style={{ height: `${h}%`, background: 'var(--text-primary)', opacity: tot > 0 ? 0.85 : 0.16 }} />
                    </div>
                    <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{d.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="cinema-ticks w-full" style={{ color: 'var(--text-primary)' }} />
          </div>

          {/* Quiet Director Cuts */}
          <div className="border-y divide-y" style={{ borderColor: 'var(--surface-divider)' }}>
            <button
              type="button"
              onClick={() => (dueCount > 0 && activeBook ? onStartStudy('ebbinghaus_review', activeBook.id) : onOpenTab('review'))}
              className="w-full py-4 text-left flex items-center justify-between cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--surface-divider)' }}
            >
              <span className="text-sm font-normal">智能遗忘曲线复习 · {dueCount} 词</span>
              <ArrowUpRight className="w-4 h-4 opacity-55" />
            </button>
            <button
              type="button"
              onClick={() => (wrongCount > 0 ? onStartStudy('wrongbook_drill', 'ALL') : onOpenTab('wrongbook'))}
              className="w-full py-4 text-left flex items-center justify-between cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--surface-divider)' }}
            >
              <span className="text-sm font-normal inline-flex items-center gap-2">
                {wrongCount > 0 && <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--coral)' }} />}
                专属错词重剪特辑 · {wrongCount} 词
              </span>
              <ArrowUpRight className="w-4 h-4 opacity-55" />
            </button>
          </div>

          {/* Minimal Slate Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
            <form onSubmit={onQuickSearchSubmit} className="flex items-center gap-1.5 border-b pb-0.5" style={{ borderColor: 'var(--surface-border)' }}>
              <Search className="w-3.5 h-3.5 opacity-60" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => onQuickSearchChange(e.target.value)}
                placeholder="SEARCH..."
                className="w-28 bg-transparent outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </form>
            <div className="flex items-center gap-3.5">
              <button type="button" onClick={onQuickToggleAccent} className="cursor-pointer hover:opacity-75">{user.accent.toUpperCase()}</button>
              <button type="button" onClick={onQuickToggleStyle} className="cursor-pointer hover:opacity-75">{getStyleShortLabel(user.theme_style)}</button>
              <button type="button" onClick={onQuickToggleMode} className="cursor-pointer hover:opacity-75">
                {user.theme_mode === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* ACT III: Bottom 35mm Contact-Sheet Wordbook Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between pb-2 border-b font-mono text-xs tracking-[0.2em] uppercase" style={{ borderColor: 'var(--surface-divider)', color: 'var(--text-muted)' }}>
          <span>CONTACT SHEET · REELS</span>
          <button type="button" onClick={onOpenLibrary} className="cursor-pointer hover:underline" style={{ color: 'var(--coral)' }}>
            ALL {wordbooks.length} →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredBooks.map((wb, idx) => {
            const isCurrent = wb.id === activeBook?.id;
            const learned = wb.learned_count || 0;
            const pct = wb.total_words > 0 ? Math.round((learned * 100) / wb.total_words) : 0;
            return (
              <button
                key={wb.id}
                type="button"
                onClick={() => onChangeBook(wb.id)}
                className="cinema-contact-frame border p-4 text-left cursor-pointer flex flex-col justify-between gap-4 transition-colors"
                style={{
                  borderColor: isCurrent ? 'var(--surface-border-strong)' : 'var(--surface-divider)',
                  background: isCurrent ? 'var(--surface-hover)' : 'transparent',
                }}
              >
                <div className="flex items-center justify-between font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  <span>FRAME 0{idx + 1}</span>
                  <span style={{ color: isCurrent ? 'var(--coral)' : undefined }}>{isCurrent ? '● ON AIR' : `${pct}%`}</span>
                </div>
                <div className="font-display text-sm font-normal truncate">{wb.name}</div>
                <div className="h-[1.5px] w-full" style={{ background: 'var(--surface-divider)' }}>
                  <div className="h-full" style={{ width: `${learned > 0 ? Math.max(4, pct) : 0}%`, background: isCurrent ? 'var(--coral)' : 'var(--text-primary)' }} />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// WORLD D · 12 墨水点阵 LivePaper (Airy Nothing OS × Daylight Hardware Desktop)

export default CinemaMonographDashboard;
