/**
 * Astra Integrated Lexicon (v7.1) - Standalone Full-Screen Endfield Roguelike Page
 * Locked cleanly to Endfield Clean-Room Light aesthetic (#F1F2F4 x #141518 x #FFE600)
 * with optional Night-Ops Dark toggle and zero visual bleed into the main 12 paradigms.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Coins,
  Cpu,
  Flame,
  Heart,
  Moon,
  Play,
  Radio,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ScrambleText } from '../components/MotionPrimitives';
import { api } from '../lib/api';
import { playEnglishAudio, stopAudio } from '../lib/audio';
import { normalizeSpelling } from '../lib/spelling';
import type {
  GameArchetypeId,
  GameMapNode,
  GameRunStartResponse,
  GameStatsResponse,
  GameWordItem,
  GameZone,
  User,
} from '../types';
import { BattleStage, type BattleOutcomePayload } from './BattleStage';
import {
  GAME_ARCHETYPES,
  GAME_ZONES,
  PROTOCOL_RELICS,
  RELIC_BY_ID,
  SIGNAL_EVENTS,
  rollRelicDraft,
  type RelicDef,
  type SignalEventDef,
} from './protocols';
import { gameSfx, isGameSfxMuted, setGameSfxMuted } from './sfx';
import { TacticalMap } from './TacticalMap';

interface Props {
  user: User;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  onCoinsUpdate: (coins: number) => void;
  onExit: () => void;
}

type GameScreen = 'hangar' | 'map' | 'battle' | 'draft' | 'event' | 'supply' | 'summary';

export const EndfieldGameView: React.FC<Props> = ({
  user,
  darkMode: externalDarkMode,
  onToggleDarkMode,
  onCoinsUpdate,
  onExit,
}) => {
  // Default: Endfield Clean-Room Light (#F1F2F4), optional Night-Ops Dark toggle
  const [internalDarkMode, setInternalDarkMode] = useState(false);
  const darkMode = externalDarkMode ?? internalDarkMode;
  const toggleDarkMode = onToggleDarkMode ?? (() => setInternalDarkMode((d) => !d));
  const [muted, setMuted] = useState(isGameSfxMuted());
  const [syncSrs, setSyncSrs] = useState(true);

  // Hangar config & historical dossier
  const [zone, setZone] = useState<GameZone>('active_book');
  const [archetype, setArchetype] = useState<GameArchetypeId>('decoder');
  const [stats, setStats] = useState<GameStatsResponse | null>(null);
  const [showCodex, setShowCodex] = useState(false);
  const [starting, setStarting] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  // Live run state
  const [screen, setScreen] = useState<GameScreen>('hangar');
  const [runData, setRunData] = useState<GameRunStartResponse | null>(null);
  const [sectorIdx, setSectorIdx] = useState(0); // 0, 1, 2
  const [completedNodes, setCompletedNodes] = useState<string[]>([]);
  const [availableNodes, setAvailableNodes] = useState<string[]>([]);
  const [currentNode, setCurrentNode] = useState<GameMapNode | null>(null);

  const [hp, setHp] = useState(5);
  const [maxHp, setMaxHp] = useState(5);
  const [shield, setShield] = useState(1);
  const [maxShield, setMaxShield] = useState(4);
  const [secondWindUsed, setSecondWindUsed] = useState(false);
  const [credits, setCredits] = useState(25);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [relics, setRelics] = useState<string[]>([]);
  const [defeatedWords, setDefeatedWords] = useState<GameWordItem[]>([]);
  const [missedWords, setMissedWords] = useState<GameWordItem[]>([]);
  const [victory, setVictory] = useState(false);
  const [coinsEarned, setCoinsEarned] = useState(0);

  // Sub-screens: Relic Draft / Signal Event / Supply Depot
  const [draftChoices, setDraftChoices] = useState<RelicDef[]>([]);
  const [activeEvent, setActiveEvent] = useState<SignalEventDef | null>(null);
  const [eventGambleMode, setEventGambleMode] = useState(false);
  const [eventInput, setEventInput] = useState('');
  const [eventResult, setEventResult] = useState<string | null>(null);
  const [shopRelics, setShopRelics] = useState<RelicDef[]>([]);
  const [boughtIds, setBoughtIds] = useState<string[]>([]);
  const [pendingNextSector, setPendingNextSector] = useState(false);

  const runStartAtRef = useRef<number>(Date.now());

  const loadStats = () => {
    api.getGameStats()
      .then((res) => setStats(res))
      .catch(() => {});
  };

  useEffect(() => {
    loadStats();
    return () => stopAudio();
  }, []);

  const activeArchetype = GAME_ARCHETYPES.find((a) => a.id === archetype) || GAME_ARCHETYPES[0];
  const activeZone = GAME_ZONES.find((z) => z.id === zone) || GAME_ZONES[0];
  const effMaxShield = relics.includes('desperation_core') ? 0 : maxShield;

  const applyRelicAcquire = (relic: RelicDef) => {
    setRelics((prev) => (prev.includes(relic.id) ? prev : [...prev, relic.id]));
    if (relic.id === 'shield_battery') {
      setMaxShield((m) => m + 2);
      setShield((s) => s + 2);
    }
    if (relic.id === 'desperation_core') {
      setShield(0);
    }
  };

  const handleStartRun = async () => {
    setStarting(true);
    setErrMsg('');
    gameSfx.click();
    try {
      const res = await api.startGameRun({
        zone,
        archetype,
        book_id: user.active_book_id,
      });
      const arch = GAME_ARCHETYPES.find((a) => a.id === archetype) || GAME_ARCHETYPES[0];
      setRunData(res);
      setSectorIdx(0);
      setCompletedNodes([]);
      const col0 = res.sectors[0].nodes.filter((n) => n.col === 0).map((n) => n.id);
      setAvailableNodes(col0);
      setCurrentNode(null);
      setHp(arch.maxHp);
      setMaxHp(arch.maxHp);
      setShield(arch.startShield);
      setMaxShield(arch.maxShield);
      setSecondWindUsed(false);
      setCredits(arch.startCredits);
      setScore(0);
      setCombo(0);
      setMaxCombo(0);
      setRelics([...arch.startRelics]);
      setDefeatedWords([]);
      setMissedWords([]);
      setVictory(false);
      setCoinsEarned(0);
      setPendingNextSector(false);
      runStartAtRef.current = Date.now();
      gameSfx.nodeJump();
      setScreen('map');
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : '启动集成词战略失败');
    } finally {
      setStarting(false);
    }
  };

  const finalizeRun = async (
    isWin: boolean,
    clearedSectors: number,
    finalScore: number,
    finalMaxCombo: number,
    finalDefeated: GameWordItem[],
    finalMissed: GameWordItem[],
    finalRelics: string[]
  ) => {
    setVictory(isWin);
    setScreen('summary');
    const durSec = Math.max(5, Math.round((Date.now() - runStartAtRef.current) / 1000));
    try {
      const res = await api.finishGameRun({
        zone,
        archetype,
        victory: isWin,
        sectors_cleared: clearedSectors,
        score: finalScore,
        max_combo: finalMaxCombo,
        words_defeated: finalDefeated.length,
        words_missed: finalMissed.length,
        relics: finalRelics,
        duration_seconds: durSec,
      });
      setCoinsEarned(res.coins_earned);
      onCoinsUpdate(res.coins);
      loadStats();
    } catch {
      // ignore
    }
  };

  const advanceAfterNode = (node: GameMapNode) => {
    if (!runData) return;
    setCompletedNodes((prev) => (prev.includes(node.id) ? prev : [...prev, node.id]));
    if (node.type === 'boss') {
      if (sectorIdx + 1 < runData.sectors.length) {
        const nextSecIdx = sectorIdx + 1;
        setSectorIdx(nextSecIdx);
        const col0 = runData.sectors[nextSecIdx].nodes.filter((n) => n.col === 0).map((n) => n.id);
        setAvailableNodes(col0);
        setCurrentNode(null);
        setPendingNextSector(false);
        setScreen('map');
        return;
      }
    } else {
      setAvailableNodes(node.next_ids);
      setScreen('map');
    }
  };

  const handleSelectMapNode = (node: GameMapNode) => {
    gameSfx.nodeJump();
    setCurrentNode(node);
    if (node.type === 'supply') {
      setShopRelics(rollRelicDraft(relics, 3, sectorIdx >= 1));
      setBoughtIds([]);
      setScreen('supply');
    } else if (node.type === 'event') {
      const ev = SIGNAL_EVENTS[(sectorIdx + completedNodes.length) % SIGNAL_EVENTS.length];
      setActiveEvent(ev);
      setEventGambleMode(false);
      setEventInput('');
      setEventResult(null);
      setScreen('event');
    } else {
      setScreen('battle');
    }
  };

  const handleBattleComplete = (res: BattleOutcomePayload) => {
    if (!currentNode || !runData) return;
    const nextScore = score + res.scoreDelta;
    const nextMaxCombo = Math.max(maxCombo, res.maxComboInBattle);
    const mergedDef = [...defeatedWords];
    res.defeatedWords.forEach((w) => {
      if (!mergedDef.some((x) => x.id === w.id)) mergedDef.push(w);
    });
    const mergedMiss = [...missedWords];
    res.missedWords.forEach((w) => {
      if (!mergedMiss.some((x) => x.id === w.id)) mergedMiss.push(w);
    });

    setHp(res.hpLeft);
    setShield(res.shieldLeft);
    setSecondWindUsed(res.secondWindUsed);
    setCombo(res.comboEnd);
    setMaxCombo(nextMaxCombo);
    setScore(nextScore);
    setCredits((c) => c + res.creditsDelta);
    setDefeatedWords(mergedDef);
    setMissedWords(mergedMiss);

    if (!res.won) {
      void finalizeRun(false, sectorIdx, nextScore, nextMaxCombo, mergedDef, mergedMiss, relics);
      return;
    }

    // Final Sector 3 Boss defeated -> VICTORY!
    if (currentNode.type === 'boss' && sectorIdx + 1 >= runData.sectors.length) {
      void finalizeRun(true, 3, nextScore + 450, nextMaxCombo, mergedDef, mergedMiss, relics);
      return;
    }

    // Otherwise offer 3-choice Tactical Protocol Draft!
    const choices = rollRelicDraft(relics, 3, currentNode.type === 'elite' || currentNode.type === 'boss');
    setCompletedNodes((prev) => (prev.includes(currentNode.id) ? prev : [...prev, currentNode.id]));
    if (choices.length > 0) {
      setDraftChoices(choices);
      setPendingNextSector(currentNode.type === 'boss');
      setScreen('draft');
    } else {
      advanceAfterNode(currentNode);
    }
  };

  const handlePickDraftRelic = (relic: RelicDef | null) => {
    if (relic) {
      applyRelicAcquire(relic);
      gameSfx.relicDraft();
    } else {
      setCredits((c) => c + 25);
      gameSfx.click();
    }
    if (!currentNode || !runData) return;
    if (pendingNextSector) {
      const nextSecIdx = sectorIdx + 1;
      setSectorIdx(nextSecIdx);
      const col0 = runData.sectors[nextSecIdx].nodes.filter((n) => n.col === 0).map((n) => n.id);
      setAvailableNodes(col0);
      setCurrentNode(null);
      setPendingNextSector(false);
      setScreen('map');
    } else {
      setAvailableNodes(currentNode.next_ids);
      setScreen('map');
    }
  };

  const pageFg = darkMode ? '#f1f3f6' : '#141518';
  const cardBg = darkMode ? '#151820' : '#ffffff';
  const borderCol = darkMode ? 'rgba(255,255,255,0.16)' : '#141518';
  const subtleBg = darkMode ? '#1c202a' : '#e7e9ed';

  const currentSector = runData?.sectors[sectorIdx] || null;

  return (
    <div
      data-style="endfield-protocol"
      data-mode={darkMode ? 'dark' : 'light'}
      className="relative z-20 min-h-screen flex flex-col"
      style={{
        background: darkMode
          ? 'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px), #0d0f14'
          : 'linear-gradient(to right, rgba(20,21,24,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,21,24,0.045) 1px, transparent 1px), #f1f2f4',
        backgroundSize: '48px 48px',
        color: pageFg,
        fontFamily: '"DIN Next LT Pro", "Bahnschrift", "PingFang SC", "Microsoft YaHei UI", sans-serif',
      }}
    >
      {/* Unified Endfield Standalone Command Header */}
      <header
        className="sticky top-[var(--desktop-bar-h,0px)] z-30 border-b px-4 sm:px-8 h-14 flex items-center justify-between gap-3"
        style={{
          background: darkMode ? '#111319' : '#ffffff',
          borderColor: borderCol,
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopAudio();
              onExit();
            }}
            className="border px-3 py-1.5 font-mono text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-80"
            style={{ borderColor: borderCol }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回主站
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span
              className="px-2 py-0.5 font-mono text-[11px] font-black shrink-0"
              style={{ background: '#141518', color: '#ffe600' }}
            >
              ENDFIELD // IS
            </span>
            <span className="font-display font-extrabold text-sm sm:text-base truncate">
              集成词战略 · INTEGRATED LEXICON
            </span>
          </div>
        </div>

        {/* Live Run HUD when inside a run */}
        {screen !== 'hangar' && screen !== 'summary' && (
          <div className="hidden md:flex items-center gap-3 font-mono text-xs font-bold">
            <span className="inline-flex items-center gap-1" style={{ color: '#e03c28' }}>
              <Heart className="w-3.5 h-3.5 fill-current" /> {hp}/{maxHp}
            </span>
            <span className="inline-flex items-center gap-1" style={{ color: '#0082d6' }}>
              <Shield className="w-3.5 h-3.5" /> {shield}/{effMaxShield}
            </span>
            <span className="inline-flex items-center gap-1" style={{ color: darkMode ? '#ffe600' : '#8a7400' }}>
              <Coins className="w-3.5 h-3.5" /> {credits} 锭
            </span>
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" style={{ color: '#e03c28' }} /> {score} PT
            </span>
          </div>
        )}

        {/* Right Controls: SFX Mute + Clean-Room Light / Night-Ops Dark */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              setGameSfxMuted(next);
            }}
            className="border px-2.5 py-1.5 font-mono text-xs inline-flex items-center gap-1 cursor-pointer"
            style={{ borderColor: borderCol }}
            title={muted ? '开启战术微音效' : '静音战术微音效'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{muted ? '静音' : '音效'}</span>
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="border px-2.5 py-1.5 font-mono text-xs inline-flex items-center gap-1 cursor-pointer"
            style={{ borderColor: borderCol }}
            title="切换洁净室白底 / 夜战暗色舱"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" style={{ color: '#ffe600' }} /> : <Moon className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{darkMode ? '洁净白' : '夜战黑'}</span>
          </button>
        </div>
      </header>

      {/* Main Centered Tactical Viewport */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {/* ==================== SCREEN 1: DEPLOYMENT HANGAR ==================== */}
        {screen === 'hangar' && (
          <div className="space-y-6">
            {/* Hero Banner */}
            <section
              className="border p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 ef-cut"
              style={{ background: cardBg, borderColor: borderCol }}
            >
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: darkMode ? '#ffe600' : '#857000' }}>
                  <span>// TALOS-II LEXICAL ROGUELIKE PROTOCOL</span>
                  <span className="px-1.5 py-0.5" style={{ background: '#ffe600', color: '#141518' }}>V7.1</span>
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight">
                  <ScrambleText text="集成词战略 // PROTOCOL RUN" triggerKey="hangar" />
                </h1>
                <p className="text-xs sm:text-sm leading-relaxed opacity-80">
                  单局 5–8 分钟穿越 3 大扇区：在分叉蓝图上规划路线，迎战调用 <strong>23.8 万边知识图谱</strong> 生成的形近词精英与多阶段 Boss，构筑 <strong>24 张战术协议藏品</strong>，同步回写你的真实艾宾浩斯进度。
                </p>
              </div>

              {/* Personal Record Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 shrink-0 min-w-[260px]">
                {[
                  { label: '最高战绩分', val: stats?.best_score ?? 0 },
                  { label: '最高连击', val: `${stats?.best_combo ?? 0}×` },
                  { label: '通关 / 总出击', val: `${stats?.victories ?? 0} / ${stats?.total_runs ?? 0}` },
                  { label: '协议图鉴', val: `${stats?.unlocked_relics?.length ?? 0} / ${PROTOCOL_RELICS.length}` },
                ].map((m) => (
                  <div key={m.label} className="border p-3" style={{ background: subtleBg, borderColor: darkMode ? 'rgba(255,255,255,0.12)' : 'rgba(20,21,24,0.18)' }}>
                    <div className="font-mono text-[10px] opacity-65">{m.label}</div>
                    <div className="font-display text-lg font-black tabular-nums mt-0.5">{m.val}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* Step 1: Select Deployment Zone */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-xs font-bold tracking-[0.2em] uppercase">
                  01 // SELECT DEPLOYMENT ZONE · 选择出击词域
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCodex((v) => !v)}
                  className="font-mono text-xs font-bold underline cursor-pointer"
                  style={{ color: '#0082d6' }}
                >
                  {showCodex ? '收起 24 张协议图鉴' : '查看 24 张协议藏品图鉴 →'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {GAME_ZONES.map((z) => {
                  const active = zone === z.id;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => {
                        gameSfx.click();
                        setZone(z.id);
                      }}
                      className="border p-4 text-left cursor-pointer transition-all ef-cut ef-target-lock space-y-2"
                      style={{
                        background: active ? '#141518' : cardBg,
                        color: active ? '#f4f5f7' : pageFg,
                        borderColor: active ? '#ffe600' : borderCol,
                      }}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span style={{ color: active ? '#ffe600' : '#0082d6' }} className="font-bold">
                          {z.code} · {z.threat}
                        </span>
                        <span className="font-bold">×{z.scoreMult.toFixed(2)}</span>
                      </div>
                      <div className="font-display text-base font-extrabold">{z.name}</div>
                      <div className="text-xs leading-relaxed opacity-75">{z.desc}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Select Starting Archetype */}
            <section className="space-y-3">
              <h2 className="font-mono text-xs font-bold tracking-[0.2em] uppercase">
                02 // SELECT TACTICAL ARCHETYPE · 选择初始干员流派
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {GAME_ARCHETYPES.map((a) => {
                  const active = archetype === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        gameSfx.click();
                        setArchetype(a.id);
                      }}
                      className="border p-5 text-left cursor-pointer transition-all ef-cut ef-target-lock space-y-2.5"
                      style={{
                        background: active ? '#141518' : cardBg,
                        color: active ? '#f4f5f7' : pageFg,
                        borderColor: active ? '#ffe600' : borderCol,
                      }}
                    >
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="font-bold" style={{ color: active ? '#ffe600' : a.accent }}>
                          {a.code} // {a.en}
                        </span>
                        <span className="opacity-80">HP {a.maxHp} · 盾 {a.startShield}</span>
                      </div>
                      <div className="font-display text-lg font-extrabold">{a.name}</div>
                      <p className="text-xs leading-relaxed opacity-80">{a.tagline}</p>
                      <div className="pt-1 font-mono text-[10px] opacity-75">
                        起始连击 ×{a.baseCombo.toFixed(1)} · 初始源石锭 {a.startCredits}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Optional 24-Relic Codex Drawer */}
            {showCodex && (
              <section className="border p-5 space-y-3" style={{ background: cardBg, borderColor: borderCol }}>
                <div className="font-mono text-xs font-bold tracking-wider uppercase">
                  PROTOCOL CODEX // 24 张可构筑战术协议一览
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {PROTOCOL_RELICS.map((r) => {
                    const seen = stats?.unlocked_relics?.includes(r.id);
                    return (
                      <div
                        key={r.id}
                        className="border p-3 space-y-1"
                        style={{
                          background: subtleBg,
                          borderColor: r.rarity === 'core' ? '#e0c900' : r.rarity === 'rare' ? '#0082d6' : 'rgba(20,21,24,0.16)',
                        }}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="font-bold">
                            {r.code} · {r.name}
                          </span>
                          <span style={{ color: r.rarity === 'core' ? '#8a7400' : r.rarity === 'rare' ? '#0082d6' : '#656c78' }}>
                            {r.rarity.toUpperCase()} {seen ? '✓' : ''}
                          </span>
                        </div>
                        <div className="text-[11px] opacity-80 leading-snug">{r.desc}</div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Launch Bar */}
            <section
              className="border p-5 flex flex-wrap items-center justify-between gap-4"
              style={{ background: '#141518', color: '#f4f5f7', borderColor: '#141518' }}
            >
              <label className="inline-flex items-center gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncSrs}
                  onChange={(e) => setSyncSrs(e.target.checked)}
                  className="w-4 h-4 accent-[#ffe600]"
                />
                <span>
                  <strong style={{ color: '#ffe600' }}>实战模式（推荐）</strong>：战斗中答对/拼错实时回写你的艾宾浩斯 SRS 进度、错词本与学情诊断
                </span>
              </label>

              <div className="flex items-center gap-3">
                {errMsg && <span className="text-xs text-red-400">{errMsg}</span>}
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => void handleStartRun()}
                  className="px-8 py-3.5 font-mono text-sm font-black uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer ef-cut transition-transform active:scale-95"
                  style={{ background: '#ffe600', color: '#141518' }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  {starting ? '正在生成塔卫二词域...' : 'DEPLOY PROTOCOL RUN · 开始出击'}
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ==================== SCREEN 2: TACTICAL ROUTE MAP ==================== */}
        {screen === 'map' && currentSector && runData && (
          <div className="space-y-5">
            <TacticalMap
              sector={currentSector}
              totalSectors={runData.sectors.length}
              completedIds={completedNodes}
              availableIds={availableNodes}
              currentNodeId={currentNode?.id || null}
              darkMode={darkMode}
              onSelectNode={handleSelectMapNode}
            />

            {/* Bottom Equipped Build Tray */}
            <div className="border p-4 space-y-2" style={{ background: cardBg, borderColor: borderCol }}>
              <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                <span>
                  BUILD LOADOUT // {activeArchetype.name} · {activeZone.name}（{runData.book_name}）
                </span>
                <span>已装配协议：{relics.length}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {relics.map((id) => {
                  const r = RELIC_BY_ID[id];
                  if (!r) return null;
                  return (
                    <div
                      key={id}
                      className="border px-2.5 py-1.5 text-xs space-y-0.5 max-w-xs"
                      style={{
                        background: r.rarity === 'core' ? '#141518' : subtleBg,
                        color: r.rarity === 'core' ? '#ffe600' : pageFg,
                        borderColor: r.rarity === 'core' ? '#ffe600' : borderCol,
                      }}
                    >
                      <div className="font-mono text-[10px] font-bold">{r.code} · {r.name}</div>
                      <div className="text-[10.5px] opacity-80">{r.desc}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== SCREEN 3: BATTLE STAGE ==================== */}
        {screen === 'battle' && currentNode && (
          <BattleStage
            key={currentNode.id}
            node={currentNode}
            archetype={archetype}
            relics={relics}
            hp={hp}
            maxHp={maxHp}
            shield={shield}
            maxShield={maxShield}
            secondWindUsed={secondWindUsed}
            combo={combo}
            baseCombo={activeArchetype.baseCombo}
            zoneScoreMult={activeZone.scoreMult}
            accent={user.accent}
            syncSrs={syncSrs}
            darkMode={darkMode}
            onComplete={handleBattleComplete}
          />
        )}

        {/* ==================== SCREEN 4: 3-CHOICE RELIC DRAFT ==================== */}
        {screen === 'draft' && (
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="border p-5 flex items-center justify-between" style={{ background: '#141518', color: '#f4f5f7', borderColor: '#ffe600' }}>
              <div>
                <div className="font-mono text-[11px] font-bold tracking-[0.2em]" style={{ color: '#ffe600' }}>
                  // NODE CLEARED · PROTOCOL REQUISITION
                </div>
                <h2 className="font-display text-2xl font-black mt-0.5">作战校准完成 · 请 3 选 1 装配战术协议</h2>
              </div>
              <Sparkles className="w-7 h-7" style={{ color: '#ffe600' }} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {draftChoices.map((rel) => {
                const isCore = rel.rarity === 'core';
                const isRare = rel.rarity === 'rare';
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => handlePickDraftRelic(rel)}
                    className="border p-5 text-left cursor-pointer transition-all ef-cut ef-target-lock flex flex-col justify-between gap-4 hover:-translate-y-1"
                    style={{
                      background: isCore ? '#141518' : cardBg,
                      color: isCore ? '#f4f5f7' : pageFg,
                      borderColor: isCore ? '#ffe600' : isRare ? '#0082d6' : borderCol,
                    }}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                        <span
                          className="px-2 py-0.5"
                          style={{
                            background: isCore ? '#ffe600' : isRare ? '#0082d6' : subtleBg,
                            color: isCore ? '#141518' : isRare ? '#ffffff' : pageFg,
                          }}
                        >
                          {isCore ? '核心 CORE' : isRare ? '精密 RARE' : '常规 STD'}
                        </span>
                        <span className="opacity-65">{rel.code}</span>
                      </div>
                      <div className="font-display text-lg font-extrabold">{rel.name}</div>
                      <p className="text-xs leading-relaxed opacity-85">{rel.desc}</p>
                    </div>

                    <div
                      className="font-mono text-xs font-black uppercase tracking-wider pt-3 border-t flex items-center justify-between"
                      style={{
                        borderColor: isCore ? 'rgba(255,255,255,0.14)' : 'rgba(20,21,24,0.14)',
                        color: isCore ? '#ffe600' : '#0082d6',
                      }}
                    >
                      <span>装配此协议</span>
                      <span>+ INSTALL →</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={() => handlePickDraftRelic(null)}
                className="border px-5 py-2 font-mono text-xs font-bold cursor-pointer"
                style={{ background: cardBg, borderColor: borderCol }}
              >
                跳过协议并改领 +25 源石锭 →
              </button>
            </div>
          </div>
        )}

        {/* ==================== SCREEN 5: SIGNAL ENCOUNTER EVENT ==================== */}
        {screen === 'event' && activeEvent && currentNode && (
          <div className="max-w-2xl mx-auto border p-6 sm:p-8 space-y-5 ef-cut" style={{ background: cardBg, borderColor: borderCol }}>
            <div className="space-y-1.5">
              <div className="font-mono text-[11px] font-bold tracking-[0.2em] flex items-center gap-1.5" style={{ color: '#0082d6' }}>
                <Radio className="w-4 h-4" />
                // {activeEvent.code}
              </div>
              <h2 className="font-display text-2xl font-black">{activeEvent.title}</h2>
              <p className="text-sm leading-relaxed opacity-80">{activeEvent.narrative}</p>
            </div>

            {eventResult ? (
              <div className="space-y-4">
                <div className="border p-4 font-mono text-sm font-bold" style={{ background: subtleBg, borderColor: borderCol }}>
                  {eventResult}
                </div>
                <button
                  type="button"
                  onClick={() => advanceAfterNode(currentNode)}
                  className="px-6 py-3 font-mono text-xs font-black uppercase cursor-pointer ef-cut"
                  style={{ background: '#ffe600', color: '#141518' }}
                >
                  继续推进路线 →
                </button>
              </div>
            ) : eventGambleMode && currentNode.words[0] ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const target = currentNode.words[0];
                  const ok = normalizeSpelling(eventInput) === normalizeSpelling(target.word);
                  if (ok) {
                    const reward = rollRelicDraft(relics, 1, true)[0];
                    if (reward) applyRelicAcquire(reward);
                    setCredits((c) => c + 45);
                    setScore((s) => s + 160);
                    gameSfx.relicDraft();
                    setEventResult(
                      `破译成功！「${target.word}」校验通过 → 获得 ${reward ? `协议「${reward.name}」` : '额外奖励'} 与 +45 源石锭！`
                    );
                  } else {
                    const nextHp = Math.max(1, hp - 1);
                    setHp(nextHp);
                    gameSfx.damage();
                    setEventResult(`破译反噬！正确拼写应为「${target.word}」（${target.summary}），生命值 -1。`);
                  }
                }}
                className="space-y-3"
              >
                <div className="border p-4 text-center space-y-1.5" style={{ background: subtleBg, borderColor: borderCol }}>
                  <div className="font-mono text-[10px] uppercase opacity-65">ENCRYPTED TARGET // 看中文盲拼</div>
                  <div className="font-display text-2xl font-black">{currentNode.words[0].summary}</div>
                  <div className="font-mono text-xs opacity-65">词长：{currentNode.words[0].word.length} 字符</div>
                </div>
                <input
                  type="text"
                  autoFocus
                  value={eventInput}
                  onChange={(e) => setEventInput(e.target.value)}
                  placeholder="输入完整英文拼写后按 Enter 破译..."
                  className="w-full border px-4 py-3 text-center font-mono text-xl font-bold outline-none"
                  style={{ background: subtleBg, borderColor: borderCol }}
                />
                <button
                  type="submit"
                  className="w-full py-3 font-mono text-xs font-black uppercase cursor-pointer ef-cut"
                  style={{ background: '#141518', color: '#ffe600' }}
                >
                  提交盲拼破译 (Enter)
                </button>
              </form>
            ) : (
              <div className="space-y-2.5">
                {activeEvent.options.map((opt) => {
                  const disabled = opt.kind === 'hp_for_relic' && hp <= 1;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        gameSfx.click();
                        if (opt.kind === 'spell_gamble') {
                          setEventGambleMode(true);
                        } else if (opt.kind === 'free_credits') {
                          setCredits((c) => c + 35);
                          setShield((s) => Math.min(effMaxShield, s + 1));
                          setEventResult('安全拆解完成：获得 +35 源石锭与 +1 层战术护盾。');
                        } else if (opt.kind === 'heal_for_credits') {
                          if (credits >= 25) {
                            setCredits((c) => c - 25);
                            setHp((h) => Math.min(maxHp, h + 2));
                            setShield((s) => Math.min(effMaxShield, s + 2));
                            setEventResult('维生舱修复完成：消耗 25 源石锭，回复 2 点 HP 与 2 层护盾！');
                          } else {
                            setHp((h) => Math.min(maxHp, h + 1));
                            setEventResult('源石锭不足，启动应急基础修复：免费回复 1 点 HP。');
                          }
                        } else if (opt.kind === 'hp_for_relic') {
                          setHp((h) => Math.max(1, h - 1));
                          const choices = rollRelicDraft(relics, 3, true);
                          setCompletedNodes((prev) => (prev.includes(currentNode.id) ? prev : [...prev, currentNode.id]));
                          setDraftChoices(choices);
                          setPendingNextSector(false);
                          setScreen('draft');
                        }
                      }}
                      className="w-full border p-4 text-left cursor-pointer ef-target-lock disabled:opacity-40 space-y-1"
                      style={{ background: subtleBg, borderColor: borderCol }}
                    >
                      <div className="font-display text-sm font-extrabold">{opt.label}</div>
                      <div className="text-xs opacity-75">{opt.detail}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== SCREEN 6: DIJIANG SUPPLY DEPOT ==================== */}
        {screen === 'supply' && currentNode && (
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="border p-5 flex flex-wrap items-center justify-between gap-3" style={{ background: '#141518', color: '#f4f5f7', borderColor: '#0d8a61' }}>
              <div>
                <div className="font-mono text-[11px] font-bold tracking-[0.2em]" style={{ color: '#4ade80' }}>
                  // DIJIANG TACTICAL SUPPLY DEPOT
                </div>
                <h2 className="font-display text-2xl font-black mt-0.5 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5" /> 帝江号战术补给站
                </h2>
              </div>
              <div className="font-mono text-lg font-black" style={{ color: '#ffe600' }}>
                可用源石锭：{credits}
              </div>
            </div>

            {/* Field Maintenance Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={credits < 22 || hp >= maxHp}
                onClick={() => {
                  setCredits((c) => c - 22);
                  setHp((h) => Math.min(maxHp, h + 2));
                  gameSfx.relicDraft();
                }}
                className="border p-4 text-left flex items-center justify-between cursor-pointer disabled:opacity-40"
                style={{ background: cardBg, borderColor: borderCol }}
              >
                <div>
                  <div className="font-display font-extrabold text-sm">纳米血包 · 回复 +2 HP</div>
                  <div className="text-xs opacity-70">当前 HP：{hp} / {maxHp}</div>
                </div>
                <span className="font-mono text-xs font-black px-2.5 py-1" style={{ background: '#ffe600', color: '#141518' }}>
                  22 锭
                </span>
              </button>

              <button
                type="button"
                disabled={credits < 18 || shield >= effMaxShield}
                onClick={() => {
                  setCredits((c) => c - 18);
                  setShield((s) => Math.min(effMaxShield, s + 2));
                  gameSfx.shieldBlock();
                }}
                className="border p-4 text-left flex items-center justify-between cursor-pointer disabled:opacity-40"
                style={{ background: cardBg, borderColor: borderCol }}
              >
                <div>
                  <div className="font-display font-extrabold text-sm">战术护盾充能 · +2 SHIELD</div>
                  <div className="text-xs opacity-70">当前护盾：{shield} / {effMaxShield}</div>
                </div>
                <span className="font-mono text-xs font-black px-2.5 py-1" style={{ background: '#ffe600', color: '#141518' }}>
                  18 锭
                </span>
              </button>
            </div>

            {/* Shop Relics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {shopRelics.map((rel) => {
                const bought = boughtIds.includes(rel.id);
                const canBuy = !bought && credits >= rel.price;
                return (
                  <div
                    key={rel.id}
                    className="border p-4 flex flex-col justify-between gap-4 ef-cut"
                    style={{ background: cardBg, borderColor: borderCol, opacity: bought ? 0.5 : 1 }}
                  >
                    <div className="space-y-1.5">
                      <div className="font-mono text-[10px] font-bold flex justify-between">
                        <span>{rel.code}</span>
                        <span style={{ color: rel.rarity === 'core' ? '#8a7400' : '#0082d6' }}>{rel.rarity.toUpperCase()}</span>
                      </div>
                      <div className="font-display text-base font-extrabold">{rel.name}</div>
                      <p className="text-xs opacity-75">{rel.desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => {
                        setCredits((c) => c - rel.price);
                        setBoughtIds((b) => [...b, rel.id]);
                        applyRelicAcquire(rel);
                        gameSfx.relicDraft();
                      }}
                      className="w-full py-2 font-mono text-xs font-black cursor-pointer disabled:opacity-40"
                      style={{ background: bought ? '#0d8a61' : '#141518', color: bought ? '#ffffff' : '#ffe600' }}
                    >
                      {bought ? '✓ 已采购装配' : `采购协议 · ${rel.price} 锭`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="text-right">
              <button
                type="button"
                onClick={() => advanceAfterNode(currentNode)}
                className="px-7 py-3 font-mono text-xs font-black uppercase cursor-pointer ef-cut"
                style={{ background: '#ffe600', color: '#141518' }}
              >
                结束补给 · 返回战术路线 →
              </button>
            </div>
          </div>
        )}

        {/* ==================== SCREEN 7: MISSION DEBRIEFING SUMMARY ==================== */}
        {screen === 'summary' && (
          <div className="max-w-4xl mx-auto space-y-5">
            <div
              className="border p-7 space-y-4 ef-cut"
              style={{
                background: '#141518',
                color: '#f4f5f7',
                borderColor: victory ? '#ffe600' : '#e03c28',
              }}
            >
              <div className={`h-1.5 w-full ${victory ? 'ef-hazard-stripe' : ''}`} style={!victory ? { background: '#e03c28' } : undefined} />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-mono text-xs font-bold tracking-[0.22em]" style={{ color: victory ? '#ffe600' : '#ff6b5b' }}>
                    {victory ? '// OPERATION COMPLETE · ALL 3 SECTORS CLEARED' : '// SIGNAL LOST · MISSION TERMINATED'}
                  </div>
                  <h2 className="font-display text-3xl font-black mt-1 flex items-center gap-2.5">
                    {victory ? <Trophy className="w-8 h-8" style={{ color: '#ffe600' }} /> : <Award className="w-8 h-8" style={{ color: '#ff6b5b' }} />}
                    {victory ? '集成词战略 · 全扇区制霸！' : `行动中止 · 止步于 SECTOR 0${sectorIdx + 1}`}
                  </h2>
                </div>

                <div className="text-right font-mono">
                  <div className="text-xs opacity-65">最终行动评分</div>
                  <div className="text-4xl font-black tabular-nums" style={{ color: '#ffe600' }}>
                    {score.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 font-mono text-xs">
                <div className="bg-white/5 p-3">
                  <div className="opacity-60 text-[10px]">最高连击</div>
                  <div className="text-lg font-black mt-0.5">{maxCombo}×</div>
                </div>
                <div className="bg-white/5 p-3">
                  <div className="opacity-60 text-[10px]">击破 / 失误词条</div>
                  <div className="text-lg font-black mt-0.5">{defeatedWords.length} / {missedWords.length}</div>
                </div>
                <div className="bg-white/5 p-3">
                  <div className="opacity-60 text-[10px]">装配协议数</div>
                  <div className="text-lg font-black mt-0.5">{relics.length} 张</div>
                </div>
                <div className="bg-white/5 p-3">
                  <div className="opacity-60 text-[10px]">折算账户金币</div>
                  <div className="text-lg font-black mt-0.5" style={{ color: '#ffe600' }}>+{coinsEarned}</div>
                </div>
              </div>
            </div>

            {/* Defeated & Missed Words Audio Review */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border p-4 space-y-2.5" style={{ background: cardBg, borderColor: borderCol }}>
                <div className="font-mono text-xs font-bold" style={{ color: '#0d8a61' }}>
                  ✓ 本局击破词汇（{defeatedWords.length} · 点击朗读）
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {defeatedWords.length === 0 ? (
                    <span className="text-xs opacity-60">暂无记录</span>
                  ) : (
                    defeatedWords.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => void playEnglishAudio(w.word, user.accent)}
                        className="border px-2.5 py-1 text-xs font-mono font-bold cursor-pointer hover:opacity-80"
                        style={{ background: subtleBg, borderColor: borderCol }}
                        title={w.summary}
                      >
                        {w.word}
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="border p-4 space-y-2.5" style={{ background: cardBg, borderColor: borderCol }}>
                <div className="font-mono text-xs font-bold" style={{ color: '#e03c28' }}>
                  ✕ 本局失误词（{missedWords.length} · {syncSrs ? '已同步入错词本' : '点击听音复盘'}）
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {missedWords.length === 0 ? (
                    <span className="text-xs opacity-60">全零失误，极致精准！</span>
                  ) : (
                    missedWords.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => void playEnglishAudio(w.word, user.accent)}
                        className="border px-2.5 py-1 text-xs font-mono font-bold cursor-pointer hover:opacity-80"
                        style={{ background: 'rgba(224,60,40,0.10)', borderColor: '#e03c28', color: '#e03c28' }}
                        title={w.summary}
                      >
                        {w.word} · {w.summary.slice(0, 10)}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setScreen('hangar')}
                className="px-7 py-3 font-mono text-xs font-black uppercase inline-flex items-center gap-2 cursor-pointer ef-cut"
                style={{ background: '#ffe600', color: '#141518' }}
              >
                <RotateCcw className="w-4 h-4" />
                再来一局 · RETURN TO HANGAR
              </button>
              <button
                type="button"
                onClick={onExit}
                className="border px-6 py-3 font-mono text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                style={{ background: cardBg, borderColor: borderCol }}
              >
                <Cpu className="w-4 h-4" />
                返回 Astra 主工作台
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
