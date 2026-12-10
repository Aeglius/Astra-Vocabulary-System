import React from 'react';
import { Check, Moon, Play, Search, Sun, Volume2 } from 'lucide-react';
import { DotMatrixRing, DotMatrixText } from '../../components/DotMatrixDisplay';
import { getStyleShortLabel } from '../../lib/presets';
import type { ParadigmDashboardProps } from './types';

export const LivePaperDotDashboard: React.FC<ParadigmDashboardProps> = ({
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

  return (
    <div className="max-w-[1160px] mx-auto pt-2 pb-12 space-y-6 livepaper-settle">
      {/* ROW 1: Airy Hardware Instrument Cluster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          className="lg:col-span-7 border rounded-[24px] p-7 sm:p-8 flex flex-col justify-between gap-7"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <DotMatrixText text="TODAY" dotSize={2.4} gap={1.2} />
              <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                / {activeUnit || 'UNIT 01'}
              </span>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
              <button type="button" onClick={onQuickToggleAccent} className="px-2.5 py-1 rounded-full border cursor-pointer inline-flex items-center gap-1" style={{ borderColor: 'var(--surface-border)' }}>
                <Volume2 className="w-3 h-3" style={{ color: 'var(--brand)' }} />
                {user.accent.toUpperCase()}
              </button>
              <button type="button" onClick={onQuickToggleStyle} className="px-2.5 py-1 rounded-full border cursor-pointer" style={{ borderColor: 'var(--surface-border)' }}>
                {getStyleShortLabel(user.theme_style)}
              </button>
              <button type="button" onClick={onQuickToggleMode} className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer" style={{ borderColor: 'var(--surface-border)' }}>
                {user.theme_mode === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-6">
            <div className="space-y-2 max-w-md">
              <h1 className="font-display text-2xl sm:text-[32px] font-medium tracking-[-0.02em] leading-snug">
                {dueCount > 0 ? `${dueCount} 词已抵达复习点` : activeBook?.name || 'Astra LivePaper'}
              </h1>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                新学 <span className="font-mono">{plan?.today.new_words || 0}</span> · 复习 <span className="font-mono">{plan?.today.reviewed_words || 0}</span> · 累计 <span className="font-mono">{totalLearned}</span> 词
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                dueCount > 0 && activeBook
                  ? onStartStudy('ebbinghaus_review', activeBook.id)
                  : onStartStudy('recognize_learn', activeBook?.id || user.active_book_id, activeUnit || undefined)
              }
              className="w-16 h-16 rounded-full flex items-center justify-center text-white cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
              style={{ background: 'var(--brand)' }}
              title={dueCount > 0 ? '开始智能复习' : '开始今日新课'}
            >
              <Play className="w-6 h-6 fill-current ml-0.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3 border-t" style={{ borderColor: 'var(--surface-divider)' }}>
            <form
              onSubmit={onQuickSearchSubmit}
              className="flex-1 min-w-[160px] rounded-full border px-3.5 py-2 flex items-center gap-2"
              style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-inset)' }}
            >
              <Search className="w-3.5 h-3.5 shrink-0 opacity-50" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => onQuickSearchChange(e.target.value)}
                placeholder="搜词 / 释义..."
                className="w-full bg-transparent text-xs outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </form>
            <button type="button" onClick={onOpenLibrary} className="px-4 py-2 rounded-full border text-xs font-mono cursor-pointer" style={{ borderColor: 'var(--surface-border-strong)' }}>
              DECKS ({wordbooks.length})
            </button>
            <button type="button" onClick={() => onOpenTab('plan')} className="px-4 py-2 rounded-full text-xs font-mono cursor-pointer" style={{ background: 'var(--cta-bg)', color: 'var(--cta-fg)' }}>
              PLAN →
            </button>
          </div>
        </section>

        {/* 24-Dot Radial Gauge Widget (3 cols) */}
        <section
          className="lg:col-span-3 border rounded-[24px] p-6 flex flex-col items-center justify-between gap-4"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
        >
          <div className="w-full flex items-center justify-between font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span>RETENTION</span>
            <span className="w-2 h-2 rounded-full" style={{ background: 'var(--brand)' }} />
          </div>
          <DotMatrixRing percent={accuracy} size={132} dots={24} />
          <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {report?.overview.mastered ?? 0} MASTERED
          </div>
        </section>

        {/* 5x7 Dot-Matrix Exam Countdown Widget (2 cols) */}
        <section
          className="lg:col-span-2 border rounded-[24px] p-6 flex flex-col items-center justify-between gap-4 text-center"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
        >
          <div className="w-full font-mono text-[11px] text-left" style={{ color: 'var(--text-muted)' }}>EXAM</div>
          <DotMatrixText text={`${examDays}D`} dotSize={3.1} gap={1.4} accentLast />
          <div className="space-y-1.5 w-full pt-2 border-t" style={{ borderColor: 'var(--surface-divider)' }}>
            <div className="flex items-center justify-center gap-1.5">
              {Array.from({ length: 7 }).map((_, i) => {
                const activeCount = Math.min(7, Math.max(1, user.streak_days));
                const isLast = i === activeCount - 1;
                return (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ background: isLast ? 'var(--brand)' : i < activeCount ? 'var(--text-primary)' : 'var(--surface-border)' }}
                  />
                );
              })}
            </div>
            <div className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{user.streak_days}D STREAK</div>
          </div>
        </section>
      </div>

      {/* ROW 2: 2x3 Mechanical Switch Matrix + 7x6 Perforated Dot-Matrix Activity LED Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          className="lg:col-span-7 border rounded-[24px] p-6 sm:p-7 space-y-5"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
        >
          <div className="flex items-center justify-between font-mono text-xs">
            <span style={{ color: 'var(--text-muted)' }}>UNIT LOOP · {plan?.completed_steps || 0} / {plan?.total_steps || 6}</span>
            <button type="button" onClick={() => onOpenTab('plan')} className="cursor-pointer hover:underline" style={{ color: 'var(--brand)' }}>
              EXPAND →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
                  className="livepaper-keycap astra-stagger rounded-[18px] border p-4 text-left flex flex-col justify-between gap-4 cursor-pointer hover:-translate-y-0.5"
                  style={
                    isCurrent
                      ? { background: 'var(--text-primary)', color: 'var(--paradigm-canvas)', borderColor: 'var(--text-primary)', ['--stagger-i' as string]: idx }
                      : { background: 'var(--surface-inset)', color: 'var(--text-primary)', borderColor: 'var(--surface-border)', ['--stagger-i' as string]: idx }
                  }
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="opacity-65">0{idx + 1}</span>
                    {isCurrent ? (
                      <span className="w-2 h-2 rounded-full" style={{ background: 'var(--brand)' }} />
                    ) : isPassed ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full opacity-25" style={{ background: 'currentColor' }} />
                    )}
                  </div>
                  <div>
                    <div className="font-display text-sm font-medium">{step.title}</div>
                    <div className="font-mono text-[11px] mt-1 opacity-65">
                      {isPassed ? `PASS ${step.best_score}` : isCurrent ? 'READY' : step.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          className="lg:col-span-5 border rounded-[24px] p-6 sm:p-7 flex flex-col justify-between gap-6"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between font-mono text-xs">
              <span style={{ color: 'var(--text-muted)' }}>7D DOT MATRIX</span>
              <button type="button" onClick={onOpenPortal} className="cursor-pointer hover:underline" style={{ color: 'var(--brand)' }}>
                REPORT →
              </button>
            </div>
            <div className="grid grid-cols-7 gap-2 px-1 py-2">
              {last7.map((d, ci) => {
                const tot = d.newWords + d.reviewed;
                const litDots = tot > 0 ? Math.max(1, Math.min(6, Math.round((tot / maxDayVal) * 6))) : 0;
                return (
                  <div key={ci} className="flex flex-col items-center gap-2">
                    <div className="flex flex-col-reverse gap-1.5">
                      {Array.from({ length: 6 }).map((_, ri) => {
                        const isLit = ri < litDots;
                        const isTopAlert = d.wrong > 0 && ri === Math.max(0, litDots - 1);
                        return (
                          <span
                            key={ri}
                            className="w-2.5 h-2.5 rounded-full livepaper-dot-wave"
                            style={{
                              background: isTopAlert ? 'var(--brand)' : isLit ? 'var(--text-primary)' : 'var(--surface-border)',
                              ['--col' as string]: ci,
                              ['--row' as string]: ri,
                            }}
                          />
                        );
                      })}
                    </div>
                    <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{d.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5 pt-3 border-t" style={{ borderColor: 'var(--surface-divider)' }}>
            <button
              type="button"
              onClick={() => (dueCount > 0 && activeBook ? onStartStudy('ebbinghaus_review', activeBook.id) : onOpenTab('review'))}
              className="rounded-[16px] border p-3.5 text-left cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-inset)' }}
            >
              <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>REVIEW</div>
              <div className="font-mono text-lg font-medium mt-1 tabular-nums">{dueCount}</div>
            </button>

            <button
              type="button"
              onClick={() => (wrongCount > 0 ? onStartStudy('wrongbook_drill', 'ALL') : onOpenTab('wrongbook'))}
              className="rounded-[16px] border p-3.5 text-left cursor-pointer hover:opacity-80"
              style={{ borderColor: wrongCount > 0 ? 'var(--brand)' : 'var(--surface-border)', background: 'var(--surface-inset)' }}
            >
              <div className="font-mono text-[11px] flex items-center justify-between" style={{ color: 'var(--brand)' }}>
                <span>WRONGBOOK</span>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--brand)' }} />
              </div>
              <div className="font-mono text-lg font-medium mt-1 tabular-nums">{wrongCount}</div>
            </button>
          </div>
        </section>
      </div>

      {/* ROW 3: Quiet Cartridge Shelf (12-Dot Progress Meters) */}
      <section
        className="border rounded-[24px] p-6 space-y-4"
        style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
      >
        <div className="flex items-center justify-between font-mono text-xs">
          <span style={{ color: 'var(--text-muted)' }}>DECKS · {wordbooks.length} INSTALLED</span>
          <button type="button" onClick={onOpenLibrary} className="cursor-pointer hover:underline" style={{ color: 'var(--brand)' }}>
            ALL DECKS →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {featuredBooks.map((wb, idx) => {
            const isCurrent = wb.id === activeBook?.id;
            const learned = wb.learned_count || 0;
            const pct = wb.total_words > 0 ? Math.round((learned * 100) / wb.total_words) : 0;
            const filledDots = Math.round((pct / 100) * 12);
            return (
              <button
                key={wb.id}
                type="button"
                onClick={() => onChangeBook(wb.id)}
                className="rounded-[16px] border p-4 text-left cursor-pointer space-y-3"
                style={{
                  borderColor: isCurrent ? 'var(--text-primary)' : 'var(--surface-border)',
                  background: 'var(--surface-inset)',
                }}
              >
                <div className="flex items-center justify-between font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  <span>0{idx + 1}</span>
                  {isCurrent && <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--brand)' }} />}
                </div>
                <div className="font-display text-sm font-medium truncate">{wb.name}</div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 12 }).map((_, di) => (
                      <span
                        key={di}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ background: di < filledDots ? (isCurrent ? 'var(--brand)' : 'var(--text-primary)') : 'var(--surface-border)' }}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{pct}%</span>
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
// WORLD E · 13 终末地工业终端 (Arknights: Endfield Clean-Room White × Monolith × AIC)
// RADICALLY DIFFERENT ARCHITECTURE — ZERO overlap with Song Celadon/Cinema/LivePaper!
//   • Zone 1: Split Jet-Black Monolith Command Slab + Clean-Room White CAD Oscilloscope
//             with live gliding yellow radar scan beam
//   • Zone 2: Horizontal 6-Node Flowing AIC Factory Conveyor Belt (animated power line

export default LivePaperDotDashboard;
