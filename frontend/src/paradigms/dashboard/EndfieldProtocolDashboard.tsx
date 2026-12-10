import React, { useState } from 'react';
import { ArrowRight, Layers, Moon, Play, Search, Sun } from 'lucide-react';
import { AnimatedNumber, ScrambleText } from '../../components/MotionPrimitives';
import { getStyleShortLabel } from '../../lib/presets';
import type { ParadigmDashboardProps } from './types';

export const EndfieldProtocolDashboard: React.FC<ParadigmDashboardProps> = ({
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
  const [cadCoord, setCadCoord] = useState<{ x: number; y: number; px: number; py: number } | null>(null);

  return (
    <div className="max-w-[1260px] mx-auto pb-10 space-y-7">
      {/* ==================== ZONE 1: FULL-WIDTH SPLIT MONOLITH HERO ==================== */}
      <section className="ef-boot-1 grid grid-cols-1 lg:grid-cols-12 gap-0 border" style={{ borderColor: 'var(--surface-border-strong)' }}>
        {/* Left 5 Cols: SOLID JET-BLACK GRAPHITE MONOLITH COMMAND SLAB */}
        <div
          className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6 relative overflow-hidden group"
          style={{ background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}
        >
          {/* Top Diagonal Industrial Hazard Ribbon */}
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] uppercase" style={{ color: 'var(--ef-yellow)' }}>
              <span className="w-2 h-2 ef-signal-blink" style={{ background: 'var(--ef-yellow)' }} />
              <ScrambleText text="DIJIANG PROTOCOL // ACTIVE" triggerKey={activeUnit} />
            </span>
            <span className="w-12 h-2 ef-hazard-stripe ef-hazard-moving shrink-0" />
          </div>

          {/* Stark Monolithic Telemetry Readout */}
          <div className="space-y-2.5">
            <div className="font-mono text-xs tracking-[0.16em]" style={{ color: 'var(--ef-monolith-muted)' }}>
              {activeBook?.name || 'ASTRA LEXICON'} · {activeUnit || 'UNIT 01'}
            </div>
            <div className="flex items-baseline gap-3.5">
              <span className="font-display text-6xl sm:text-7xl font-bold leading-none tabular-nums" style={{ color: 'var(--ef-yellow)' }}>
                <AnimatedNumber
                  value={dueCount > 0 ? dueCount : plan?.completed_steps || 0}
                  durationMs={520}
                />
              </span>
              <div className="space-y-0.5">
                <div className="font-display text-lg sm:text-xl font-medium tracking-tight">
                  {dueCount > 0 ? '条词汇待核验' : '步单元已完成'}
                </div>
                <div className="font-mono text-[11px] tracking-[0.14em]" style={{ color: 'var(--ef-monolith-muted)' }}>
                  {dueCount > 0 ? 'EBBINGHAUS INTERCEPT READY' : `UNIT PROGRESS ${plan?.completed_steps || 0}/${plan?.total_steps || 6}`}
                </div>
              </div>
            </div>
          </div>

          {/* Signal-Yellow Chamfered Launch Trigger with 4-Corner Targeting Reticle */}
          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() =>
                dueCount > 0 && activeBook
                  ? onStartStudy('ebbinghaus_review', activeBook.id)
                  : onStartStudy('recognize_learn', activeBook?.id || user.active_book_id, activeUnit || undefined)
              }
              className="ef-target-lock ef-cut-both astra-press w-full py-3.5 px-5 font-display text-xs sm:text-sm font-bold tracking-[0.2em] uppercase flex items-center justify-between cursor-pointer"
              style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}
            >
              <span className="inline-flex items-center gap-2.5">
                <Play className="w-4 h-4 fill-current" />
                <span>{dueCount > 0 ? `INITIALIZE REVIEW (${dueCount})` : 'INITIALIZE UNIT STUDY'}</span>
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-2 gap-2.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={onOpenLibrary}
                className="astra-press py-2 px-3 border text-center cursor-pointer hover:opacity-80 tracking-[0.12em] uppercase"
                style={{ borderColor: 'rgba(255,255,255,0.22)', color: 'var(--ef-monolith-fg)' }}
              >
                DECKS ({wordbooks.length})
              </button>
              <button
                type="button"
                onClick={() => onOpenTab('plan')}
                className="astra-press py-2 px-3 border text-center cursor-pointer hover:opacity-80 tracking-[0.12em] uppercase"
                style={{ borderColor: 'rgba(255,255,255,0.22)', color: 'var(--ef-yellow)' }}
              >
                AIC PIPELINE →
              </button>
            </div>
          </div>
        </div>

        {/* Right 7 Cols: CLEAN-ROOM WHITE CAD OSCILLOSCOPE & LIVE RADAR SWEEP */}
        <div
          className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5 border-t lg:border-t-0 lg:border-l"
          style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--surface-card)' }}
        >
          {/* Top Industrial Instrument Switch Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--surface-divider)' }}>
            <div className="font-mono text-xs tracking-[0.16em] font-bold flex items-center gap-2">
              <span className="px-1.5 py-0.5 text-[10px]" style={{ background: 'var(--ef-monolith)', color: 'var(--ef-yellow)' }}>
                CAD-01
              </span>
              <ScrambleText text="RETENTION OSCILLOSCOPE" triggerKey={activeBook?.id} />
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <form
                onSubmit={onQuickSearchSubmit}
                className="flex items-center gap-1.5 px-2.5 py-1 border"
                style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-inset)' }}
              >
                <Search className="w-3 h-3 opacity-60" />
                <input
                  type="text"
                  value={quickSearch}
                  onChange={(e) => onQuickSearchChange(e.target.value)}
                  placeholder="QUERY..."
                  className="w-24 bg-transparent outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
              </form>
              <button
                type="button"
                onClick={onQuickToggleAccent}
                className="astra-press px-2 py-1 border font-bold cursor-pointer hover:opacity-75"
                style={{ borderColor: 'var(--surface-border)' }}
              >
                {user.accent.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={onQuickToggleStyle}
                className="astra-press px-2 py-1 border font-bold cursor-pointer hover:opacity-75 inline-flex items-center gap-1"
                style={{ borderColor: 'var(--surface-border)' }}
                title="循环切换 12 套风格"
              >
                <Layers className="w-3 h-3" />
                <span>{getStyleShortLabel(user.theme_style)}</span>
              </button>
              <button
                type="button"
                onClick={onQuickToggleMode}
                className="astra-press px-2 py-1 border cursor-pointer hover:opacity-75"
                style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}
                title="切换冷工白 / 碳黑终端"
              >
                {user.theme_mode === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Live Radar-Sweeping Dual-Track Ebbinghaus Oscilloscope + Interactive CAD Cursor Crosshair */}
          <div
            className="relative overflow-hidden border p-4 cursor-crosshair select-none"
            style={{ borderColor: 'var(--surface-divider)', background: 'var(--surface-inset)' }}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const rx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
              const ry = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
              setCadCoord({
                x: Math.round((rx / Math.max(1, rect.width)) * 100),
                y: Math.round((1 - ry / Math.max(1, rect.height)) * 100),
                px: rx,
                py: ry,
              });
            }}
            onMouseLeave={() => setCadCoord(null)}
          >
            <div className="ef-radar-beam" />
            {cadCoord && (
              <>
                <div
                  className="absolute top-0 bottom-0 w-[1px] pointer-events-none z-20"
                  style={{ left: `${cadCoord.px}px`, background: 'var(--surface-border-strong)', opacity: 0.4 }}
                />
                <div
                  className="absolute left-0 right-0 h-[1px] pointer-events-none z-20"
                  style={{ top: `${cadCoord.py}px`, background: 'var(--surface-border-strong)', opacity: 0.4 }}
                />
                <div
                  className="absolute w-2.5 h-2.5 -ml-1.25 -mt-1.25 border pointer-events-none z-20"
                  style={{ left: `${cadCoord.px}px`, top: `${cadCoord.py}px`, borderColor: 'var(--ef-monolith)', background: 'var(--ef-yellow)' }}
                />
              </>
            )}
            <div className="relative z-10 flex items-center justify-between font-mono text-[10px] tracking-[0.14em] mb-2" style={{ color: 'var(--text-muted)' }}>
              <span>
                {cadCoord
                  ? `CURSOR LOCK · T+${String(cadCoord.x).padStart(2, '0')}D // RET ${String(cadCoord.y).padStart(2, '0')}%`
                  : 'DUAL-TRACK MEMORY DECAY · LIVE SCAN'}
              </span>
              <span style={{ color: 'var(--text-primary)' }} className="font-bold">
                RETENTION <AnimatedNumber value={accuracy} decimals={1} suffix="%" />
              </span>
            </div>
            <svg viewBox="0 0 600 112" className="relative z-10 w-full h-24 overflow-visible">
              <g stroke="var(--surface-divider)" strokeWidth="1" strokeDasharray="3 5">
                <line x1="0" y1="18" x2="600" y2="18" />
                <line x1="0" y1="56" x2="600" y2="56" />
                <line x1="0" y1="94" x2="600" y2="94" />
              </g>
              {/* Wrongbook rapid re-queue dashed crimson curve */}
              <path
                d="M 6 20 Q 75 90, 128 82 L 140 28 Q 240 72, 315 62 L 330 22 Q 450 52, 594 34"
                fill="none"
                stroke="var(--coral)"
                strokeWidth="1.8"
                strokeDasharray="5 4"
                opacity="0.82"
              />
              {/* Familiar solid graphite + yellow peak curve */}
              <path
                d="M 6 16 Q 130 46, 210 40 L 222 18 Q 350 38, 440 32 L 456 14 Q 530 24, 594 18"
                fill="none"
                stroke="var(--text-primary)"
                strokeWidth="2.4"
              />
              <circle cx="222" cy="18" r="4.5" fill="var(--ef-yellow)" stroke="var(--ef-monolith)" strokeWidth="1.5" />
              <circle cx="456" cy="14" r="4.5" fill="var(--ef-yellow)" stroke="var(--ef-monolith)" strokeWidth="1.5" />
              <circle cx="140" cy="28" r="4" fill="var(--coral)" />
            </svg>
          </div>

          {/* 3-Column Hard-Grid Numeric Telemetry Readout */}
          <div className="grid grid-cols-3 border divide-x font-mono" style={{ borderColor: 'var(--surface-divider)' }}>
            <div className="p-3" style={{ borderColor: 'var(--surface-divider)' }}>
              <div className="text-[10px] tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>LEARNED</div>
              <div className="font-display text-2xl font-bold tabular-nums mt-0.5"><AnimatedNumber value={totalLearned} /></div>
            </div>
            <div className="p-3" style={{ borderColor: 'var(--surface-divider)' }}>
              <div className="text-[10px] tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>MASTERED</div>
              <div className="font-display text-2xl font-bold tabular-nums mt-0.5" style={{ color: 'var(--success)' }}><AnimatedNumber value={mastered} /></div>
            </div>
            <div className="p-3 flex items-center justify-between" style={{ borderColor: 'var(--surface-divider)' }}>
              <div>
                <div className="text-[10px] tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>TODAY</div>
                <div className="font-display text-2xl font-bold tabular-nums mt-0.5">
                  +<AnimatedNumber value={(plan?.today.new_words || 0) + (plan?.today.reviewed_words || 0)} />
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenPortal}
                className="text-[11px] font-bold cursor-pointer hover:underline"
                style={{ color: 'var(--ef-cyan)' }}
              >
                LOG ↗
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== ZONE 2: HORIZONTAL 6-NODE FLOWING AIC CONVEYOR BELT ==================== */}
      <section className="ef-boot-2 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <div className="flex items-center gap-2.5 font-bold tracking-[0.16em]">
            <span className="px-2 py-0.5" style={{ background: 'var(--ef-monolith)', color: 'var(--ef-yellow)' }}>
              AIC-LINE
            </span>
            <span>HORIZONTAL 6-NODE UNIT CONVEYOR ({plan?.completed_steps || 0} / {plan?.total_steps || 6})</span>
          </div>
          <span className="text-[11px] tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>
            HOVER TO LOCK TARGET · CLICK NODE TO DEPLOY
          </span>
        </div>

        {/* Horizontal Conveyor Belt Track Behind the 6 Modular Production Nodes */}
        <div className="relative py-2">
          <div className="hidden lg:block absolute left-6 right-6 top-1/2 -translate-y-1/2 ef-conveyor-track pointer-events-none z-0" />

          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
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
                  className={`ef-target-lock ef-cut border p-4 text-left flex flex-col justify-between gap-4 cursor-pointer min-h-[126px] ${
                    isCurrent ? 'is-locked' : ''
                  }`}
                  style={
                    isCurrent
                      ? {
                          background: 'var(--ef-yellow)',
                          color: 'var(--ef-yellow-ink)',
                          borderColor: 'var(--ef-monolith)',
                        }
                      : isPassed
                        ? {
                            background: 'var(--ef-monolith)',
                            color: 'var(--ef-monolith-fg)',
                            borderColor: 'var(--ef-monolith)',
                          }
                        : {
                            background: 'var(--surface-card)',
                            color: 'var(--text-primary)',
                            borderColor: 'var(--surface-border-strong)',
                          }
                  }
                >
                  <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                    <span>N-0{idx + 1}</span>
                    <span className="text-[10px] tracking-wider">
                      {isPassed ? 'PASS' : isCurrent ? '● RUN' : step.is_test ? '≥90' : 'IDLE'}
                    </span>
                  </div>

                  <div>
                    <div className="font-display text-sm font-bold leading-snug">{step.title}</div>
                    <div className="font-mono text-[10px] mt-1 opacity-75 truncate">
                      {isPassed ? `SCORE ${step.best_score}` : step.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== ZONE 3: 3-PART INDUSTRIAL PLACARD, INTERCEPT & CARTRIDGE BAY ==================== */}
      <section className="ef-boot-3 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Module A (3 Cols): Stark Black/Yellow Target Countdown & 7-Day Signal Strip */}
        <div
          className="lg:col-span-3 border p-5 flex flex-col justify-between gap-4"
          style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}
        >
          <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em]" style={{ color: 'var(--ef-monolith-muted)' }}>
            <span>TARGET DEADLINE</span>
            <span style={{ color: 'var(--ef-yellow)' }}>T-MINUS</span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="font-display text-5xl font-bold leading-none tabular-nums" style={{ color: 'var(--ef-yellow)' }}>
              {examDays}
            </span>
            <span className="font-mono text-xs tracking-widest">DAYS</span>
          </div>

          {/* 7-Day Industrial Bar Pulse */}
          <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'rgba(255,255,255,0.14)' }}>
            <div className="flex items-end justify-between gap-1.5 h-10">
              {last7.map((d, i) => {
                const tot = d.newWords + d.reviewed;
                const h = tot > 0 ? Math.max(22, Math.round((tot / maxDayVal) * 100)) : 10;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center justify-end h-full" title={`${d.label}: ${tot}词`}>
                    <div
                      className="w-full"
                      style={{
                        height: `${h}%`,
                        background: d.wrong > 0 ? 'var(--coral)' : tot > 0 ? 'var(--ef-yellow)' : 'rgba(255,255,255,0.16)',
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="h-1.5 w-full ef-hazard-stripe opacity-85" />
          </div>
        </div>

        {/* Module B (3 Cols): Dual High-Contrast Tactical Intercept Blocks */}
        <div className="lg:col-span-3 grid grid-rows-2 gap-3">
          <button
            type="button"
            onClick={() => (dueCount > 0 && activeBook ? onStartStudy('ebbinghaus_review', activeBook.id) : onOpenTab('review'))}
            className="ef-target-lock border p-4 text-left flex items-center justify-between cursor-pointer"
            style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--surface-card)' }}
          >
            <div>
              <div className="font-mono text-[10px] tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>
                // REVIEW INTERCEPT
              </div>
              <div className="font-display text-2xl font-bold tabular-nums mt-1">{dueCount} DUE</div>
            </div>
            <span className="w-8 h-8 flex items-center justify-center font-mono font-bold" style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}>
              →
            </span>
          </button>

          <button
            type="button"
            onClick={() => (wrongCount > 0 ? onStartStudy('wrongbook_drill', 'ALL') : onOpenTab('wrongbook'))}
            className="ef-target-lock border p-4 text-left flex items-center justify-between cursor-pointer"
            style={{ borderColor: wrongCount > 0 ? 'var(--coral)' : 'var(--surface-border-strong)', background: 'var(--surface-card)' }}
          >
            <div>
              <div className="font-mono text-[10px] tracking-[0.16em] flex items-center gap-1.5" style={{ color: 'var(--coral)' }}>
                <span className="w-1.5 h-1.5 ef-signal-blink" style={{ background: 'var(--coral)' }} />
                <span>WRONGBOOK ALERT</span>
              </div>
              <div className="font-display text-2xl font-bold tabular-nums mt-1">{wrongCount} ERR</div>
            </div>
            <span className="w-8 h-8 flex items-center justify-center font-mono font-bold text-white" style={{ background: 'var(--coral)' }}>
              !
            </span>
          </button>
        </div>

        {/* Module C (6 Cols): Rigid 4-Slot Industrial Data Cartridge Bay */}
        <div
          className="lg:col-span-6 border p-5 flex flex-col justify-between gap-4"
          style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--surface-card)' }}
        >
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="font-bold tracking-[0.14em]">CARTRIDGE BAY · {wordbooks.length} DECKS</span>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="px-2.5 py-0.5 font-bold cursor-pointer hover:opacity-80"
              style={{ background: 'var(--ef-monolith)', color: 'var(--ef-yellow)' }}
            >
              MOUNT ALL →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {featuredBooks.map((wb, i) => {
              const isCurrent = wb.id === activeBook?.id;
              const learned = wb.learned_count || 0;
              const pct = wb.total_words > 0 ? Math.round((learned * 100) / wb.total_words) : 0;
              return (
                <button
                  key={wb.id}
                  type="button"
                  onClick={() => onChangeBook(wb.id)}
                  className={`ef-target-lock border p-3.5 text-left cursor-pointer space-y-2 ${isCurrent ? 'is-locked' : ''}`}
                  style={{
                    borderColor: isCurrent ? 'var(--ef-monolith)' : 'var(--surface-border)',
                    background: isCurrent ? 'var(--surface-inset)' : 'transparent',
                  }}
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="px-1.5 py-0 font-bold" style={{ background: isCurrent ? 'var(--ef-yellow)' : 'var(--surface-inset)', color: 'var(--ef-yellow-ink)' }}>
                      SLOT 0{i + 1}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>{wb.total_words.toLocaleString()}W · {pct}%</span>
                  </div>
                  <div className="font-display text-sm font-bold truncate">{wb.name}</div>
                  <div className="h-1.5 w-full ef-hatch-light">
                    <div className="h-full" style={{ width: `${learned > 0 ? Math.max(6, pct) : 0}%`, background: isCurrent ? 'var(--ef-monolith)' : 'var(--text-secondary)' }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};

export default EndfieldProtocolDashboard;
