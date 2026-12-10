import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Clock,
  Headphones,
  Play,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import type { DailyPlanResponse, StudyMode, UnitSummary, User, WordbookInfo } from '../types';
import { DotMatrixRing, DotMatrixText } from './DotMatrixDisplay';

interface Props {
  user: User;
  plan: DailyPlanResponse | null;
  wordbooks: WordbookInfo[];
  selectedUnit: string | undefined;
  onChangeBook: (bookId: string) => void;
  onChangeUnit: (unitName: string) => void;
  onStartStudy: (mode: StudyMode, bookId: string, unitName?: string) => void;
  onOpenWordbook: (unitName?: string, openPlayer?: boolean) => void;
  onOpenReview: () => void;
  onOpenWrongbook: () => void;
}

export const DailyPlanView: React.FC<Props> = ({
  user,
  plan,
  wordbooks,
  selectedUnit,
  onChangeBook,
  onChangeUnit,
  onStartStudy,
  onOpenWordbook,
  onOpenReview,
  onOpenWrongbook,
}) => {
  const [units, setUnits] = useState<UnitSummary[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!plan?.book?.id) return;
    api.getUnits(plan.book.id)
      .then((res) => setUnits(res.units || []))
      .catch(() => {});
  }, [plan?.book?.id]);

  useEffect(() => {
    const tick = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    const hb = setInterval(() => void api.heartbeat(60), 60000);
    return () => {
      clearInterval(tick);
      clearInterval(hb);
    };
  }, []);

  if (!plan || !plan.book) {
    return (
      <div className="astra-panel rounded-3xl p-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        正在加载每日计划...
      </div>
    );
  }

  const activeUnit = selectedUnit || plan.unit?.unit_name || '';
  const progressPct = plan.total_steps > 0 ? Math.round((plan.completed_steps / plan.total_steps) * 100) : 0;
  const totalTodaySec = (plan.today?.study_seconds || 0) + elapsedSec;
  const fmtTimer = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const nextStepIdx = plan.steps.findIndex((s) => s.status !== 'passed');

  const bookAndUnitSelectors = (
    <div className="flex flex-wrap items-center gap-2.5">
      <select
        value={plan.book.id}
        onChange={(e) => onChangeBook(e.target.value)}
        className="astra-card rounded-full px-4 py-2 text-xs sm:text-sm font-bold outline-none cursor-pointer max-w-[240px]"
        style={{ color: 'var(--text-primary)' }}
      >
        {Array.from(new Set(wordbooks.map((b) => b.category))).map((cat) => (
          <optgroup key={cat} label={cat} style={{ background: 'var(--dropdown-bg)', color: 'var(--text-muted)' }}>
            {wordbooks
              .filter((b) => b.category === cat)
              .map((wb) => (
                <option key={wb.id} value={wb.id} style={{ background: 'var(--dropdown-bg)', color: 'var(--text-primary)' }}>
                  {wb.name} ({wb.total_words.toLocaleString()}词)
                </option>
              ))}
          </optgroup>
        ))}
      </select>

      <select
        value={activeUnit}
        onChange={(e) => onChangeUnit(e.target.value)}
        className="astra-card rounded-full px-4 py-2 text-xs sm:text-sm font-bold outline-none cursor-pointer"
        style={{ color: 'var(--text-primary)' }}
      >
        {units.map((u) => (
          <option key={u.unit_name} value={u.unit_name} style={{ background: 'var(--dropdown-bg)', color: 'var(--text-primary)' }}>
            {u.unit_name} ({u.word_count}词) {u.passed_steps === u.total_steps ? '✓' : `${u.passed_steps}/6`}
          </option>
        ))}
      </select>
    </div>
  );

  // ==================== BESPOKE PLAN 10: SONG CELADON SCROLL ====================
  if (user.theme_style === 'song-celadon') {
    return (
      <div className="max-w-[1320px] mx-auto pb-12 space-y-10 celadon-enter">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--surface-divider)' }}>
          <div>
            <div className="text-xs tracking-[0.22em] uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
              DAILY SCROLL · 每日六步词阶
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight">
              {plan.book.name} <span className="opacity-45">/</span> <span style={{ color: 'var(--brand)' }}>{activeUnit}</span>
            </h1>
          </div>
          {bookAndUnitSelectors}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Open Borderless Silk Steps */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
              <span>已完成 {plan.completed_steps} / {plan.total_steps} 步</span>
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => onOpenWordbook(activeUnit, false)} className="cursor-pointer hover:underline" style={{ color: 'var(--text-primary)' }}>
                  展阅词句本
                </button>
                <button type="button" onClick={() => onOpenWordbook(activeUnit, true)} className="cursor-pointer hover:underline" style={{ color: 'var(--brand)' }}>
                  静听发音机
                </button>
              </div>
            </div>

            <div className="border-t" style={{ borderColor: 'var(--surface-divider)' }}>
              {plan.steps.map((step, idx) => {
                const isNext = idx === nextStepIdx || (nextStepIdx === -1 && idx === 0);
                const isPassed = step.status === 'passed';
                return (
                  <button
                    key={step.step_type}
                    type="button"
                    onClick={() => onStartStudy(step.step_type, plan.book!.id, activeUnit)}
                    className={`celadon-choice w-full py-5 px-4 text-left flex items-center justify-between gap-4 cursor-pointer ${isNext ? 'is-mist' : ''}`}
                  >
                    <div className="flex items-baseline gap-5">
                      <span className="font-mono text-xs" style={{ color: isNext ? 'var(--brand)' : 'var(--text-muted)' }}>
                        0{idx + 1}
                      </span>
                      <div>
                        <div className="text-base font-medium flex items-center gap-2.5">
                          <span>{step.title}</span>
                          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{step.subtitle}</span>
                        </div>
                        <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                          {isPassed ? `已过 · 最高 ${step.best_score} 分` : step.is_test ? '90 分通关测验' : '答错即时本轮回炉并记入错词本'}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs inline-flex items-center gap-2 shrink-0" style={{ color: isPassed ? 'var(--success)' : 'var(--brand)' }}>
                      <span>{isPassed ? '温习' : isNext ? '启卷' : '进入'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Solitary Floating White Porcelain Progress Tablet */}
          <aside className="lg:col-span-4 celadon-porcelain-card p-7 text-center space-y-6">
            <div className="space-y-1">
              <div className="text-xs tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>UNIT COMPLETION</div>
              <div className="font-display text-5xl font-normal tabular-nums pt-1">{progressPct}%</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>剩余 {plan.remaining_units} 个未完单元</div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-y py-4 text-center" style={{ borderColor: 'var(--surface-divider)' }}>
              <div>
                <div className="font-mono text-base tabular-nums">{fmtTimer(elapsedSec)}</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>本次静修</div>
              </div>
              <div className="border-l" style={{ borderColor: 'var(--surface-divider)' }}>
                <div className="font-mono text-base tabular-nums">{plan.today.new_words + plan.today.reviewed_words}/{user.daily_goal}</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>今日词量</div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <button
                type="button"
                disabled={plan.due_review_count === 0}
                onClick={() => onStartStudy('ebbinghaus_review', plan.book!.id)}
                className="w-full py-3 rounded-full cursor-pointer disabled:opacity-40"
                style={{ background: 'var(--cta-bg)', color: 'var(--cta-fg)' }}
              >
                智能复习到期词 ({plan.due_review_count})
              </button>
              <button
                type="button"
                onClick={onOpenWrongbook}
                className="w-full py-2.5 rounded-full border cursor-pointer inline-flex items-center justify-center gap-2"
                style={{ borderColor: 'var(--surface-border)' }}
              >
                {plan.wrongbook_count > 0 && <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--coral)' }} />}
                <span>专属错词本 ({plan.wrongbook_count})</span>
              </button>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ==================== BESPOKE PLAN 11: CINEMA MONOGRAPH SLATE ====================
  if (user.theme_style === 'cinema-monograph') {
    return (
      <div className="max-w-[1340px] mx-auto pb-10 space-y-7 cinema-dissolve">
        <div className="cinema-spotlight border p-6 sm:p-8 flex flex-wrap items-end justify-between gap-4" style={{ borderColor: 'var(--surface-divider)', background: 'var(--shell-bg)' }}>
          <div className="space-y-1.5">
            <div className="font-mono text-xs tracking-[0.2em] uppercase inline-flex items-center gap-2" style={{ color: 'var(--coral)' }}>
              <span className="w-2 h-2 rounded-full cinema-rec-dot" style={{ background: 'var(--coral)' }} />
              <span>FESTIVAL PROGRAMME · 6-REEL UNIT</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight">
              {plan.book.name} · {activeUnit}
            </h1>
          </div>
          {bookAndUnitSelectors}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-8 space-y-2">
            <div className="flex items-center justify-between pb-2 border-b font-mono text-xs tracking-[0.16em] uppercase" style={{ borderColor: 'var(--surface-divider)' }}>
              <span>REEL ORDER · {plan.completed_steps}/{plan.total_steps} SCREENED</span>
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => onOpenWordbook(activeUnit, false)} className="cursor-pointer hover:underline">SCRIPT</button>
                <button type="button" onClick={() => onOpenWordbook(activeUnit, true)} className="cursor-pointer hover:underline" style={{ color: 'var(--coral)' }}>AUDIO DOCK</button>
              </div>
            </div>

            {plan.steps.map((step, idx) => {
              const isNext = idx === nextStepIdx || (nextStepIdx === -1 && idx === 0);
              const isPassed = step.status === 'passed';
              return (
                <button
                  key={step.step_type}
                  type="button"
                  onClick={() => onStartStudy(step.step_type, plan.book!.id, activeUnit)}
                  className="cinema-sub-choice w-full px-4 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  style={isNext ? { background: 'var(--surface-hover)', borderColor: 'var(--surface-border-strong)' } : undefined}
                >
                  <div className="flex items-baseline gap-4">
                    <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>REEL 0{idx + 1}</span>
                    <div>
                      <div className="text-base font-medium">{step.title} <span className="text-xs ml-2 opacity-65">{step.subtitle}</span></div>
                      <div className="font-mono text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                        {isPassed ? `PASSED · ${step.best_score} PTS` : step.is_test ? 'PASS THRESHOLD ≥ 90' : 'INSTANT RE-QUEUE ON MISS'}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs shrink-0" style={{ color: isPassed ? 'var(--success)' : isNext ? 'var(--coral)' : 'var(--text-secondary)' }}>
                    {isPassed ? 'REPLAY →' : isNext ? '● PLAY' : 'ENTER →'}
                  </span>
                </button>
              );
            })}
          </section>

          <aside className="lg:col-span-4 border p-6 space-y-5" style={{ borderColor: 'var(--surface-divider)', background: 'var(--surface-bg)' }}>
            <div className="flex items-baseline justify-between font-mono">
              <span className="text-xs tracking-widest uppercase" style={{ color: 'var(--text-muted)' }}>RUNTIME</span>
              <span className="text-2xl font-normal tabular-nums">{fmtTimer(elapsedSec)}</span>
            </div>
            <div className="cinema-ticks w-full" style={{ color: 'var(--text-primary)' }} />
            <div className="grid grid-cols-2 gap-3 font-mono text-xs">
              <div className="border p-3" style={{ borderColor: 'var(--surface-divider)' }}>
                <div style={{ color: 'var(--text-muted)' }}>COMPLETION</div>
                <div className="text-lg mt-1">{progressPct}%</div>
              </div>
              <div className="border p-3" style={{ borderColor: 'var(--surface-divider)' }}>
                <div style={{ color: 'var(--text-muted)' }}>DAILY QUOTA</div>
                <div className="text-lg mt-1">{plan.today.new_words + plan.today.reviewed_words}/{user.daily_goal}</div>
              </div>
            </div>
            <div className="space-y-2 font-mono text-xs">
              <button
                type="button"
                disabled={plan.due_review_count === 0}
                onClick={() => onStartStudy('ebbinghaus_review', plan.book!.id)}
                className="w-full py-3 cursor-pointer disabled:opacity-35"
                style={{ background: 'var(--cta-bg)', color: 'var(--cta-fg)' }}
              >
                REVIEW QUEUE ({plan.due_review_count})
              </button>
              <button
                type="button"
                onClick={onOpenWrongbook}
                className="w-full py-2.5 border cursor-pointer"
                style={{ borderColor: 'var(--surface-border-strong)' }}
              >
                WRONGBOOK CUT ({plan.wrongbook_count})
              </button>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ==================== BESPOKE PLAN 12: LIVEPAPER HARDWARE MATRIX ====================
  if (user.theme_style === 'livepaper-dot') {
    return (
      <div className="max-w-[1340px] mx-auto pb-8 space-y-5 livepaper-settle">
        <div
          className="border rounded-[22px] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
        >
          <div className="space-y-1.5">
            <DotMatrixText text="6-STEP PLAN" dotSize={2.3} gap={1.1} />
            <div className="font-display text-xl sm:text-2xl font-extrabold">
              {plan.book.name} · <span style={{ color: 'var(--brand)' }}>{activeUnit}</span>
            </div>
          </div>
          {bookAndUnitSelectors}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <section
            className="lg:col-span-8 border rounded-[22px] p-5 sm:p-6 space-y-4"
            style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span style={{ color: 'var(--text-muted)' }}>UNIT SWITCHES · {plan.completed_steps}/{plan.total_steps} DONE</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => onOpenWordbook(activeUnit, false)} className="px-3 py-1.5 rounded-full border cursor-pointer" style={{ borderColor: 'var(--surface-border)' }}>
                  词句本
                </button>
                <button type="button" onClick={() => onOpenWordbook(activeUnit, true)} className="px-3 py-1.5 rounded-full border cursor-pointer" style={{ borderColor: 'var(--brand)', color: 'var(--brand)' }}>
                  播放机
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {plan.steps.map((step, idx) => {
                const isNext = idx === nextStepIdx || (nextStepIdx === -1 && idx === 0);
                const isPassed = step.status === 'passed';
                return (
                  <button
                    key={step.step_type}
                    type="button"
                    onClick={() => onStartStudy(step.step_type, plan.book!.id, activeUnit)}
                    className="rounded-[18px] border p-4 text-left flex flex-col justify-between gap-5 cursor-pointer transition-transform hover:-translate-y-0.5"
                    style={
                      isNext
                        ? { background: 'var(--text-primary)', color: 'var(--paradigm-canvas)', borderColor: 'var(--text-primary)' }
                        : { background: 'var(--surface-inset)', color: 'var(--text-primary)', borderColor: 'var(--surface-border)' }
                    }
                  >
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span>STEP 0{idx + 1}</span>
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: isNext ? 'var(--brand)' : isPassed ? 'var(--success)' : 'var(--surface-border)' }}
                      />
                    </div>
                    <div>
                      <div className="font-display text-base font-extrabold">{step.title}</div>
                      <div className="text-xs mt-0.5 opacity-75">{step.subtitle}</div>
                      <div className="font-mono text-[11px] mt-2 opacity-65">
                        {isPassed ? `PASSED ${step.best_score}` : step.is_test ? 'MIN 90 PTS' : 'SRS LOOP'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="lg:col-span-4 flex flex-col gap-5">
            <div
              className="border rounded-[22px] p-5 flex flex-col items-center justify-between gap-4 text-center flex-1"
              style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
            >
              <div className="w-full flex items-center justify-between font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <span>UNIT DIAL</span>
                <span className="w-2 h-2 rounded-full" style={{ background: 'var(--brand)' }} />
              </div>
              <DotMatrixRing percent={progressPct} size={136} dots={24} />
              <div className="space-y-1.5">
                <DotMatrixText text={fmtTimer(elapsedSec)} dotSize={2.6} gap={1.2} />
                <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  FOCUS CLOCK · TOTAL {fmtTimer(totalTodaySec)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono text-xs">
              <button
                type="button"
                onClick={() => (plan.due_review_count > 0 ? onStartStudy('ebbinghaus_review', plan.book!.id) : onOpenReview())}
                className="border rounded-[18px] p-4 text-left cursor-pointer"
                style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
              >
                <div style={{ color: 'var(--text-muted)' }}>REVIEW</div>
                <div className="text-lg font-black mt-1">{plan.due_review_count}</div>
              </button>
              <button
                type="button"
                onClick={onOpenWrongbook}
                className="border rounded-[18px] p-4 text-left cursor-pointer"
                style={{ borderColor: 'var(--brand)', background: 'var(--surface-bg)' }}
              >
                <div style={{ color: 'var(--brand)' }}>WRONGBOOK</div>
                <div className="text-lg font-black mt-1">{plan.wrongbook_count}</div>
              </button>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ==================== BESPOKE PLAN 13: ENDFIELD PROTOCOL AIC CONVEYOR ====================
  if (user.theme_style === 'endfield-protocol') {
    return (
      <div className="max-w-[1260px] mx-auto pb-12 space-y-7">
        {/* Jet-Black Monolith Pipeline Header */}
        <div
          className="ef-boot-1 border p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
          style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}
        >
          <div className="space-y-1.5">
            <div className="font-mono text-xs tracking-[0.2em] flex items-center gap-2" style={{ color: 'var(--ef-yellow)' }}>
              <span className="w-2 h-2 ef-signal-blink" style={{ background: 'var(--ef-yellow)' }} />
              <span>AIC AUTOMATED UNIT CONVEYOR · {plan.completed_steps}/{plan.total_steps} VERIFIED</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {plan.book.name} <span className="opacity-40">//</span> {activeUnit}
            </h1>
          </div>
          {bookAndUnitSelectors}
        </div>

        {/* Flowing Horizontal 6-Node AIC Conveyor */}
        <section className="ef-boot-2 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <span className="font-bold tracking-[0.14em]" style={{ color: 'var(--text-secondary)' }}>
              PASS THRESHOLD ≥ 90% · CLICK NODE TO DEPLOY
            </span>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => onOpenWordbook(activeUnit, false)} className="px-3 py-1 border font-bold cursor-pointer hover:opacity-75" style={{ borderColor: 'var(--surface-border-strong)' }}>
                LEXICON TABLE
              </button>
              <button type="button" onClick={() => onOpenWordbook(activeUnit, true)} className="px-3 py-1 font-bold cursor-pointer hover:opacity-85" style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}>
                AUDIO DOCK
              </button>
            </div>
          </div>

          <div className="relative py-2">
            <div className="hidden lg:block absolute left-6 right-6 top-1/2 -translate-y-1/2 ef-conveyor-track pointer-events-none z-0" />
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {plan.steps.map((step, idx) => {
                const isNext = idx === nextStepIdx || (nextStepIdx === -1 && idx === 0);
                const isPassed = step.status === 'passed';
                return (
                  <button
                    key={step.step_type}
                    type="button"
                    onClick={() => onStartStudy(step.step_type, plan.book!.id, activeUnit)}
                    className={`ef-target-lock ef-cut border p-4 text-left flex flex-col justify-between gap-5 cursor-pointer min-h-[146px] ${
                      isNext ? 'is-locked' : ''
                    }`}
                    style={
                      isNext
                        ? { background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)', borderColor: 'var(--ef-monolith)' }
                        : isPassed
                          ? { background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)', borderColor: 'var(--ef-monolith)' }
                          : { background: 'var(--surface-card)', color: 'var(--text-primary)', borderColor: 'var(--surface-border-strong)' }
                    }
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                      <span>N-0{idx + 1}</span>
                      <span>{isPassed ? `${step.best_score} PTS` : isNext ? '● RUN' : step.is_test ? '≥90' : 'SRS'}</span>
                    </div>
                    <div>
                      <div className="font-display text-base font-bold">{step.title}</div>
                      <div className="text-xs mt-1 opacity-75">{step.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom 3-Col Industrial Telemetry Strip */}
        <section className="ef-boot-3 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 border p-5 relative overflow-hidden space-y-3" style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}>
            <div className="ef-radar-beam" />
            <div className="relative z-10 flex items-center justify-between font-mono text-xs" style={{ color: 'var(--ef-monolith-muted)' }}>
              <span>SESSION TIMER</span>
              <span style={{ color: 'var(--ef-yellow)' }}>UNIT {progressPct}%</span>
            </div>
            <div className="relative z-10 font-display text-4xl font-bold tabular-nums" style={{ color: 'var(--ef-yellow)' }}>
              {fmtTimer(elapsedSec)}
            </div>
            <div className="relative z-10 font-mono text-[11px]" style={{ color: 'var(--ef-monolith-muted)' }}>
              TODAY {plan.today.new_words + plan.today.reviewed_words} / {user.daily_goal} · TOTAL {fmtTimer(totalTodaySec)}
            </div>
          </div>

          <button
            type="button"
            disabled={plan.due_review_count === 0}
            onClick={() => onStartStudy('ebbinghaus_review', plan.book!.id)}
            className="lg:col-span-4 ef-target-lock ef-cut border p-5 text-left flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}
          >
            <span className="font-mono text-xs font-bold tracking-[0.16em]">// EBBINGHAUS REVIEW</span>
            <span className="font-display text-2xl font-bold">DEPLOY REVIEW ({plan.due_review_count}) →</span>
          </button>

          <button
            type="button"
            onClick={onOpenWrongbook}
            className="lg:col-span-4 ef-target-lock border p-5 text-left flex flex-col justify-between gap-3 cursor-pointer"
            style={{ borderColor: 'var(--coral)', background: 'var(--surface-card)' }}
          >
            <span className="font-mono text-xs font-bold tracking-[0.16em]" style={{ color: 'var(--coral)' }}>// WRONGBOOK INTERCEPT</span>
            <span className="font-display text-2xl font-bold">CLEAR ERRORS ({plan.wrongbook_count}) →</span>
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8 astra-enter">
      {/* Clean Page Title + Book & Unit Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--brand)' }}>
            DAILY 6-STEP LEARNING LOOP · 每日计划中心
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold">
            {plan.book.name} · <span style={{ color: 'var(--brand)' }}>{activeUnit}</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={plan.book.id}
            onChange={(e) => onChangeBook(e.target.value)}
            className="astra-card rounded-full px-4 py-2 text-xs sm:text-sm font-bold outline-none cursor-pointer max-w-[240px]"
            style={{ color: 'var(--text-primary)' }}
          >
            {Array.from(new Set(wordbooks.map((b) => b.category))).map((cat) => (
              <optgroup key={cat} label={cat} style={{ background: 'var(--dropdown-bg)', color: 'var(--text-muted)' }}>
                {wordbooks
                  .filter((b) => b.category === cat)
                  .map((wb) => (
                    <option key={wb.id} value={wb.id} style={{ background: 'var(--dropdown-bg)', color: 'var(--text-primary)' }}>
                      {wb.name} ({wb.total_words.toLocaleString()}词)
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>

          <select
            value={activeUnit}
            onChange={(e) => onChangeUnit(e.target.value)}
            className="astra-card rounded-full px-4 py-2 text-xs sm:text-sm font-bold outline-none cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            {units.map((u) => (
              <option key={u.unit_name} value={u.unit_name} style={{ background: 'var(--dropdown-bg)', color: 'var(--text-primary)' }}>
                {u.unit_name} ({u.word_count}词) {u.passed_steps === u.total_steps ? '✓' : `${u.passed_steps}/6`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 2-Column Bento Workspace (8 / 4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: 6-Step Classic Progression Card */}
        <section className="lg:col-span-8 astra-panel astra-specular astra-glass-shimmer rounded-[28px] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-extrabold">本单元闯关步骤</span>
              <span
                className="text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums"
                style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
              >
                已完成 {plan.completed_steps} / {plan.total_steps}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenWordbook(activeUnit, false)}
                className="astra-btn astra-btn-secondary px-3.5 py-2 text-xs"
              >
                <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                打开词句本
              </button>
              <button
                type="button"
                onClick={() => onOpenWordbook(activeUnit, true)}
                className="astra-btn astra-btn-secondary px-3.5 py-2 text-xs"
              >
                <Headphones className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
                发音播放机
              </button>
            </div>
          </div>

          {/* 6 Steps Clean Tactile List */}
          <div className="space-y-2.5">
            {plan.steps.map((step, idx) => {
              const isNext = idx === nextStepIdx || (nextStepIdx === -1 && idx === 0);
              const isPassed = step.status === 'passed';
              const stepAccent = idx < 2 ? '#f59e0b' : idx < 4 ? '#26a8f5' : '#6d55fa';

              return (
                <div
                  key={step.step_type}
                  className={`rounded-2xl px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3 transition-all ${
                    isNext ? 'astra-card' : ''
                  }`}
                  style={
                    isNext
                      ? { boxShadow: 'var(--surface-shadow)' }
                      : { background: 'var(--surface-inset)' }
                  }
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0"
                      style={
                        isPassed
                          ? { background: 'var(--success-soft)', color: 'var(--success)' }
                          : isNext
                            ? { background: 'var(--brand-soft)', color: 'var(--brand)' }
                            : { background: 'var(--surface-card)', color: 'var(--text-muted)' }
                      }
                    >
                      {isPassed ? <CheckCircle2 className="w-4.5 h-4.5" /> : idx + 1}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-extrabold text-sm sm:text-base">
                          {activeUnit} · {step.title}
                        </span>
                        <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                          {step.subtitle}
                        </span>
                        {step.is_test && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-0.5"
                            style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}
                          >
                            <Award className="w-3 h-3" />
                            90分达标
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] mt-0.5 flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: stepAccent }} />
                        <span>
                          {isPassed
                            ? `已达标通关 · 最高 ${step.best_score} 分`
                            : step.status === 'in_progress'
                              ? `上次 ${step.best_score} 分 · 继续挑战`
                              : step.is_test
                                ? '无提示单元综合检验'
                                : '答错即时本轮回炉并记入错词本'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartStudy(step.step_type, plan.book!.id, activeUnit)}
                    className={`astra-btn px-4 py-2 text-xs sm:text-sm ml-auto ${
                      isNext ? 'astra-btn-primary' : 'astra-btn-secondary'
                    }`}
                  >
                    <span>{isPassed ? '再练一遍' : '进入'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 4 Cols: Unit Mastery Ring + Focus Timer + Quick Clay Actions */}
        <div className="lg:col-span-4 space-y-5">
          {/* Unit Ring & Integrated Focus Timer (Zero floating occlusion!) */}
          <section className="astra-panel astra-specular rounded-[28px] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  UNIT PROGRESS
                </div>
                <div className="font-display text-lg font-extrabold mt-0.5">{activeUnit} 完成度</div>
              </div>
              <div className="relative w-16 h-16 flex items-center justify-center">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r="26" fill="none" stroke="var(--surface-inset)" strokeWidth="6" />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="var(--brand)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={163.36}
                    strokeDashoffset={163.36 * (1 - progressPct / 100)}
                    style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                  />
                </svg>
                <span className="absolute font-display text-sm font-extrabold tabular-nums">{progressPct}%</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="astra-inset rounded-2xl p-3.5">
                <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                  <Clock className="w-3 h-3" style={{ color: 'var(--brand)' }} />
                  本次专注
                </div>
                <div className="font-mono text-base font-extrabold mt-1 tabular-nums">{fmtTimer(elapsedSec)}</div>
                <div className="text-[10px] mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  今日累计 {fmtTimer(totalTodaySec)}
                </div>
              </div>
              <div className="astra-inset rounded-2xl p-3.5">
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>今日目标进度</div>
                <div className="font-display text-base font-extrabold mt-1 tabular-nums">
                  {plan.today.new_words + plan.today.reviewed_words}
                  <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}> / {user.daily_goal}</span>
                </div>
                <div className="text-[10px] mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  剩余 {plan.remaining_units} 个未完单元
                </div>
              </div>
            </div>
          </section>

          {/* Claymorphic Ebbinghaus Review Card */}
          <section className="astra-tile-lavender astra-specular rounded-[26px] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="astra-squircle w-9 h-9 text-white"
                  style={{ background: 'linear-gradient(135deg, #866eff, #6448f5)' }}
                >
                  <BrainCircuit className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="font-display text-sm font-extrabold">艾宾浩斯智能复习</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    今日到期 <strong className="tabular-nums">{plan.due_review_count}</strong> 词
                  </div>
                </div>
              </div>
              <Sparkles className="w-4 h-4" style={{ color: 'var(--brand)' }} />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={plan.due_review_count === 0}
                onClick={() => onStartStudy('ebbinghaus_review', plan.book!.id)}
                className="flex-1 astra-btn astra-btn-primary py-2.5 text-xs"
              >
                <Play className="w-3.5 h-3.5" />
                立即复习
              </button>
              <button type="button" onClick={onOpenReview} className="astra-btn astra-btn-secondary px-3.5 py-2.5 text-xs">
                查看曲线
              </button>
            </div>
          </section>

          {/* Claymorphic Wrongbook Card */}
          <section className="astra-tile-peach astra-specular rounded-[26px] p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="astra-squircle w-9 h-9 text-white"
                style={{ background: 'linear-gradient(135deg, #ff8562, #ff5e3a)' }}
              >
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold">个人专属错词本</div>
                <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  待攻克 <strong className="tabular-nums">{plan.wrongbook_count}</strong> 词
                </div>
              </div>
            </div>
            <button type="button" onClick={onOpenWrongbook} className="astra-btn astra-btn-secondary px-3.5 py-2 text-xs">
              进入攻坚
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
