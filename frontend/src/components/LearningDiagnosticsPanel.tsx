/**
 * Astra Vocabulary System - Deep Learning Behavior Diagnostics & 7/30/90d Workload Forecast (v6.2)
 * Adapts cleanly across all 12 visual paradigms via SurfacePrimitives.
 */

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  CalendarRange,
  CheckCircle2,
  Clock,
  Ear,
  Keyboard,
  Lightbulb,
  Sparkles,
  Target,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { playEnglishAudio } from '../lib/audio';
import type { AccentType, DiagnosticsResponse, ThemeStyle } from '../types';
import { AstraMetricTile, AstraSurface, getParadigmEnterClass, getParadigmRadius } from './primitives/SurfacePrimitives';

interface ForecastProps {
  forecast: DiagnosticsResponse['workload_forecast'];
  themeStyle: ThemeStyle;
  compact?: boolean;
}

export const WorkloadForecastCard: React.FC<ForecastProps> = ({ forecast, themeStyle, compact = false }) => {
  const [horizon, setHorizon] = useState<'7d' | '30d' | '90d'>('7d');
  const isEndfield = themeStyle === 'endfield-protocol';
  const pillRadius = getParadigmRadius(themeStyle, 'pill');
  const cardRadius = getParadigmRadius(themeStyle, 'card');

  const bars = useMemo(() => {
    if (horizon === '7d') {
      return forecast.d7.map((d) => ({
        key: d.day,
        label: d.label,
        sub: d.day,
        direct: d.direct,
        projected: d.projected,
        total: d.total,
      }));
    }
    if (horizon === '30d') {
      return forecast.d30.map((d, idx) => ({
        key: d.day,
        label: idx === 0 || idx % 5 === 0 || idx === 29 ? d.label : '',
        sub: d.day,
        direct: d.direct,
        projected: d.projected,
        total: d.total,
      }));
    }
    return forecast.d90.map((w) => ({
      key: w.week_label,
      label: w.week_label,
      sub: w.range_label,
      direct: w.direct,
      projected: w.projected,
      total: w.total,
    }));
  }, [forecast, horizon]);

  const maxVal = Math.max(1, ...bars.map((b) => b.total));

  return (
    <AstraSurface themeStyle={themeStyle} variant="panel" chamfer className={compact ? 'p-5 space-y-4' : 'p-6 space-y-5'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarRange className="w-4 h-4" style={{ color: isEndfield ? 'var(--ef-yellow-text)' : 'var(--brand)' }} />
            <h3 className="text-sm sm:text-base font-extrabold">
              未来 7 / 30 / 90 天复习负载预测
            </h3>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            包含已排期直接到期词 + 按当前双轨艾宾浩斯曲线演进的级联复习回声
          </p>
        </div>

        <div className={`astra-inset ${pillRadius} p-1 flex items-center gap-1 text-xs`}>
          {(
            [
              { id: '7d', label: '未来 7 天' },
              { id: '30d', label: '未来 30 天' },
              { id: '90d', label: '未来 90 天' },
            ] as const
          ).map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setHorizon(h.id)}
              className={`px-3 py-1 ${pillRadius} font-bold cursor-pointer transition-colors ${
                horizon === h.id ? 'astra-btn-primary' : ''
              }`}
              style={horizon !== h.id ? { color: 'var(--text-secondary)' } : undefined}
            >
              {h.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className={`astra-inset ${cardRadius} p-3`}>
          <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>7D / 30D / 90D 总负载</div>
          <div className="font-display font-extrabold text-sm mt-1 tabular-nums">
            {forecast.summary.total_7d} <span className="opacity-40">/</span> {forecast.summary.total_30d}{' '}
            <span className="opacity-40">/</span> {forecast.summary.total_90d}
          </div>
        </div>
        <div className={`astra-inset ${cardRadius} p-3`}>
          <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>7 日峰值日期</div>
          <div className="font-display font-extrabold text-sm mt-1 tabular-nums" style={{ color: 'var(--warning)' }}>
            {forecast.summary.peak_7d_day} · {forecast.summary.peak_7d_count} 词
          </div>
        </div>
        <div className={`astra-inset ${cardRadius} p-3`}>
          <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>30 日单日峰值</div>
          <div className="font-display font-extrabold text-sm mt-1 tabular-nums" style={{ color: 'var(--coral)' }}>
            {forecast.summary.peak_30d_day} · {forecast.summary.peak_30d_count} 词
          </div>
        </div>
        <div className={`astra-inset ${cardRadius} p-3`}>
          <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>建议每日新词配额</div>
          <div className="font-display font-extrabold text-sm mt-1 tabular-nums" style={{ color: 'var(--success)' }}>
            {forecast.summary.recommended_daily_new} 词 / 天
          </div>
        </div>
      </div>

      {/* Stacked Bar Chart */}
      <div className="space-y-2">
        <div
          className="flex items-end gap-1 sm:gap-2 h-44 pt-4 overflow-x-auto"
          role="img"
          aria-label={`未来 ${horizon} 复习负载预测柱状图`}
        >
          {bars.map((b, idx) => {
            const directPct = Math.round((b.direct / maxVal) * 100);
            const projPct = Math.round((b.projected / maxVal) * 100);
            const totalPct = Math.max(b.total > 0 ? 8 : 3, directPct + projPct);
            const directShare = b.total > 0 ? Math.round((b.direct / b.total) * 100) : 0;
            return (
              <div
                key={b.key}
                className="flex-1 min-w-[14px] flex flex-col items-center gap-1 h-full justify-end group"
                title={`${b.sub}：总计 ${b.total} 词（直接到期 ${b.direct} + 级联回声 ${b.projected}）`}
              >
                {(horizon !== '30d' || b.total > 0) && (
                  <span
                    className={`font-mono font-bold tabular-nums ${horizon === '30d' ? 'text-[9px]' : 'text-[11px]'}`}
                    style={{ color: idx === 0 ? 'var(--brand)' : 'var(--text-secondary)' }}
                  >
                    {horizon === '30d' && b.total === 0 ? '' : b.total}
                  </span>
                )}
                <div className="w-full flex-1 flex items-end">
                  <div
                    key={`${horizon}-${b.key}`}
                    className={`diag-bar-grow w-full overflow-hidden flex flex-col justify-end transition-all duration-500 ${
                      isEndfield ? 'rounded-none' : 'rounded-t-md'
                    }`}
                    style={{
                      height: `${totalPct}%`,
                      border: '1px solid var(--surface-border)',
                      background: b.total === 0 ? 'var(--surface-inset)' : 'transparent',
                      '--bar-idx': Math.min(idx, 14),
                    } as React.CSSProperties}
                  >
                    {b.projected > 0 && (
                      <div
                        style={{
                          height: `${100 - directShare}%`,
                          background: isEndfield ? 'rgba(20, 21, 24, 0.22)' : 'var(--brand-soft)',
                        }}
                      />
                    )}
                    {b.direct > 0 && (
                      <div
                        style={{
                          height: `${directShare}%`,
                          background: isEndfield
                            ? idx === 0
                              ? 'var(--ef-yellow)'
                              : 'var(--ef-monolith)'
                            : idx === 0
                              ? 'var(--brand)'
                              : 'var(--coral)',
                        }}
                      />
                    )}
                  </div>
                </div>
                <div className="text-center leading-tight min-h-[22px]">
                  <div className="text-[10px] font-bold whitespace-nowrap">{b.label}</div>
                  {horizon !== '30d' && (
                    <div className="text-[9px] font-mono whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                      {horizon === '7d' ? b.sub : b.sub.slice(0, 5)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1" style={{ color: 'var(--text-muted)' }}>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 inline-block"
                style={{ background: isEndfield ? 'var(--ef-monolith)' : 'var(--coral)' }}
              />
              直接已排期到期
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 inline-block border"
                style={{
                  background: isEndfield ? 'rgba(20, 21, 24, 0.22)' : 'var(--brand-soft)',
                  borderColor: 'var(--surface-border)',
                }}
              />
              按曲线后续级联回声
            </span>
          </div>
          <span className="font-mono text-[10px]">悬停任意柱条查看精确拆解</span>
        </div>
      </div>
    </AstraSurface>
  );
};

interface Props {
  diagnostics: DiagnosticsResponse;
  accent: AccentType;
  themeStyle: ThemeStyle;
}

export const LearningDiagnosticsPanel: React.FC<Props> = ({ diagnostics, accent, themeStyle }) => {
  const isEndfield = themeStyle === 'endfield-protocol';
  const pillRadius = getParadigmRadius(themeStyle, 'pill');
  const cardRadius = getParadigmRadius(themeStyle, 'card');
  const enterCls = getParadigmEnterClass(themeStyle);

  const {
    data_source,
    mode_breakdown,
    recognize_vs_spell_gap,
    listen_vs_write_gap,
    pos_error_rates,
    length_error_rates,
    spelling_error_patterns,
    daily_efficiency,
    workload_forecast,
    insights,
  } = diagnostics;

  const maxGain = Math.max(1, ...daily_efficiency.days.map((d) => d.retention_gain));

  return (
    <div className={`space-y-6 ${enterCls}`}>
      {/* Telemetry Source Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-2.5 py-1 ${pillRadius} font-mono text-[11px] font-bold inline-flex items-center gap-1.5`}
            style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
          >
            <Activity className="w-3.5 h-3.5" />
            行为遥测样本：{data_source.event_count} 次精细作答 · {data_source.progress_count} 个活跃词元
          </span>
          {data_source.breakdown_source !== 'events' && (
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              （词性/词长错误率已融合历史词库进度以消除冷启动空白）
            </span>
          )}
        </div>
      </div>

      {/* 1. Actionable Diagnostic Insights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 astra-stagger">
        {insights.map((ins, i) => {
          const color =
            ins.level === 'warn' ? 'var(--danger)' : ins.level === 'tip' ? 'var(--warning)' : 'var(--success)';
          const soft =
            ins.level === 'warn' ? 'var(--danger-soft)' : ins.level === 'tip' ? 'var(--warning-soft)' : 'var(--success-soft)';
          return (
            <AstraSurface key={i} themeStyle={themeStyle} variant="card" className="p-4 flex items-start gap-3">
              <div
                className={`w-9 h-9 ${cardRadius} shrink-0 flex items-center justify-center`}
                style={{ background: soft, color }}
              >
                {ins.level === 'warn' ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : ins.level === 'tip' ? (
                  <Lightbulb className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm font-extrabold">{ins.title}</div>
                  <span
                    className={`font-mono text-[11px] font-bold px-2 py-0.5 ${pillRadius} shrink-0`}
                    style={{ background: soft, color }}
                  >
                    {ins.metric}
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {ins.detail}
                </p>
              </div>
            </AstraSurface>
          );
        })}
      </div>

      {/* 2. Three-Track Skill Comparison + Recognize-vs-Spell & Listen-vs-Write Gaps */}
      <AstraSurface themeStyle={themeStyle} variant="panel" chamfer className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
              <Target className="w-4 h-4" style={{ color: 'var(--brand)' }} />
              认词 / 听写 / 默写三轨能力落差诊断
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              定位「认识单词但无法正确拼写」与「听得懂但无法默写」的产出断层
            </p>
          </div>
          {recognize_vs_spell_gap.gap_pct !== null && (
            <span
              className={`px-3 py-1 ${pillRadius} font-mono text-xs font-bold`}
              style={{
                background: recognize_vs_spell_gap.gap_pct >= 12 ? 'var(--danger-soft)' : 'var(--success-soft)',
                color: recognize_vs_spell_gap.gap_pct >= 12 ? 'var(--danger)' : 'var(--success)',
              }}
            >
              认→拼落差：{recognize_vs_spell_gap.gap_pct > 0 ? `+${recognize_vs_spell_gap.gap_pct}%` : `${recognize_vs_spell_gap.gap_pct}%`}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {mode_breakdown.map((m) => (
            <AstraMetricTile
              key={m.mode}
              themeStyle={themeStyle}
              label={`${m.label} (${m.total} 次)`}
              value={m.accuracy !== null ? `${m.accuracy}%` : '待采样'}
              hint={
                m.total > 0
                  ? `对 ${m.correct} / 错 ${m.wrong}${m.avg_seconds !== null ? ` · 均耗时 ${m.avg_seconds}s` : ''}`
                  : '完成该模式练习后自动生成'
              }
              accentColor={
                m.accuracy === null
                  ? 'var(--text-muted)'
                  : m.accuracy >= 85
                    ? 'var(--success)'
                    : m.accuracy >= 65
                      ? 'var(--warning)'
                      : 'var(--danger)'
              }
            />
          ))}
        </div>

        {/* Concrete Gap Words Lists */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className={`astra-inset ${cardRadius} p-4 space-y-2.5`}>
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <Keyboard className="w-3.5 h-3.5" style={{ color: 'var(--coral)' }} />
                认识但拼写易错词 ({recognize_vs_spell_gap.gap_word_count})
              </span>
              <span className="font-mono text-[11px]" style={{ color: 'var(--coral)' }}>
                占比 {recognize_vs_spell_gap.gap_ratio_pct}%
              </span>
            </div>
            {recognize_vs_spell_gap.words.length === 0 ? (
              <div className="text-xs py-3" style={{ color: 'var(--text-muted)' }}>
                暂无明显的「认得出却拼不准」断层词，继续完成听写/默写后将自动捕获。
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {recognize_vs_spell_gap.words.map((w) => (
                  <button
                    key={`rs-${w.word_lower}`}
                    type="button"
                    onClick={() => void playEnglishAudio(w.word, accent)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 ${pillRadius} border text-xs cursor-pointer hover:opacity-90`}
                    style={{ background: 'var(--surface-card)', borderColor: 'var(--surface-border)' }}
                    title={`${w.summary}（认对 ${w.recognize_ok} 次 · 拼错 ${w.spell_fail} 次，点击朗读）`}
                  >
                    <Volume2 className="w-3 h-3" style={{ color: 'var(--coral)' }} />
                    <span className="font-bold">{w.word}</span>
                    <span className="text-[10px] font-mono" style={{ color: 'var(--danger)' }}>
                      ×{w.spell_fail}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={`astra-inset ${cardRadius} p-4 space-y-2.5`}>
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <Ear className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                听得懂 / 认得出但无法默写 ({listen_vs_write_gap.gap_word_count})
              </span>
              <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                点击词签即听发音
              </span>
            </div>
            {listen_vs_write_gap.words.length === 0 ? (
              <div className="text-xs py-3" style={{ color: 'var(--text-muted)' }}>
                暂无「听懂但默写卡壳」记录，完成单元听写与默写闯关后将精准列出。
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {listen_vs_write_gap.words.map((w) => (
                  <button
                    key={`lw-${w.word_lower}`}
                    type="button"
                    onClick={() => void playEnglishAudio(w.word, accent)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 ${pillRadius} border text-xs cursor-pointer hover:opacity-90`}
                    style={{ background: 'var(--surface-card)', borderColor: 'var(--surface-border)' }}
                    title={`${w.summary} · ${w.reason}`}
                  >
                    <Volume2 className="w-3 h-3" style={{ color: 'var(--brand)' }} />
                    <span className="font-bold">{w.word}</span>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {w.summary.slice(0, 8)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </AstraSurface>

      {/* 3. High-Frequency LCS Spelling Error Patterns */}
      <AstraSurface themeStyle={themeStyle} variant="panel" chamfer className="p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--warning)' }} />
            高频拼写错误模式（基于 LCS 字符级差异自动归类）
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            每次听写或默写拼错时，系统自动分析错误类型并保留真实错拼样本对照
          </p>
        </div>

        {spelling_error_patterns.length === 0 ? (
          <div className={`astra-inset ${cardRadius} p-6 text-center text-xs`} style={{ color: 'var(--text-muted)' }}>
            暂未检测到拼写失误样本（全对或尚未进行听写/默写练习）。下次拼错时将自动识别元音混淆、双写遗漏、字母倒置与词尾错误。
          </div>
        ) : (
          <div className="space-y-3">
            {spelling_error_patterns.map((p) => (
              <div key={p.tag} className={`astra-inset ${cardRadius} p-4 space-y-2`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-extrabold">{p.label}</span>
                    <span className="font-mono text-[10px] opacity-60">{p.tag}</span>
                  </div>
                  <div className="font-mono text-xs font-bold" style={{ color: 'var(--danger)' }}>
                    {p.count} 次 · {p.share_pct}%
                  </div>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-border)' }}>
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${Math.max(6, p.share_pct)}%`,
                      background: isEndfield ? 'var(--ef-monolith)' : 'var(--danger)',
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span style={{ color: 'var(--text-secondary)' }}>{p.tip}</span>
                  {p.examples.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                      {p.examples.map((ex, i) => (
                        <span
                          key={i}
                          className={`px-2 py-0.5 ${pillRadius} border`}
                          style={{ background: 'var(--surface-card)', borderColor: 'var(--surface-border)' }}
                        >
                          <span className="line-through" style={{ color: 'var(--danger)' }}>
                            {ex.typed}
                          </span>
                          <span className="mx-1 opacity-50">→</span>
                          <strong style={{ color: 'var(--success)' }}>{ex.word}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </AstraSurface>

      {/* 4. Part-of-Speech & Word-Length Error Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <AstraSurface themeStyle={themeStyle} variant="panel" className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <BarChart2 className="w-4 h-4" style={{ color: 'var(--brand)' }} />
              不同词性错误率分布
            </h3>
            <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
              按错误率直觉定位弱项
            </span>
          </div>
          {pos_error_rates.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              暂无词性答题记录
            </div>
          ) : (
            <div className="space-y-3">
              {pos_error_rates.map((r) => {
                const col = r.error_rate >= 45 ? 'var(--danger)' : r.error_rate >= 25 ? 'var(--warning)' : 'var(--success)';
                return (
                  <div key={r.pos} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">{r.label}</span>
                      <span className="font-mono" style={{ color: col }}>
                        错误率 {r.error_rate}% ({r.wrong}/{r.total})
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full astra-inset overflow-hidden">
                      <div
                        className="h-full transition-all duration-500"
                        style={{ width: `${Math.max(r.wrong > 0 ? 4 : 0, r.error_rate)}%`, background: col }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </AstraSurface>

        <AstraSurface themeStyle={themeStyle} variant="panel" className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--coral)' }} />
              不同词长错误率分布
            </h3>
            <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
              检测长难词与词组瓶颈
            </span>
          </div>
          {length_error_rates.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              暂无词长答题记录
            </div>
          ) : (
            <div className="space-y-3">
              {length_error_rates.map((r) => {
                const col = r.error_rate >= 45 ? 'var(--danger)' : r.error_rate >= 25 ? 'var(--warning)' : 'var(--brand)';
                return (
                  <div key={r.bucket} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">{r.label}</span>
                      <span className="font-mono" style={{ color: col }}>
                        错误率 {r.error_rate}% ({r.wrong}/{r.total})
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full astra-inset overflow-hidden">
                      <div
                        className="h-full transition-all duration-500"
                        style={{ width: `${Math.max(r.wrong > 0 ? 4 : 0, r.error_rate)}%`, background: col }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </AstraSurface>
      </div>

      {/* 5. Daily Study Time vs Actual Memory Retention Gain */}
      <AstraSurface themeStyle={themeStyle} variant="panel" className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
              <Clock className="w-4 h-4" style={{ color: 'var(--success)' }} />
              每日学习时间与实际记忆收益
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              综合学习时长、处理词量与正确率，衡量每 10 分钟真实净记忆产出
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span
              className={`px-3 py-1 ${pillRadius} font-bold`}
              style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
            >
              均值 {daily_efficiency.avg_words_per_10min} 词 / 10min
            </span>
            {daily_efficiency.best_day && (
              <span className={`px-3 py-1 ${pillRadius} astra-inset`} style={{ color: 'var(--text-secondary)' }}>
                最佳日 {daily_efficiency.best_day.study_date.slice(5)} · 净收益 {daily_efficiency.best_day.retention_gain} 词
              </span>
            )}
          </div>
        </div>

        {daily_efficiency.days.length === 0 ? (
          <div className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            完成任意学习轮次后即刻呈现每日时间-收益效率曲线
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {daily_efficiency.days.slice(-8).map((d) => {
                const wPct = Math.max(6, Math.round((d.retention_gain / maxGain) * 100));
                return (
                  <div key={d.study_date} className={`astra-inset ${cardRadius} p-3 space-y-1.5 text-xs`}>
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold">{d.study_date.slice(5)}</span>
                      <span className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {d.minutes}m{d.is_estimated_time ? ' (估)' : ''} · 正确率 {d.accuracy}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-border)' }}>
                      <div
                        className="h-full"
                        style={{
                          width: `${wPct}%`,
                          background: isEndfield ? 'var(--ef-yellow)' : 'linear-gradient(90deg, var(--brand), var(--success))',
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span style={{ color: 'var(--text-muted)' }}>
                        处理 {d.words_processed} 词 → 净记忆 <strong>{d.retention_gain}</strong> 词
                      </span>
                      <span className="font-mono font-bold" style={{ color: 'var(--success)' }}>
                        {d.words_per_10min}/10m
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </AstraSurface>

      {/* 6. 7 / 30 / 90 Day Workload Forecast */}
      <WorkloadForecastCard forecast={workload_forecast} themeStyle={themeStyle} />
    </div>
  );
};
