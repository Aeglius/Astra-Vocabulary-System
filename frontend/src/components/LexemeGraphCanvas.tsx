/**
 * Astra Vocabulary System - Interactive Lexical Knowledge Graph (v6.2)
 * Adapts visual geometry, connectors, and typography natively across all 12 design paradigms.
 * Supports two modes:
 *   - compact: embedded inside Word Detail Modal & StudyArena post-answer reveal
 *   - explorer: full-workspace interactive graph browser with live search & hub starters
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Compass,
  GitBranch,
  Layers,
  Link2,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { api } from '../lib/api';
import { playEnglishAudio } from '../lib/audio';
import type {
  AccentType,
  LexemeGraphNode,
  LexemeGraphResponse,
  LexemeHubResponse,
  LexemeRelType,
  LexemeSearchItem,
  ThemeStyle,
} from '../types';
import { AstraSurface, getParadigmEnterClass, getParadigmRadius } from './primitives/SurfacePrimitives';

interface Props {
  initialWord?: string;
  accent: AccentType;
  themeStyle: ThemeStyle;
  mode?: 'compact' | 'explorer';
  onJumpToWordbook?: (word: string) => void;
}

const REL_META: Record<
  LexemeRelType,
  { label: string; short: string; color: string; softBg: string; desc: string }
> = {
  synonym: {
    label: '近义辨析',
    short: '近义词',
    color: 'var(--brand)',
    softBg: 'var(--brand-soft)',
    desc: '同义 / 语义近邻词群',
  },
  derivative: {
    label: '同根派生',
    short: '派生词',
    color: 'var(--success)',
    softBg: 'var(--success-soft)',
    desc: '同词根 / 词性屈折家族',
  },
  phrase: {
    label: '固定搭配',
    short: '搭配',
    color: 'var(--coral)',
    softBg: 'var(--coral-soft)',
    desc: '高频词组与考纲搭配',
  },
  confusable: {
    label: '易混淆词',
    short: '形近词',
    color: 'var(--warning)',
    softBg: 'var(--warning-soft)',
    desc: '拼写编辑距离 ≤ 2 的高危形近陷阱',
  },
};

const REL_ORDER: LexemeRelType[] = ['synonym', 'derivative', 'phrase', 'confusable'];

const SHARP_STYLES = new Set<ThemeStyle>([
  'editorial',
  'arch-deck',
  'tokyo-tdc',
  'dumbar-poster',
  'cinema-monograph',
  'endfield-protocol',
]);

interface PlacedNode {
  node: LexemeGraphNode;
  x: number;
  y: number;
  w: number;
  h: number;
}

function layoutRadialNodes(
  nodes: LexemeGraphNode[],
  filter: LexemeRelType | 'all',
  width: number,
  height: number
): PlacedNode[] {
  const cx = width / 2;
  const cy = height / 2;
  const rx = width * 0.365;
  const ry = height * 0.385;

  // Pick a balanced, crisp subset (max 8 orbital nodes -> >= 45deg spacing -> zero clutter;
  // all remaining edges stay accessible in the interactive matrix directly beneath!)
  let selected: LexemeGraphNode[] = [];
  if (filter === 'all') {
    const byType: Record<LexemeRelType, LexemeGraphNode[]> = {
      synonym: [],
      derivative: [],
      phrase: [],
      confusable: [],
    };
    for (const n of nodes) byType[n.rel_type].push(n);
    const activeTypes = REL_ORDER.filter((t) => byType[t].length > 0);
    const maxTotal = 8;
    // Round-robin fill up to 8 nodes across active relation categories in semantic order
    const picked: Record<LexemeRelType, LexemeGraphNode[]> = {
      synonym: [],
      confusable: [],
      phrase: [],
      derivative: [],
    };
    let count = 0;
    let round = 0;
    while (count < maxTotal && round < 8) {
      let added = false;
      for (const t of activeTypes) {
        if (count >= maxTotal) break;
        if (byType[t][round]) {
          picked[t].push(byType[t][round]);
          count++;
          added = true;
        }
      }
      if (!added) break;
      round++;
    }
    // Clockwise semantic ordering: Top (synonym) -> Right (confusable) -> Bottom (phrase) -> Left (derivative)
    selected = [...picked.synonym, ...picked.confusable, ...picked.phrase, ...picked.derivative];
  } else {
    selected = nodes.filter((n) => n.rel_type === filter).slice(0, 8);
  }

  const total = selected.length;
  if (total === 0) return [];

  const startDeg = total === 8 ? -112.5 : -90;
  const stepDeg = 360 / total;
  const placed: PlacedNode[] = selected.map((node, idx) => {
    const deg = startDeg + idx * stepDeg;
    const rad = (deg * Math.PI) / 180;
    const x = cx + rx * Math.cos(rad);
    const y = cy + ry * Math.sin(rad);
    const estW = Math.max(114, Math.min(164, Math.min(node.word.length, 18) * 7.8 + 38));
    return { node, x, y, w: estW, h: 46 };
  });

  // Deterministic AABB anti-overlap pass (guarantees zero node-node or node-center collision)
  const padX = 12;
  const padY = 10;
  const centerHalfW = 114;
  const centerHalfH = 48;

  for (let iter = 0; iter < 12; iter++) {
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      // Keep clear of center hub box
      const dcx = a.x - cx;
      const dcy = a.y - cy;
      const minCx = centerHalfW + a.w / 2 + 14;
      const minCy = centerHalfH + a.h / 2 + 12;
      if (Math.abs(dcx) < minCx && Math.abs(dcy) < minCy) {
        const pushX = minCx - Math.abs(dcx);
        const pushY = minCy - Math.abs(dcy);
        if (pushY <= pushX) a.y += (dcy >= 0 ? 1 : -1) * pushY;
        else a.x += (dcx >= 0 ? 1 : -1) * pushX;
      }
      // Keep clear of every other orbital node
      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const needX = (a.w + b.w) / 2 + padX;
        const needY = (a.h + b.h) / 2 + padY;
        if (Math.abs(dx) < needX && Math.abs(dy) < needY) {
          const ovX = needX - Math.abs(dx);
          const ovY = needY - Math.abs(dy);
          if (ovY <= ovX) {
            const s = dy >= 0 ? 1 : -1;
            a.y -= (s * ovY) / 2;
            b.y += (s * ovY) / 2;
          } else {
            const s = dx >= 0 ? 1 : -1;
            a.x -= (s * ovX) / 2;
            b.x += (s * ovX) / 2;
          }
        }
      }
      // Clamp cleanly inside SVG viewBox
      a.x = Math.max(a.w / 2 + 12, Math.min(width - a.w / 2 - 12, a.x));
      a.y = Math.max(a.h / 2 + 10, Math.min(height - a.h / 2 - 10, a.y));
    }
  }

  return placed;
}

function getStatusColor(status: string, inWrongbook: boolean): string {
  if (inWrongbook) return 'var(--danger)';
  if (status === 'mastered') return 'var(--success)';
  if (status === 'review' || status === 'learning') return 'var(--brand)';
  return 'var(--text-muted)';
}

export const LexemeGraphCanvas: React.FC<Props> = ({
  initialWord,
  accent,
  themeStyle,
  mode = 'compact',
  onJumpToWordbook,
}) => {
  const [activeWord, setActiveWord] = useState<string>(initialWord || 'reflect');
  const [history, setHistory] = useState<string[]>([]);
  const [graph, setGraph] = useState<LexemeGraphResponse | null>(null);
  const [hub, setHub] = useState<LexemeHubResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [relFilter, setRelFilter] = useState<LexemeRelType | 'all'>('all');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  // Explorer search autocomplete
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<LexemeSearchItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const isEndfield = themeStyle === 'endfield-protocol';
  const isLivepaper = themeStyle === 'livepaper-dot';
  const isCeladon = themeStyle === 'song-celadon';
  const isCinema = themeStyle === 'cinema-monograph';
  const isSharp = SHARP_STYLES.has(themeStyle);
  const pillRadius = getParadigmRadius(themeStyle, 'pill');
  const cardRadius = getParadigmRadius(themeStyle, 'card');
  const enterCls = getParadigmEnterClass(themeStyle);

  useEffect(() => {
    if (initialWord && initialWord.trim().toLowerCase() !== activeWord.toLowerCase()) {
      setActiveWord(initialWord.trim());
      setHistory([]);
      setRelFilter('all');
    }
  }, [initialWord]);

  useEffect(() => {
    if (mode === 'explorer') {
      api.getLexemeHub()
        .then((res) => setHub(res))
        .catch(() => {});
    }
  }, [mode]);

  useEffect(() => {
    if (!activeWord) return;
    let alive = true;
    setLoading(true);
    setError('');
    api.getLexemeGraph(activeWord)
      .then((res) => {
        if (!alive) return;
        setGraph(res);
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : '加载词汇知识图谱失败');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [activeWord]);

  useEffect(() => {
    if (mode !== 'explorer') return;
    const q = searchInput.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api.searchLexemes(q, 10)
        .then((r) => setSearchResults(r.items || []))
        .catch(() => setSearchResults([]));
    }, 150);
    return () => clearTimeout(timer);
  }, [searchInput, mode]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const pivotTo = useCallback(
    (nextWord: string) => {
      const clean = nextWord.trim();
      if (!clean) return;
      if (clean.toLowerCase() === activeWord.toLowerCase()) return;
      setHistory((prev) => [...prev.slice(-6), activeWord]);
      setActiveWord(clean);
      setRelFilter('all');
      setHoveredKey(null);
      setSearchOpen(false);
    },
    [activeWord]
  );

  const goBackHistory = () => {
    if (history.length === 0) return;
    const prevWord = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setActiveWord(prevWord);
    setRelFilter('all');
  };

  const svgW = mode === 'explorer' ? 880 : 760;
  const svgH = mode === 'explorer' ? 500 : 420;

  const placedNodes = useMemo(() => {
    if (!graph) return [];
    return layoutRadialNodes(graph.nodes, relFilter, svgW, svgH);
  }, [graph, relFilter, svgW, svgH]);

  const visibleListNodes = useMemo(() => {
    if (!graph) return [];
    return relFilter === 'all' ? graph.nodes : graph.nodes.filter((n) => n.rel_type === relFilter);
  }, [graph, relFilter]);

  const hoveredNode = useMemo(() => {
    if (!hoveredKey || !graph) return null;
    return graph.nodes.find((n) => `${n.rel_type}:${n.word_lower}` === hoveredKey) || null;
  }, [hoveredKey, graph]);

  const nodeRx = isSharp ? (isCinema ? 4 : 0) : isLivepaper ? 14 : 12;
  const centerRx = isSharp ? (isCinema ? 5 : 0) : isLivepaper ? 18 : 16;

  return (
    <div className={`space-y-4 ${enterCls}`}>
      {/* Explorer Header: Search + Hub Quick-Launch */}
      {mode === 'explorer' && (
        <AstraSurface themeStyle={themeStyle} variant="panel" chamfer className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div
                className="font-mono text-[11px] uppercase tracking-[0.2em] font-bold flex items-center gap-1.5"
                style={{ color: isEndfield ? 'var(--ef-yellow-text)' : 'var(--brand)' }}
              >
                <GitBranch className="w-3.5 h-3.5" />
                {isEndfield ? '// LEXEME GRAPH :: SEMANTIC & MORPHOLOGICAL WEB' : '03 · 词汇知识图谱 · LEXICAL KNOWLEDGE GRAPH'}
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                不再孤立背单词：词根派生 · 近义辨析 · 考纲搭配 · 形近预警一网打尽
              </h2>
              {hub && (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  本地离线图谱已索引 <strong className="font-mono">{hub.stats.total_edges.toLocaleString()}</strong> 条词汇关联边与{' '}
                  <strong className="font-mono">{hub.stats.total_etymologies.toLocaleString()}</strong> 条词根词缀拆解，点击任意节点即可实时跃迁探索。
                </p>
              )}
            </div>

            {/* Instant Search Box */}
            <div ref={searchBoxRef} className="relative w-full sm:w-80">
              <div className={`astra-inset ${cardRadius} px-3.5 py-2.5 flex items-center gap-2`}>
                <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={searchInput}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchInput.trim()) {
                      e.preventDefault();
                      pivotTo(searchInput.trim());
                    }
                  }}
                  placeholder="输入任意英文词或中文释义探索图谱..."
                  className="flex-1 bg-transparent text-xs outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>

              {searchOpen && searchResults.length > 0 && (
                <div
                  className={`absolute left-0 right-0 mt-1.5 z-40 astra-panel-strong ${cardRadius} border shadow-xl max-h-72 overflow-y-auto divide-y`}
                  style={{ borderColor: 'var(--surface-border-strong)' }}
                >
                  {searchResults.map((item) => (
                    <button
                      key={item.word_lower}
                      type="button"
                      onClick={() => {
                        setSearchInput(item.word);
                        pivotTo(item.word);
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-black/5 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm">{item.word}</span>
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ background: getStatusColor(item.status, item.in_wrongbook) }}
                          />
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                          {item.summary}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {item.edge_count} 关联
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Hub Starters: User Focus Words + Classic Showcase */}
          {hub && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              {hub.recent_focus.length > 0 && (
                <>
                  <span className="font-mono text-[10px] uppercase tracking-wider font-bold" style={{ color: 'var(--danger)' }}>
                    你的错词/在学焦点：
                  </span>
                  {hub.recent_focus.slice(0, 5).map((item) => (
                    <button
                      key={`rf-${item.word_lower}`}
                      type="button"
                      onClick={() => pivotTo(item.word)}
                      className={`px-2.5 py-1 ${pillRadius} border text-[11px] font-semibold cursor-pointer transition-all`}
                      style={{
                        borderColor: activeWord.toLowerCase() === item.word_lower ? 'var(--brand)' : 'var(--surface-border)',
                        background: activeWord.toLowerCase() === item.word_lower ? 'var(--brand-soft)' : 'var(--surface-inset)',
                        color: activeWord.toLowerCase() === item.word_lower ? 'var(--brand)' : 'var(--text-primary)',
                      }}
                    >
                      {item.in_wrongbook ? '● ' : ''}
                      {item.word}
                    </button>
                  ))}
                  <span className="opacity-30">|</span>
                </>
              )}
              <span className="font-mono text-[10px] uppercase tracking-wider font-bold" style={{ color: 'var(--text-muted)' }}>
                经典范例：
              </span>
              {hub.showcase.map((item) => (
                <button
                  key={`sc-${item.word_lower}`}
                  type="button"
                  onClick={() => pivotTo(item.word)}
                  className={`px-2.5 py-1 ${pillRadius} border text-[11px] font-semibold cursor-pointer transition-all`}
                  style={{
                    borderColor: activeWord.toLowerCase() === item.word_lower ? 'var(--brand)' : 'var(--surface-border)',
                    background: activeWord.toLowerCase() === item.word_lower ? 'var(--brand-soft)' : 'transparent',
                    color: activeWord.toLowerCase() === item.word_lower ? 'var(--brand)' : 'var(--text-secondary)',
                  }}
                >
                  {item.word}
                </button>
              ))}
            </div>
          )}
        </AstraSurface>
      )}

      {/* Main Graph Container */}
      <AstraSurface
        themeStyle={themeStyle}
        variant={mode === 'explorer' ? 'panel' : 'inset'}
        chamfer={mode === 'explorer'}
        className={mode === 'explorer' ? 'p-5 sm:p-6 space-y-4' : 'p-4 space-y-3'}
      >
        {/* Top Control Row: Breadcrumb + Relation Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            {history.length > 0 && (
              <button
                type="button"
                onClick={goBackHistory}
                className={`astra-btn astra-btn-secondary px-2.5 py-1 text-[11px] ${pillRadius}`}
              >
                <ArrowLeft className="w-3 h-3" />
                返回 {history[history.length - 1]}
              </button>
            )}
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--brand)' }}>
              <Compass className="w-3.5 h-3.5" />
              {graph ? `${graph.center.word} · ${graph.total_edges} 条关联` : '词汇图谱'}
            </span>
            {graph?.center.book_count ? (
              <span
                className={`text-[10px] font-mono px-2 py-0.5 ${pillRadius}`}
                style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
              >
                跨 {graph.center.book_count} 本考纲词书
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setRelFilter('all')}
              className={`px-2.5 py-1 ${pillRadius} font-semibold cursor-pointer border transition-colors`}
              style={
                relFilter === 'all'
                  ? { background: 'var(--brand)', color: '#fff', borderColor: 'var(--brand)' }
                  : { borderColor: 'var(--surface-border)', color: 'var(--text-secondary)' }
              }
            >
              全部 ({graph?.total_edges || 0})
            </button>
            {REL_ORDER.map((rt) => {
              const cnt = graph?.counts?.[rt] || 0;
              const active = relFilter === rt;
              return (
                <button
                  key={rt}
                  type="button"
                  onClick={() => setRelFilter(rt)}
                  className={`px-2.5 py-1 ${pillRadius} font-semibold cursor-pointer border transition-colors`}
                  style={
                    active
                      ? { background: REL_META[rt].color, color: '#fff', borderColor: REL_META[rt].color }
                      : { borderColor: 'var(--surface-border)', color: cnt > 0 ? 'var(--text-primary)' : 'var(--text-muted)', opacity: cnt > 0 ? 1 : 0.55 }
                  }
                >
                  {REL_META[rt].label} ({cnt})
                </button>
              );
            })}
          </div>
        </div>

        {/* Etymology / Root Breakdown Strip */}
        {graph?.center.etymology && (
          <div
            className={`px-3.5 py-2.5 border flex items-start gap-2 text-xs ${cardRadius}`}
            style={{
              background: isEndfield ? 'var(--ef-monolith)' : 'var(--surface-card)',
              color: isEndfield ? 'var(--ef-monolith-fg)' : 'var(--text-primary)',
              borderColor: isEndfield ? 'var(--ef-yellow)' : 'var(--surface-border)',
            }}
          >
            <Sparkles
              className="w-3.5 h-3.5 shrink-0 mt-0.5"
              style={{ color: isEndfield ? 'var(--ef-yellow)' : 'var(--brand)' }}
            />
            <div>
              <span className="font-mono font-bold mr-2 uppercase text-[10px]" style={{ color: isEndfield ? 'var(--ef-yellow)' : 'var(--brand)' }}>
                词根词缀拆解
              </span>
              <span>{graph.center.etymology}</span>
            </div>
          </div>
        )}

        {/* Interactive Radial SVG Knowledge Graph */}
        {loading ? (
          <div className="py-14 text-center text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            正在编织「{activeWord}」词汇知识星图...
          </div>
        ) : error ? (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--danger)' }}>
            {error}
          </div>
        ) : graph ? (
          <div className={mode === 'explorer' ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : 'space-y-3'}>
            {/* Left / Full SVG Canvas */}
            <div className={mode === 'explorer' ? 'lg:col-span-8 space-y-2.5' : 'space-y-2.5'}>
              <div
                className={`relative border overflow-hidden ${cardRadius}`}
                style={{
                  borderColor: isEndfield ? 'var(--surface-border-strong)' : 'var(--surface-border)',
                  background: isEndfield
                    ? 'linear-gradient(to right, rgba(20,21,24,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,21,24,0.04) 1px, transparent 1px), var(--surface-card)'
                    : isCinema
                      ? 'radial-gradient(circle at 50% 50%, rgba(255,214,138,0.07), transparent 62%), var(--surface-inset)'
                      : 'var(--surface-inset)',
                  backgroundSize: isEndfield ? '24px 24px' : undefined,
                }}
              >
                {placedNodes.length === 0 ? (
                  <div className="py-16 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    当前筛选维度暂无关联边，可切换至「全部」或搜索其他核心词。
                  </div>
                ) : (
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-auto block select-none"
                    role="img"
                    aria-label={`${graph.center.word} 词汇知识图谱`}
                  >
                    {/* Subtle orbital guide ellipse */}
                    <ellipse
                      cx={svgW / 2}
                      cy={svgH / 2}
                      rx={svgW * 0.36}
                      ry={svgH * 0.365}
                      fill="none"
                      stroke="var(--surface-border)"
                      strokeWidth={isCeladon ? 0.75 : 1}
                      strokeDasharray={isLivepaper ? '2 6' : isEndfield ? '6 4' : '3 5'}
                      opacity={0.7}
                    />

                    {/* Endfield tactical crosshair */}
                    {isEndfield && (
                      <g stroke="var(--surface-border)" strokeWidth="0.75" opacity="0.55">
                        <line x1={svgW / 2} y1={14} x2={svgW / 2} y2={svgH - 14} />
                        <line x1={18} y1={svgH / 2} x2={svgW - 18} y2={svgH / 2} />
                      </g>
                    )}

                    {/* Edges from center to orbital nodes */}
                    {placedNodes.map(({ node, x, y }, idx) => {
                      const key = `${node.rel_type}:${node.word_lower}`;
                      const isHovered = hoveredKey === key;
                      const dimmed = hoveredKey !== null && !isHovered;
                      const meta = REL_META[node.rel_type];
                      return (
                        <g
                          key={`edge-${graph.center.word_lower}-${key}`}
                          className="kg-edge-draw"
                          opacity={dimmed ? 0.22 : 1}
                          style={{ transition: 'opacity 180ms ease', '--kg-idx': idx } as React.CSSProperties}
                        >
                          <line
                            x1={svgW / 2}
                            y1={svgH / 2}
                            x2={x}
                            y2={y}
                            stroke={isHovered ? meta.color : 'var(--surface-border-strong)'}
                            strokeWidth={isHovered ? 2.2 : isCeladon ? 1 : 1.3}
                            strokeDasharray={
                              isLivepaper
                                ? '2 4'
                                : node.rel_type === 'confusable'
                                  ? '5 3'
                                  : undefined
                            }
                          />
                          {/* Midpoint relation micro-tag on hover */}
                          {isHovered && (
                            <g transform={`translate(${(svgW / 2 + x) / 2}, ${(svgH / 2 + y) / 2})`}>
                              <rect
                                x={-30}
                                y={-10}
                                width={60}
                                height={20}
                                rx={isSharp ? 0 : 10}
                                fill="var(--surface-card)"
                                stroke={meta.color}
                                strokeWidth={1.2}
                              />
                              <text
                                textAnchor="middle"
                                dy="3.5"
                                fontSize="9.5"
                                fontWeight="700"
                                fill={meta.color}
                              >
                                {meta.short}
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}

                    {/* Orbital Neighbor Nodes */}
                    {placedNodes.map(({ node, x, y, w, h }, idx) => {
                      const key = `${node.rel_type}:${node.word_lower}`;
                      const isHovered = hoveredKey === key;
                      const dimmed = hoveredKey !== null && !isHovered;
                      const meta = REL_META[node.rel_type];
                      const statusCol = getStatusColor(node.progress.status, node.progress.in_wrongbook);
                      const subLabel =
                        node.rel_type === 'derivative' && node.pos
                          ? `${node.pos} · ${meta.short}`
                          : node.rel_type === 'confusable' && node.meta?.dist
                            ? `形近 d=${String(node.meta.dist)}`
                            : meta.short;
                      const displayTxt = node.word.length > 20 ? `${node.word.slice(0, 18)}…` : node.word;

                      return (
                        <g
                          key={`node-${graph.center.word_lower}-${key}`}
                          transform={`translate(${x - w / 2}, ${y - h / 2})`}
                          className={node.can_pivot ? 'cursor-pointer' : 'cursor-default'}
                          opacity={dimmed ? 0.45 : 1}
                          style={{ transition: 'opacity 180ms ease' }}
                          onMouseEnter={() => setHoveredKey(key)}
                          onMouseLeave={() => setHoveredKey(null)}
                          onClick={() => {
                            if (node.can_pivot) pivotTo(node.word_lower);
                            else void playEnglishAudio(node.word, accent);
                          }}
                        >
                          <g className="kg-node-pop" style={{ '--kg-idx': idx } as React.CSSProperties}>
                          <rect
                            width={w}
                            height={h}
                            rx={nodeRx}
                            fill="var(--surface-card)"
                            stroke={isHovered ? meta.color : 'var(--surface-border-strong)'}
                            strokeWidth={isHovered ? 2 : 1.1}
                          />
                          {/* Left relation accent stripe */}
                          <rect
                            x={0}
                            y={isSharp ? 0 : 8}
                            width={3.5}
                            height={isSharp ? h : h - 16}
                            rx={isSharp ? 0 : 2}
                            fill={meta.color}
                          />
                          {/* Mastery status dot */}
                          <circle cx={w - 11} cy={12} r={3.5} fill={statusCol} />
                          <text
                            x={12}
                            y={21}
                            fontSize="12.5"
                            fontWeight="800"
                            fill="var(--text-primary)"
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {displayTxt}
                          </text>
                          <text
                            x={12}
                            y={37}
                            fontSize="9.8"
                            fontWeight="600"
                            fill="var(--text-muted)"
                          >
                            {subLabel}
                          </text>
                          </g>
                        </g>
                      );
                    })}

                    {/* Center Hub Node */}
                    {(() => {
                      const cw = Math.max(168, Math.min(220, graph.center.word.length * 11 + 66));
                      const ch = 78;
                      const cx0 = svgW / 2 - cw / 2;
                      const cy0 = svgH / 2 - ch / 2;
                      const centerSummary =
                        graph.center.summary.length > 16
                          ? `${graph.center.summary.slice(0, 15)}…`
                          : graph.center.summary;
                      return (
                        <g
                          transform={`translate(${cx0}, ${cy0})`}
                          className="cursor-pointer"
                          onClick={() => void playEnglishAudio(graph.center.word, accent)}
                        >
                          <rect
                            width={cw}
                            height={ch}
                            rx={centerRx}
                            fill={isEndfield ? 'var(--ef-monolith)' : 'var(--surface-card)'}
                            stroke={isEndfield ? 'var(--ef-yellow)' : 'var(--brand)'}
                            strokeWidth={2.4}
                          />
                          <circle
                            cx={cw - 14}
                            cy={14}
                            r={4.5}
                            fill={getStatusColor(graph.center.progress.status, graph.center.progress.in_wrongbook)}
                          />
                          <text
                            x={cw / 2}
                            y={33}
                            textAnchor="middle"
                            fontSize="20"
                            fontWeight="900"
                            fill={isEndfield ? 'var(--ef-monolith-fg)' : 'var(--text-primary)'}
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {graph.center.word}
                          </text>
                          <text
                            x={cw / 2}
                            y={53}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="600"
                            fill={isEndfield ? 'var(--ef-yellow)' : 'var(--text-secondary)'}
                          >
                            {centerSummary}
                          </text>
                          <text
                            x={cw / 2}
                            y={69}
                            textAnchor="middle"
                            fontSize="9"
                            fontWeight="700"
                            fill={isEndfield ? 'rgba(255,255,255,0.65)' : 'var(--text-muted)'}
                          >
                            点击中心朗读 · 点击周边节点跃迁
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                )}

                {/* Bottom Live Hover Readout Strip */}
                <div
                  className="px-3.5 py-2 border-t flex items-center justify-between gap-3 text-[11px] min-h-[34px]"
                  style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-card)' }}
                >
                  {hoveredNode ? (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 ${pillRadius} font-bold text-[10px] shrink-0`}
                          style={{ background: REL_META[hoveredNode.rel_type].softBg, color: REL_META[hoveredNode.rel_type].color }}
                        >
                          {hoveredNode.rel_label}
                        </span>
                        <strong className="font-display shrink-0">{hoveredNode.word}</strong>
                        <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                          {hoveredNode.summary || '点击切换为中心节点查看完整释义'}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {hoveredNode.progress.stage_label}
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 flex-wrap text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: 'var(--success)' }} /> 已掌握</span>
                        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: 'var(--brand)' }} /> 学习/复习中</span>
                        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: 'var(--danger)' }} /> 错词本</span>
                        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: 'var(--text-muted)' }} /> 未学习</span>
                      </div>
                      <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        共 {visibleListNodes.length} 个关联节点
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right Inspector Column (Explorer mode) */}
            {mode === 'explorer' && (
              <div className="lg:col-span-4 space-y-3">
                <AstraSurface themeStyle={themeStyle} variant="card" className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-2xl font-black tracking-tight" style={{ color: 'var(--brand)' }}>
                        {graph.center.syllables}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-[11px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                        <button
                          type="button"
                          onClick={() => void playEnglishAudio(graph.center.word, 'us')}
                          className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                        >
                          <Volume2 className="w-3 h-3" style={{ color: 'var(--brand)' }} />
                          US {graph.center.phonetic_us || ''}
                        </button>
                        <button
                          type="button"
                          onClick={() => void playEnglishAudio(graph.center.word, 'uk')}
                          className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                        >
                          <Volume2 className="w-3 h-3" style={{ color: 'var(--coral)' }} />
                          UK {graph.center.phonetic_uk || ''}
                        </button>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 ${pillRadius}`}
                      style={{
                        background: graph.center.progress.in_wrongbook ? 'var(--danger-soft)' : 'var(--brand-soft)',
                        color: graph.center.progress.in_wrongbook ? 'var(--danger)' : 'var(--brand)',
                      }}
                    >
                      {graph.center.progress.stage_label}
                    </span>
                  </div>

                  {/* Meanings */}
                  <div className="space-y-1 text-xs">
                    {graph.center.meanings.length > 0 ? (
                      graph.center.meanings.map((m, idx) => (
                        <div key={idx} className="flex items-start gap-1.5">
                          <span className="font-mono font-bold shrink-0" style={{ color: 'var(--brand)' }}>
                            {m.pos}
                          </span>
                          <span style={{ color: 'var(--text-primary)' }}>{m.def}</span>
                        </div>
                      ))
                    ) : (
                      <div style={{ color: 'var(--text-secondary)' }}>{graph.center.summary}</div>
                    )}
                  </div>

                  {/* Cross-Book Exam Syllabus Coverage */}
                  {graph.center.books.length > 0 && (
                    <div className="pt-2.5 border-t space-y-1.5" style={{ borderColor: 'var(--surface-border)' }}>
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                        <Layers className="w-3 h-3" />
                        收录考纲词书 ({graph.center.books.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {graph.center.books.slice(0, 8).map((b) => (
                          <span
                            key={`${b.book_id}-${b.word_id}`}
                            className={`text-[10px] px-2 py-0.5 ${pillRadius} astra-inset`}
                            style={{ color: 'var(--text-secondary)' }}
                            title={`${b.book_name} · ${b.unit_name}`}
                          >
                            {b.book_name.replace(/核心词汇|核心词|常见核心|大纲核心/g, '').trim()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {onJumpToWordbook && graph.center.in_db && (
                    <button
                      type="button"
                      onClick={() => onJumpToWordbook(graph.center.word)}
                      className={`w-full astra-btn astra-btn-secondary py-2 text-xs ${pillRadius}`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      在词句本中定位此词
                    </button>
                  )}
                </AstraSurface>

                {/* Quick Confusable Warning Card if present */}
                {graph.counts.confusable > 0 && (
                  <AstraSurface themeStyle={themeStyle} variant="card" className="p-4 space-y-2">
                    <div className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--warning)' }}>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      高危形近词对比雷达
                    </div>
                    <div className="space-y-1.5">
                      {graph.nodes
                        .filter((n) => n.rel_type === 'confusable')
                        .slice(0, 4)
                        .map((n) => (
                          <div
                            key={n.word_lower}
                            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 astra-inset ${cardRadius} text-xs`}
                          >
                            <button
                              type="button"
                              onClick={() => pivotTo(n.word_lower)}
                              className="text-left min-w-0 flex-1 cursor-pointer hover:underline"
                            >
                              <span className="font-bold mr-1.5">{n.word}</span>
                              <span className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                                {n.summary}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void playEnglishAudio(n.word, accent)}
                              className="p-1 cursor-pointer shrink-0"
                              title={`对比读音：${n.word}`}
                            >
                              <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--warning)' }} />
                            </button>
                          </div>
                        ))}
                    </div>
                  </AstraSurface>
                )}
              </div>
            )}
          </div>
        ) : null}

        {/* Complete Interactive Node Matrix (ensures all 20+ edges remain clickable even beyond orbital cap) */}
        {graph && visibleListNodes.length > 0 && (
          <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--surface-border)' }}>
            <div className="text-[10px] font-mono uppercase tracking-wider font-bold flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Link2 className="w-3 h-3" />
              全量关联词条速览（点击词条跃迁图谱，点击喇叭即刻对比发音）
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {visibleListNodes.map((n) => {
                const rm = REL_META[n.rel_type];
                return (
                  <div
                    key={`list-${n.rel_type}-${n.word_lower}`}
                    className={`px-3 py-2 border flex items-center justify-between gap-2 transition-colors ${cardRadius}`}
                    style={{
                      background: 'var(--surface-card)',
                      borderColor: hoveredKey === `${n.rel_type}:${n.word_lower}` ? rm.color : 'var(--surface-border)',
                    }}
                    onMouseEnter={() => setHoveredKey(`${n.rel_type}:${n.word_lower}`)}
                    onMouseLeave={() => setHoveredKey(null)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (n.can_pivot) pivotTo(n.word_lower);
                        else void playEnglishAudio(n.word, accent);
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ background: getStatusColor(n.progress.status, n.progress.in_wrongbook) }}
                        />
                        <span className="font-bold text-xs truncate">{n.word}</span>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 ${pillRadius} font-bold shrink-0`}
                          style={{ background: rm.softBg, color: rm.color }}
                        >
                          {rm.short}
                        </span>
                      </div>
                      <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {n.summary || '点击切换中心节点'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void playEnglishAudio(n.word, accent)}
                      className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
                      title={`朗读 ${n.word}`}
                    >
                      <Volume2 className="w-3.5 h-3.5" style={{ color: rm.color }} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </AstraSurface>
    </div>
  );
};
