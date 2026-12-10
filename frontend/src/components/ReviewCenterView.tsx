import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  Flame,
  Play,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { api } from '../lib/api';
import type { DiagnosticsResponse, ReviewSummaryResponse, ThemeStyle } from '../types';
import { WorkloadForecastCard } from './LearningDiagnosticsPanel';

interface Props {
  activeBookId: string;
  themeStyle?: ThemeStyle;
  onStartReview: () => void;
  onStartWrongbook: () => void;
  onOpenDiagnostics?: () => void;
}

export const ReviewCenterView: React.FC<Props> = ({
  themeStyle = 'liquid-glass',
  onStartReview,
  onStartWrongbook,
  onOpenDiagnostics,
}) => {
  const [data, setData] = useState<ReviewSummaryResponse | null>(null);
  const [diag, setDiag] = useState<DiagnosticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getReviewSummary(), api.getDiagnostics().catch(() => null)])
      .then(([rev, d]) => {
        setData(rev);
        if (d) setDiag(d);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="astra-panel rounded-3xl p-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        正在计算你的艾宾浩斯遗忘曲线...
      </div>
    );
  }

  const maxForecast = Math.max(1, ...data.forecast.map((f) => f.count));
  const totalStageWords = Math.max(1, data.stages.reduce((s, x) => s + x.count, 0));

  return (
    <div className="space-y-6 pb-12 astra-enter">
      {/* Hero Launch Card */}
      <section className="astra-panel astra-specular astra-glass-shimmer rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full astra-pill text-xs font-bold">
              <BrainCircuit className="w-4 h-4" />
              <span>ASTRA 双轨艾宾浩斯智能复习引擎</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              今日到期复习：<span style={{ color: 'var(--accent)' }}>{data.due_now}</span> 个单词
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              系统已自动聚合你的「短期高频回炉错词」与「3~5 天到期熟词」。每次答对都会拉长记忆曲线，每次遗忘都会自动降级打回短期强化队列。
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
              <span className="px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                <Flame className="w-3.5 h-3.5" />
                错词紧急回炉：{data.due_wrong} 词
              </span>
              <span className="px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                <Sparkles className="w-3.5 h-3.5" />
                熟词曲线到期：{data.due_familiar} 词
              </span>
              <span className="px-3 py-1.5 rounded-xl astra-inset inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <AlertCircle className="w-3.5 h-3.5" />
                错词本总计：{data.wrongbook_total} 词
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 min-w-[210px]">
            <button
              type="button"
              disabled={data.due_now === 0}
              onClick={onStartReview}
              className="astra-btn astra-btn-primary px-6 py-3.5 text-sm"
            >
              <Play className="w-4 h-4" />
              <span>{data.due_now > 0 ? `立即开始智能复习 (${data.due_now})` : '今日复习已清空'}</span>
            </button>
            <button
              type="button"
              disabled={data.wrongbook_total === 0}
              onClick={onStartWrongbook}
              className="astra-btn astra-btn-secondary px-6 py-3 text-sm"
            >
              专项攻克错词本 ({data.wrongbook_total})
            </button>
            {onOpenDiagnostics && (
              <button
                type="button"
                onClick={onOpenDiagnostics}
                className="astra-btn astra-btn-secondary px-6 py-2.5 text-xs"
              >
                <Activity className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                <span>学习行为深度诊断</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Dual Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7 / 30 / 90-Day Interactive Workload Forecast */}
        <div className="lg:col-span-7">
          {diag?.workload_forecast ? (
            <WorkloadForecastCard forecast={diag.workload_forecast} themeStyle={themeStyle} compact />
          ) : (
            <section className="astra-panel rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold flex items-center gap-2">
                    <CalendarDays className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    未来 7 天艾宾浩斯复习预报
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    首次答对的熟词会自动错峰分散在 3~5 天内出现
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2.5 items-end h-48 pt-4">
                {data.forecast.map((f, idx) => {
                  const pct = Math.max(8, Math.round((f.count / maxForecast) * 100));
                  return (
                    <div key={f.day} className="flex flex-col items-center gap-2 h-full justify-end">
                      <div className="text-xs font-bold" style={{ color: idx === 0 ? 'var(--accent)' : 'var(--text-secondary)' }}>
                        {f.count}
                      </div>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className="w-full rounded-t-xl transition-all duration-500"
                          style={{
                            height: `${f.count === 0 ? 6 : pct}%`,
                            background:
                              idx === 0
                                ? 'linear-gradient(180deg, var(--accent), var(--accent-2))'
                                : 'var(--accent-soft)',
                            border: '1px solid var(--surface-border)',
                          }}
                        />
                      </div>
                      <div className="text-center">
                        <div className="text-[11px] font-bold">{f.label}</div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{f.day}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Stage Distribution */}
        <section className="lg:col-span-5 astra-panel rounded-3xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--success)' }} />
              个人词汇记忆深度分布
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              随着艾宾浩斯复习推进，单词将从左向右逐步固化为永久记忆
            </p>
          </div>

          <div className="space-y-3">
            {data.stages.map((st) => {
              const pct = Math.round((st.count / totalStageWords) * 100);
              const color =
                st.stage === 0
                  ? 'var(--danger)'
                  : st.stage === 1
                    ? 'var(--warning)'
                    : st.stage === 6
                      ? 'var(--success)'
                      : 'var(--accent)';
              return (
                <div key={st.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Stage {st.stage} · {st.label}</span>
                    <span className="font-mono font-bold" style={{ color }}>{st.count} 词</span>
                  </div>
                  <div className="h-2.5 rounded-full astra-inset overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${st.count > 0 ? Math.max(4, pct) : 0}%`, background: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Curve Rules Explanation Card */}
      <section className="astra-panel rounded-3xl p-6">
        <h3 className="text-sm font-extrabold mb-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          Astra 双轨艾宾浩斯记忆调度逻辑说明
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
          <div className="astra-inset rounded-2xl p-4 space-y-1">
            <div className="font-bold" style={{ color: 'var(--danger)' }}>① 生词 / 错词 · 高频回炉轨</div>
            <p style={{ color: 'var(--text-secondary)' }}>
              初遇选错、拼错、5秒超时或点击「看答案」→ 立即加入账号专属错词本，并在当前学习轮次中 2~3 题后再次弹出回炉，随后按 <strong>当天 → 1天 → 3天 → 7天 → 15天 → 30天</strong> 稳固强化。
            </p>
          </div>
          <div className="astra-inset rounded-2xl p-4 space-y-1">
            <div className="font-bold" style={{ color: 'var(--accent)' }}>② 首遇秒对 · 熟词直通轨 (3~5天)</div>
            <p style={{ color: 'var(--text-secondary)' }}>
              第一次遇见就直接答对的单词自动判定为准熟词，跳过高频打扰，直接排入艾宾浩斯 <strong>3~5 天后</strong> 复现巩固，后续按 <strong>10天 → 21天 → 45天 → 90天</strong> 拉长。
            </p>
          </div>
          <div className="astra-inset rounded-2xl p-4 space-y-1">
            <div className="font-bold" style={{ color: 'var(--success)' }}>③ 错词毕业 & 一键斩词</div>
            <p style={{ color: 'var(--text-secondary)' }}>
              错词本里的单词在复习中<strong>连续答对 2 次</strong>即自动移出待攻克错词本；极其熟悉的词可点击「太简单 / 斩词」直接进入 180 天轻量抽查。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
