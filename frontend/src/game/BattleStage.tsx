/**
 * Endfield Clean-Room Tactical Battle Calibration Stage (BattleStage.tsx)
 * Handles Recognize / Dictation / Spelling / Multi-Phase Boss Encounters,
 * Relic synergies, LCS 1-char Deflector Shield, live audio & optional SRS sync.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  Eye,
  Heart,
  Shield,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { ScrambleText } from '../components/MotionPrimitives';
import { api } from '../lib/api';
import { playEnglishAudio, prefetchUnitAudio, stopAudio } from '../lib/audio';
import {
  buildMaskedWordHint,
  classifySpellingErrors,
  computeSpellingDiff,
  formatLengthHint,
  normalizeSpelling,
} from '../lib/spelling';
import type { AccentType, GameArchetypeId, GameMapNode, GameWordItem } from '../types';
import { RELIC_BY_ID } from './protocols';
import { gameSfx } from './sfx';

export interface BattleOutcomePayload {
  won: boolean;
  hpLeft: number;
  shieldLeft: number;
  secondWindUsed: boolean;
  damageTaken: number;
  comboEnd: number;
  maxComboInBattle: number;
  scoreDelta: number;
  creditsDelta: number;
  defeatedWords: GameWordItem[];
  missedWords: GameWordItem[];
}

interface Props {
  node: GameMapNode;
  archetype: GameArchetypeId;
  relics: string[];
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  secondWindUsed: boolean;
  combo: number;
  baseCombo: number;
  zoneScoreMult: number;
  accent: AccentType;
  syncSrs: boolean;
  darkMode: boolean;
  onComplete: (outcome: BattleOutcomePayload) => void;
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = v;
    }
  }
  return dp[m][n];
}

export const BattleStage: React.FC<Props> = ({
  node,
  archetype,
  relics,
  hp: initHp,
  maxHp,
  shield: initShield,
  maxShield,
  secondWindUsed: initSecondWind,
  combo: initCombo,
  baseCombo,
  zoneScoreMult,
  accent,
  syncSrs,
  darkMode,
  onComplete,
}) => {
  const hasRelic = (id: string) => relics.includes(id);
  const effMaxShield = hasRelic('desperation_core') ? 0 : maxShield;

  // Player live battle state
  const [hp, setHp] = useState(initHp);
  const [shield, setShield] = useState(
    Math.min(effMaxShield, initShield + (hasRelic('aegis_capacitor') ? 1 : 0))
  );
  const [secondWindUsed, setSecondWindUsed] = useState(initSecondWind);
  const [damageTaken, setDamageTaken] = useState(0);
  const [combo, setCombo] = useState(initCombo);
  const [maxComboSeen, setMaxComboSeen] = useState(initCombo);
  const [scoreDelta, setScoreDelta] = useState(0);
  const [creditsDelta, setCreditsDelta] = useState(0);

  // Enemy live battle state
  const [enemyHp, setEnemyHp] = useState(node.enemy_hp);
  const [enemyShield, setEnemyShield] = useState(node.enemy_shield);
  const [enemyShake, setEnemyShake] = useState(false);

  // Word queue & question state
  const [wordIdx, setWordIdx] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [lastHitOk, setLastHitOk] = useState<boolean | null>(null);
  const [selectedOptIdx, setSelectedOptIdx] = useState<number | null>(null);
  const [typedInput, setTypedInput] = useState('');
  const [lcsDeflectUsed, setLcsDeflectUsed] = useState(false);
  const [lcsDeflectNotice, setLcsDeflectNotice] = useState<string | null>(null);
  const [callout, setCallout] = useState<{ text: string; kind: 'hit' | 'crit' | 'shield' | 'hurt' } | null>(null);
  const [defeatedWords, setDefeatedWords] = useState<GameWordItem[]>([]);
  const [missedWords, setMissedWords] = useState<GameWordItem[]>([]);

  const questionStartRef = useRef<number>(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const wordsList = node.words;
  const currentWord = wordsList.length > 0 ? wordsList[wordIdx % wordsList.length] : null;
  const isBoss = node.type === 'boss';
  const isElite = node.type === 'elite';

  // Determine Boss active phase & question sub-mode dynamically
  const bossPhase = useMemo(() => {
    if (!isBoss || !node.boss?.phases?.length) return null;
    const ratio = enemyHp / Math.max(1, node.enemy_hp);
    let chosen = node.boss.phases[0];
    for (const ph of node.boss.phases) {
      if (ratio <= ph.hp_ratio) chosen = ph;
    }
    return chosen;
  }, [isBoss, node.boss, enemyHp, node.enemy_hp]);

  const activeSubMode: 'recognize' | 'dictation' | 'spelling' = useMemo(() => {
    if (bossPhase) return bossPhase.mode;
    if (node.battle_mode === 'dictation') return 'dictation';
    if (node.battle_mode === 'spelling') return 'spelling';
    if (node.battle_mode === 'mixed') {
      const cycle: ('recognize' | 'dictation' | 'spelling')[] = ['recognize', 'dictation', 'spelling'];
      return cycle[wordIdx % 3];
    }
    return 'recognize';
  }, [bossPhase, node.battle_mode, wordIdx]);

  const activeOptions = useMemo(() => {
    if (!currentWord) return [];
    return isElite || isBoss ? currentWord.elite_options : currentWord.options;
  }, [currentWord, isElite, isBoss]);

  // `eliminate_decoy` relic: deterministically strike out 1 wrong option per word
  const eliminatedOptIdx = useMemo(() => {
    if (!hasRelic('eliminate_decoy') || activeSubMode !== 'recognize') return -1;
    const wrongIndices = activeOptions
      .map((o, i) => (o.is_correct ? -1 : i))
      .filter((i) => i >= 0);
    if (wrongIndices.length === 0) return -1;
    return wrongIndices[(currentWord?.id || 0) % wrongIndices.length];
  }, [relics, activeSubMode, activeOptions, currentWord?.id]);

  // Prefetch battle words audio on mount
  useEffect(() => {
    if (wordsList.length > 0) {
      prefetchUnitAudio(
        wordsList.map((w) => w.word),
        accent
      );
    }
    if (isBoss) gameSfx.bossAlert();
    return () => stopAudio();
  }, [node.id]);

  // Reset per-word state & auto-play audio when moving to next word
  useEffect(() => {
    if (!currentWord) return;
    questionStartRef.current = Date.now();
    setAnswered(false);
    setLastHitOk(null);
    setSelectedOptIdx(null);
    setTypedInput('');
    setLcsDeflectNotice(null);

    if (activeSubMode === 'dictation') {
      const rate = hasRelic('sonar_slowmo') ? 0.8 : 1.0;
      void playEnglishAudio(currentWord.word, accent, rate);
      setTimeout(() => inputRef.current?.focus(), 60);
    } else if (activeSubMode === 'spelling') {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      void playEnglishAudio(currentWord.word, accent, 1.0);
    }
  }, [wordIdx, currentWord?.id, activeSubMode]);

  const comboMult = useMemo(() => {
    const step = hasRelic('combo_amplifier') ? 0.3 : 0.15;
    return Number((baseCombo + Math.max(0, combo - 1) * step).toFixed(2));
  }, [baseCombo, combo, relics]);

  const pushSrsTelemetry = (
    w: GameWordItem,
    ok: boolean,
    typed = '',
    durationMs = 0
  ) => {
    if (!syncSrs) return;
    const modeMap = {
      recognize: 'recognize_learn',
      dictation: 'dictation_learn',
      spelling: 'spelling_learn',
    };
    const errTags = !ok && typed ? classifySpellingErrors(typed, w.word) : [];
    api
      .submitAnswer({
        word_id: w.id,
        outcome: ok ? 'correct' : 'wrong',
        mode: modeMap[activeSubMode],
        reason: `game_${node.type}`,
        sub_mode: activeSubMode,
        typed_input: typed,
        error_tags: errTags,
        duration_ms: durationMs,
      })
      .catch(() => {});
  };

  const finishIfEnded = (
    nextEnemyHp: number,
    nextPlayerHp: number,
    nextShield: number,
    nextSW: boolean,
    nextDmgTaken: number,
    nextCombo: number,
    nextMaxCombo: number,
    nextScore: number,
    nextCredits: number,
    nextDef: GameWordItem[],
    nextMiss: GameWordItem[]
  ): boolean => {
    if (nextEnemyHp <= 0) {
      let bonusCred = node.reward_credits;
      let finalShield = nextShield;
      let finalHp = nextPlayerHp;
      if (nextDmgTaken === 0 && hasRelic('perfect_calibration')) {
        bonusCred += 35;
        finalShield = Math.min(effMaxShield, finalShield + 1);
      }
      if (hasRelic('med_nanobots')) {
        finalHp = Math.min(maxHp, finalHp + 1);
      }
      gameSfx.victory();
      setTimeout(() => {
        onComplete({
          won: true,
          hpLeft: finalHp,
          shieldLeft: finalShield,
          secondWindUsed: nextSW,
          damageTaken: nextDmgTaken,
          comboEnd: nextCombo,
          maxComboInBattle: nextMaxCombo,
          scoreDelta: nextScore + (isBoss ? 320 : isElite ? 160 : 90),
          creditsDelta: nextCredits + bonusCred,
          defeatedWords: nextDef,
          missedWords: nextMiss,
        });
      }, 620);
      return true;
    }
    if (nextPlayerHp <= 0) {
      gameSfx.defeat();
      setTimeout(() => {
        onComplete({
          won: false,
          hpLeft: 0,
          shieldLeft: 0,
          secondWindUsed: nextSW,
          damageTaken: nextDmgTaken,
          comboEnd: 0,
          maxComboInBattle: nextMaxCombo,
          scoreDelta: nextScore,
          creditsDelta: nextCredits,
          defeatedWords: nextDef,
          missedWords: nextMiss,
        });
      }, 650);
      return true;
    }
    return false;
  };

  const resolveAnswer = (ok: boolean, typed = '') => {
    if (!currentWord || answered) return;
    const elapsedMs = Date.now() - questionStartRef.current;

    // Special Relic: `LCS 误差偏导盾` catches 1-char typos on dictation/spelling once per battle!
    if (
      !ok &&
      typed.trim().length > 0 &&
      (activeSubMode === 'dictation' || activeSubMode === 'spelling') &&
      hasRelic('lcs_deflector') &&
      !lcsDeflectUsed
    ) {
      const dist = damerauLevenshtein(normalizeSpelling(typed), normalizeSpelling(currentWord.word));
      if (dist === 1) {
        setLcsDeflectUsed(true);
        setLcsDeflectNotice(`LCS 误差偏导盾生效：你的拼写「${typed}」与目标仅差 1 字符，已格挡伤害，请修正后直接回车！`);
        setCallout({ text: 'LCS DEFLECTED // 1-CHAR SHIELD', kind: 'shield' });
        gameSfx.shieldBlock();
        setTimeout(() => inputRef.current?.focus(), 40);
        return;
      }
    }

    setAnswered(true);
    setLastHitOk(ok);
    pushSrsTelemetry(currentWord, ok, typed, elapsedMs);

    if (ok) {
      const nextCombo = combo + 1;
      const nextMaxCombo = Math.max(maxComboSeen, nextCombo);
      const speedWindow = hasRelic('time_dilator') ? 5500 : 3200;
      const isFast = elapsedMs <= speedWindow;

      let baseDmg = activeSubMode === 'recognize' ? 26 : activeSubMode === 'dictation' ? 35 : 40;
      if (archetype === 'acoustic' && activeSubMode !== 'recognize') baseDmg *= 1.35;
      if (hasRelic('sonar_slowmo') && activeSubMode === 'dictation') baseDmg *= 1.2;
      if (hasRelic('dictation_amp') && activeSubMode === 'dictation') baseDmg *= 1.85;
      if (hasRelic('spelling_amp') && activeSubMode === 'spelling') baseDmg *= 1.85;
      if (hasRelic('boss_slayer') && isBoss) baseDmg *= 1.5;

      const isLong = currentWord.word.replace(/\s+/g, '').length >= 8;
      const pierces = isLong && hasRelic('longword_piercer');
      if (pierces) baseDmg *= 1.6;

      let mult = baseCombo + Math.max(0, nextCombo - 1) * (hasRelic('combo_amplifier') ? 0.3 : 0.15);
      if (isFast) mult *= hasRelic('overclock_clock') ? 1.45 : 1.2;
      if (hasRelic('desperation_core')) mult *= 2.1;
      if (hasRelic('entropy_siphon')) mult *= 1 + relics.length * 0.08;

      let nextEnemyShield = enemyShield;
      let shieldFactor = 1.0;
      if (nextEnemyShield > 0) {
        nextEnemyShield = Math.max(0, nextEnemyShield - 1);
        if (!pierces) shieldFactor = 0.58;
      }

      const finalDmg = Math.max(14, Math.round(baseDmg * mult * shieldFactor));
      const nextEnemyHp = Math.max(0, enemyHp - finalDmg);
      const pts = Math.round(finalDmg * 3.5 * zoneScoreMult);

      let nextCredits = creditsDelta + (hasRelic('credit_harvester') ? 8 : 0);
      let nextShield = shield;
      if (currentWord.progress.in_wrongbook && hasRelic('wrongbook_hunter')) {
        nextCredits += 18;
        nextShield = Math.min(effMaxShield, nextShield + 1);
      }

      const nextDef = defeatedWords.some((x) => x.id === currentWord.id)
        ? defeatedWords
        : [...defeatedWords, currentWord];
      const nextScore = scoreDelta + pts;

      setCombo(nextCombo);
      setMaxComboSeen(nextMaxCombo);
      setEnemyShield(nextEnemyShield);
      setEnemyHp(nextEnemyHp);
      setScoreDelta(nextScore);
      setCreditsDelta(nextCredits);
      setShield(nextShield);
      setDefeatedWords(nextDef);
      setEnemyShake(true);
      setTimeout(() => setEnemyShake(false), 320);

      if (isFast || pierces) {
        gameSfx.crit(nextCombo);
        setCallout({
          text: `${pierces ? '长词破甲' : 'OVERCLOCK CRIT'} -${finalDmg} HP (×${mult.toFixed(2)})`,
          kind: 'crit',
        });
      } else {
        gameSfx.hit(nextCombo);
        setCallout({ text: `CALIBRATED HIT -${finalDmg} HP`, kind: 'hit' });
      }

      finishIfEnded(
        nextEnemyHp,
        hp,
        nextShield,
        secondWindUsed,
        damageTaken,
        nextCombo,
        nextMaxCombo,
        nextScore,
        nextCredits,
        nextDef,
        missedWords
      );
    } else {
      // Wrong answer or peek
      let nextShield = shield;
      let nextHp = hp;
      let nextSW = secondWindUsed;
      let nextEnemyShield = enemyShield;
      let nextDmgTaken = damageTaken;

      if (nextShield > 0) {
        nextShield -= 1;
        gameSfx.shieldBlock();
        setCallout({ text: 'SHIELD ABSORBED // 护盾抵消受击', kind: 'shield' });
      } else {
        nextHp = Math.max(0, nextHp - 1);
        nextDmgTaken += 1;
        if (nextHp === 0 && hasRelic('second_wind') && !nextSW) {
          nextSW = true;
          nextHp = Math.min(maxHp, 2);
          nextEnemyShield = 0;
          gameSfx.shieldBlock();
          setCallout({ text: '应急除颤协议触发 // HP 回复至 2 + 破除敌盾！', kind: 'shield' });
        } else {
          gameSfx.damage();
          setCallout({ text: 'SIGNAL BREACH // 生命值 -1', kind: 'hurt' });
        }
      }

      const nextMiss = missedWords.some((x) => x.id === currentWord.id)
        ? missedWords
        : [...missedWords, currentWord];

      setCombo(0);
      setShield(nextShield);
      setHp(nextHp);
      setSecondWindUsed(nextSW);
      setEnemyShield(nextEnemyShield);
      setDamageTaken(nextDmgTaken);
      setMissedWords(nextMiss);

      finishIfEnded(
        enemyHp,
        nextHp,
        nextShield,
        nextSW,
        nextDmgTaken,
        0,
        maxComboSeen,
        scoreDelta,
        creditsDelta,
        defeatedWords,
        nextMiss
      );
    }
  };

  const goNextQuestion = () => {
    if (enemyHp <= 0 || hp <= 0) return;
    setCallout(null);
    setWordIdx((i) => i + 1);
  };

  // Keyboard shortcuts (1-4 for recognize, Enter to advance)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!currentWord) return;
      const inInput = (e.target as HTMLElement)?.tagName === 'INPUT';
      if (answered && e.key === 'Enter') {
        e.preventDefault();
        goNextQuestion();
        return;
      }
      if (!answered && activeSubMode === 'recognize' && !inInput) {
        if (['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (idx !== eliminatedOptIdx && activeOptions[idx]) {
            setSelectedOptIdx(idx);
            resolveAnswer(activeOptions[idx].is_correct);
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answered, activeSubMode, activeOptions, eliminatedOptIdx, enemyHp, hp, currentWord]);

  if (!currentWord) return null;

  const isPhrase = currentWord.word.includes(' ');
  const showDiff =
    (answered && !lastHitOk && typedInput.trim().length > 0 && activeSubMode !== 'recognize') ||
    Boolean(lcsDeflectNotice && typedInput.trim().length > 0);
  const diffResult = showDiff ? computeSpellingDiff(typedInput, currentWord.word) : null;
  const enemyHpPct = Math.round((enemyHp * 100) / Math.max(1, node.enemy_hp));

  const cardBg = darkMode ? '#151820' : '#ffffff';
  const borderCol = darkMode ? 'rgba(255,255,255,0.18)' : '#141518';
  const subtleBg = darkMode ? '#1c202a' : '#e8eaef';

  return (
    <div className="space-y-4">
      {/* Enemy / Boss Tactical Monolith Header */}
      <div
        className={`border p-4 sm:p-5 space-y-3 transition-transform ${enemyShake ? 'astra-wrong-shake' : ''}`}
        style={{
          background: '#141518',
          color: '#f4f5f7',
          borderColor: isBoss ? '#ffe600' : '#141518',
        }}
      >
        {isBoss && <div className="h-1.5 w-full ef-hazard-stripe" />}

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: '#ffe600' }}>
              // {node.code} · {isBoss ? bossPhase?.name || 'BOSS ENGAGEMENT' : isElite ? 'ELITE CONFUSABLE INTERCEPT' : 'SIGNAL CALIBRATION'}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold mt-0.5">
              <ScrambleText text={node.enemy_name} triggerKey={node.id} />
            </h2>
            {isBoss && node.boss?.lore && (
              <p className="text-xs mt-1 opacity-70 max-w-2xl">{node.boss.lore}</p>
            )}
          </div>

          {/* Enemy Armor Shield + HP Readout */}
          <div className="text-right font-mono space-y-1">
            <div className="flex items-center justify-end gap-2">
              {enemyShield > 0 && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold"
                  style={{ background: '#0082d6', color: '#ffffff' }}
                >
                  <Shield className="w-3 h-3" /> 敌方护盾 ×{enemyShield}
                </span>
              )}
              <span className="text-lg font-black tabular-nums" style={{ color: '#ffe600' }}>
                {enemyHp} / {node.enemy_hp} HP
              </span>
            </div>
            <div className="text-[10px] opacity-65">
              MODE: {activeSubMode === 'recognize' ? '智能认词' : activeSubMode === 'dictation' ? '声呐听写' : '盲拼默写'}
            </div>
          </div>
        </div>

        {/* Segmented Tactical HP Bar */}
        <div className="relative h-3 w-full bg-white/10 overflow-hidden">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${enemyHpPct}%`,
              background: isBoss
                ? 'linear-gradient(90deg, #e03c28, #ffe600)'
                : isElite
                  ? '#e03c28'
                  : '#ffe600',
            }}
          />
          {isBoss &&
            node.boss?.phases.slice(1).map((p) => (
              <div
                key={p.name}
                style={{ left: `${Math.round(p.hp_ratio * 100)}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-black/80"
                title={p.name}
              />
            ))}
        </div>

        {/* Player Live Status Row inside Battle HUD */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs font-mono border-t border-white/10">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: '#ff6b5b' }}>
              <Heart className="w-3.5 h-3.5 fill-current" />
              HP {hp}/{maxHp}
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: '#4cc3ff' }}>
              <Shield className="w-3.5 h-3.5" />
              SHIELD {shield}/{effMaxShield}
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: '#ffe600' }}>
              <Zap className="w-3.5 h-3.5" />
              COMBO {combo} (×{comboMult.toFixed(2)})
            </span>
          </div>

          <div className="flex items-center gap-2">
            {callout && (
              <span
                className="px-2.5 py-0.5 text-[11px] font-bold astra-answer-pop"
                style={{
                  background:
                    callout.kind === 'crit'
                      ? '#ffe600'
                      : callout.kind === 'hit'
                        ? '#0d8a61'
                        : callout.kind === 'shield'
                          ? '#0082d6'
                          : '#e03c28',
                  color: callout.kind === 'crit' ? '#141518' : '#ffffff',
                }}
              >
                {callout.text}
              </span>
            )}
            <span className="text-[10px] opacity-65">
              {syncSrs ? 'SRS 实战同步 ON' : '演习模式'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Calibration Question Card */}
      <div className="border p-5 sm:p-7 space-y-5 ef-cut" style={{ background: cardBg, borderColor: borderCol }}>
        {/* Active Relic Intel Hints Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="font-mono text-[10px] font-bold px-2 py-0.5 uppercase"
              style={{ background: '#141518', color: '#ffe600' }}
            >
              {activeSubMode === 'recognize' ? '01 // RECOGNIZE' : activeSubMode === 'dictation' ? '02 // DICTATION' : '03 // SPELLING'}
            </span>
            {currentWord.progress.in_wrongbook && (
              <span className="font-mono text-[10px] font-bold px-2 py-0.5" style={{ background: 'rgba(224,60,40,0.14)', color: '#e03c28' }}>
                悬赏错词目标
              </span>
            )}
            {isElite && currentWord.has_confusable_trap && (
              <span className="font-mono text-[10px] font-bold px-2 py-0.5" style={{ background: 'rgba(255,230,0,0.28)', color: darkMode ? '#ffe600' : '#735f00' }}>
                <AlertTriangle className="w-3 h-3 inline mr-1" />
                图谱形近干扰激活
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void playEnglishAudio(currentWord.word, accent, 1.0)}
              className="border px-2.5 py-1 text-xs font-mono font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ borderColor: borderCol }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              朗读 ({accent.toUpperCase()})
            </button>
            <button
              type="button"
              onClick={() => void playEnglishAudio(currentWord.word, accent, 0.75)}
              className="border px-2 py-1 text-xs font-mono font-bold cursor-pointer hover:opacity-85"
              style={{ borderColor: borderCol }}
              title="0.75× 慢速声呐精听"
            >
              0.75×
            </button>
          </div>
        </div>

        {/* Prompt Display Area */}
        <div className="text-center py-3 space-y-2.5">
          {activeSubMode === 'recognize' ? (
            <>
              <div className="font-display text-4xl sm:text-5xl font-black tracking-tight">
                {hasRelic('syllable_radar') ? currentWord.syllables : currentWord.word}
              </div>
              <div className="font-mono text-xs opacity-65">
                {accent === 'uk' ? currentWord.phonetic_uk || currentWord.phonetic_us : currentWord.phonetic_us || currentWord.phonetic_uk}
              </div>
            </>
          ) : activeSubMode === 'dictation' ? (
            <>
              <div className="font-mono text-xs uppercase tracking-[0.2em] font-bold" style={{ color: '#0082d6' }}>
                SONAR DICTATION // 聆听声波并键入完整英文拼写
              </div>
              <div className="font-mono text-lg font-bold opacity-80">
                {hasRelic('anchor_letters')
                  ? buildMaskedWordHint(currentWord.word)
                  : formatLengthHint(currentWord.word)}
              </div>
              {hasRelic('syllable_radar') && currentWord.syllables.includes('•') && (
                <div className="font-mono text-[11px] opacity-60">
                  音节雷达：{currentWord.syllables.split('•').length} 个音节段
                </div>
              )}
            </>
          ) : (
            <>
              <div className="font-mono text-xs uppercase tracking-[0.2em] font-bold" style={{ color: '#e03c28' }}>
                BLIND SPELLING // 根据中文释义盲拼完整英文
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold max-w-2xl mx-auto">
                {currentWord.summary}
              </div>
              <div className="font-mono text-xs opacity-65">
                {hasRelic('anchor_letters')
                  ? buildMaskedWordHint(currentWord.word)
                  : formatLengthHint(currentWord.word)}
              </div>
            </>
          )}

          {/* Live Relic Assist Banners (`词源透视镜` & `星图共振器`) */}
          {(hasRelic('etymology_lens') && currentWord.etymology) ||
          (hasRelic('graph_resonator') && currentWord.graph_hints.length > 0) ? (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs">
              {hasRelic('etymology_lens') && currentWord.etymology && (
                <span
                  className="px-2.5 py-1 border font-mono text-[11px]"
                  style={{ background: subtleBg, borderColor: borderCol }}
                >
                  <Sparkles className="w-3 h-3 inline mr-1" style={{ color: '#0082d6' }} />
                  词源：{currentWord.etymology}
                </span>
              )}
              {hasRelic('graph_resonator') &&
                currentWord.graph_hints.slice(0, 2).map((gh, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 border font-mono text-[11px]"
                    style={{ background: subtleBg, borderColor: borderCol }}
                  >
                    <Cpu className="w-3 h-3 inline mr-1" style={{ color: '#0d8a61' }} />
                    [{gh.type}] {gh.word}
                  </span>
                ))}
            </div>
          ) : null}
        </div>

        {/* Interaction Zone: 4-Choice Recognize OR Dictation/Spelling Typing */}
        {activeSubMode === 'recognize' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeOptions.map((opt, idx) => {
              const isElim = idx === eliminatedOptIdx;
              const isPicked = selectedOptIdx === idx;
              const showRight = answered && opt.is_correct;
              const showWrong = answered && isPicked && !opt.is_correct;
              const showConfWarn =
                !answered && hasRelic('confusable_scanner') && opt.is_confusable;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered || isElim}
                  onClick={() => {
                    setSelectedOptIdx(idx);
                    resolveAnswer(opt.is_correct);
                  }}
                  style={{
                    borderColor: showRight
                      ? '#0d8a61'
                      : showWrong
                        ? '#e03c28'
                        : showConfWarn
                          ? '#e03c28'
                          : borderCol,
                    background: showRight
                      ? 'rgba(13,138,97,0.14)'
                      : showWrong
                        ? 'rgba(224,60,40,0.14)'
                        : isElim
                          ? subtleBg
                          : cardBg,
                    opacity: isElim ? 0.38 : 1,
                  }}
                  className={`border p-4 text-left transition-all flex items-start gap-3 ${
                    !answered && !isElim ? 'cursor-pointer ef-target-lock hover:translate-x-1' : 'cursor-default'
                  }`}
                >
                  <span
                    className="font-mono text-xs font-black w-6 h-6 shrink-0 flex items-center justify-center"
                    style={{
                      background: showRight ? '#0d8a61' : showWrong ? '#e03c28' : '#141518',
                      color: showRight || showWrong ? '#ffffff' : '#ffe600',
                    }}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className={`text-sm font-semibold ${isElim ? 'line-through' : ''}`}>
                      {opt.text}
                    </div>
                    {isElim && (
                      <div className="font-mono text-[10px]" style={{ color: '#0082d6' }}>
                        // 干扰排除协议已划除
                      </div>
                    )}
                    {showConfWarn && (
                      <div className="font-mono text-[10px]" style={{ color: '#e03c28' }}>
                        ⚠ 形近干扰项警戒
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (answered) {
                goNextQuestion();
                return;
              }
              if (!typedInput.trim()) return;
              const isMatch = normalizeSpelling(typedInput) === normalizeSpelling(currentWord.word);
              resolveAnswer(isMatch, typedInput);
            }}
            className="max-w-xl mx-auto space-y-3.5"
          >
            <input
              ref={inputRef}
              type="text"
              readOnly={answered}
              autoComplete="off"
              spellCheck={false}
              value={typedInput}
              onChange={(e) => {
                if (answered) return;
                const val = e.target.value;
                if (!isPhrase && val.length === typedInput.length + 1 && /[\s\u3000]$/.test(val)) {
                  void playEnglishAudio(currentWord.word, accent, hasRelic('sonar_slowmo') ? 0.8 : 1.0);
                  return;
                }
                setTypedInput(val);
              }}
              onKeyDown={(e) => {
                const isSpace = e.code === 'Space' || e.key === ' ';
                if (!answered && isSpace && (!isPhrase || e.ctrlKey)) {
                  e.preventDefault();
                  void playEnglishAudio(currentWord.word, accent, hasRelic('sonar_slowmo') ? 0.8 : 1.0);
                } else if (!answered && e.key === 'Tab') {
                  e.preventDefault();
                  void playEnglishAudio(currentWord.word, accent, e.shiftKey ? 0.75 : 1.0);
                }
              }}
              placeholder={isPhrase ? '键入完整词组后 Enter 发射校准...' : '键入英文拼写后 Enter 发射校准（Space 重听）...'}
              className="w-full border px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-wider outline-none"
              style={{
                background: subtleBg,
                borderColor: answered ? (lastHitOk ? '#0d8a61' : '#e03c28') : borderCol,
                color: answered ? (lastHitOk ? '#0d8a61' : '#e03c28') : undefined,
              }}
            />

            {lcsDeflectNotice && !answered && (
              <div
                className="border px-3.5 py-2.5 text-xs font-semibold"
                style={{ background: 'rgba(0,130,214,0.12)', borderColor: '#0082d6', color: '#0082d6' }}
              >
                {lcsDeflectNotice}
              </div>
            )}

            {diffResult && (
              <div className="border p-3 font-mono text-sm space-y-1 text-left" style={{ background: subtleBg, borderColor: borderCol }}>
                <div>
                  <span className="text-[11px] font-sans opacity-65 mr-2">你的拼写：</span>
                  {diffResult.typedTokens.map((t, i) => (
                    <span
                      key={i}
                      style={t.kind === 'wrong' ? { color: '#e03c28', textDecoration: 'line-through', fontWeight: 800 } : undefined}
                    >
                      {t.ch === ' ' ? '␣' : t.ch}
                    </span>
                  ))}
                </div>
                {answered && (
                  <div>
                    <span className="text-[11px] font-sans opacity-65 mr-2">标准校准：</span>
                    {diffResult.targetTokens.map((t, i) => (
                      <span
                        key={i}
                        style={t.kind === 'missing' ? { color: '#0082d6', textDecoration: 'underline', fontWeight: 800 } : { color: '#0d8a61', fontWeight: 700 }}
                      >
                        {t.ch === ' ' ? '␣' : t.ch}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!answered && (
              <div className="flex items-center justify-center gap-3">
                <button
                  type="submit"
                  className="px-7 py-2.5 font-mono text-xs font-black uppercase tracking-wider cursor-pointer ef-cut"
                  style={{ background: '#ffe600', color: '#141518' }}
                >
                  发射校准 (Enter)
                </button>
                <button
                  type="button"
                  onClick={() => resolveAnswer(false, '')}
                  className="border px-4 py-2.5 text-xs font-mono font-bold inline-flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: borderCol }}
                >
                  <Eye className="w-3.5 h-3.5" />
                  放弃/看答案
                </button>
              </div>
            )}
          </form>
        )}

        {/* Post-Answer Reveal Strip & Next Trigger */}
        {answered && enemyHp > 0 && hp > 0 && (
          <div
            className="border p-4 flex flex-wrap items-center justify-between gap-3 astra-enter"
            style={{
              background: lastHitOk ? 'rgba(13,138,97,0.10)' : 'rgba(224,60,40,0.10)',
              borderColor: lastHitOk ? '#0d8a61' : '#e03c28',
            }}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-xl font-black">{currentWord.word}</span>
                <span className="font-mono text-xs opacity-70">{currentWord.syllables}</span>
              </div>
              <div className="text-xs opacity-85">{currentWord.summary}</div>
            </div>
            <button
              type="button"
              onClick={goNextQuestion}
              className="px-5 py-2.5 font-mono text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ef-cut"
              style={{ background: '#141518', color: '#ffe600' }}
            >
              下一目标 (Enter)
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Equipped Relics Quick Strip */}
      {relics.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <span className="opacity-60 mr-1">ACTIVE PROTOCOLS:</span>
          {relics.map((id) => {
            const rel = RELIC_BY_ID[id];
            if (!rel) return null;
            return (
              <span
                key={id}
                title={rel.desc}
                className="px-2 py-0.5 border font-bold"
                style={{
                  background: rel.rarity === 'core' ? '#141518' : cardBg,
                  color: rel.rarity === 'core' ? '#ffe600' : undefined,
                  borderColor: rel.rarity === 'core' ? '#ffe600' : rel.rarity === 'rare' ? '#0082d6' : borderCol,
                }}
              >
                {rel.code} · {rel.name}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
