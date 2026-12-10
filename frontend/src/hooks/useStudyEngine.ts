/**
 * Astra Vocabulary System - Headless Study Arena Engine Hook
 * Decouples ALL learning state, dual-track SRS submission, telemetry capture,
 * audio control, keyboard shortcuts & focus protection from the 12 visual paradigms.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { playEnglishAudio, prefetchUnitAudio, stopAudio } from '../lib/audio';
import {
  buildMaskedWordHint,
  classifySpellingErrors,
  computeSpellingDiff,
  formatLengthHint,
  normalizeSpelling,
  splitSyllableBands,
  type DiffToken,
} from '../lib/spelling';
import type { AccentType, AnswerResponse, StudyMode, ThemeStyle, WordItem } from '../types';

export interface StudyArenaProps {
  mode: StudyMode;
  bookId: string;
  unitName?: string;
  accent: AccentType;
  themeStyle: ThemeStyle;
  examDate?: string;
  examName?: string;
  onExit: (didComplete?: boolean) => void;
  onNextStep?: (nextMode: StudyMode, bookId: string, unitName?: string) => void;
  onCoinsUpdate: (coins: number) => void;
}

export interface QueueItem {
  word: WordItem;
  isRequeued: boolean;
}

export const MODE_META: Record<
  StudyMode,
  { label: string; kind: 'recognize' | 'dictation' | 'spelling'; isTest: boolean; next?: StudyMode }
> = {
  recognize_learn: { label: '智能认词 · 新课学习', kind: 'recognize', isTest: false, next: 'recognize_test' },
  recognize_test: { label: '智能认词 · 单元闯关 (90分)', kind: 'recognize', isTest: true, next: 'dictation_learn' },
  dictation_learn: { label: '智能听写 · 新课学习', kind: 'dictation', isTest: false, next: 'dictation_test' },
  dictation_test: { label: '智能听写 · 单元闯关 (90分)', kind: 'dictation', isTest: true, next: 'spelling_learn' },
  spelling_learn: { label: '智能默写 · 新课学习', kind: 'spelling', isTest: false, next: 'spelling_test' },
  spelling_test: { label: '智能默写 · 单元闯关 (90分)', kind: 'spelling', isTest: true },
  ebbinghaus_review: { label: '艾宾浩斯智能复习', kind: 'recognize', isTest: false },
  wrongbook_drill: { label: '个人错词本 · 专项攻坚', kind: 'recognize', isTest: false },
};

export const COUNTDOWN_SECONDS = 5;

export interface StudyEngineState {
  props: StudyArenaProps;
  meta: (typeof MODE_META)[StudyMode];
  loading: boolean;
  queue: QueueItem[];
  initialTotal: number;
  cursor: number;
  subMode: 'recognize' | 'dictation' | 'spelling';
  setSubMode: React.Dispatch<React.SetStateAction<'recognize' | 'dictation' | 'spelling'>>;
  answered: boolean;
  selectedIdx: number | null;
  typedInput: string;
  setTypedInput: React.Dispatch<React.SetStateAction<string>>;
  lastOutcome: 'correct' | 'wrong' | 'timeout' | 'peek' | 'mastered' | null;
  scheduleToast: AnswerResponse['schedule'] | null;
  timeLeft: number;
  timerPaused: boolean;
  setTimerPaused: React.Dispatch<React.SetStateAction<boolean>>;
  showHintLetters: boolean;
  setShowHintLetters: React.Dispatch<React.SetStateAction<boolean>>;
  isSpeaking: boolean;
  audioStatus: 'idle' | 'loading' | 'playing' | 'blocked';
  isDealing: boolean;
  tdcVeilOpen: boolean;
  setTdcVeilOpen: React.Dispatch<React.SetStateAction<boolean>>;
  firstPassMap: Record<number, boolean>;
  requeuedCount: number;
  sessionCoins: number;
  wrongWordsHit: WordItem[];
  familiarWordsHit: WordItem[];
  finished: boolean;
  stepResult: { passed: boolean; best_score: number; bonus_coins: number } | null;
  noteText: string;
  setNoteText: React.Dispatch<React.SetStateAction<string>>;
  noteSaved: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  currentItem: QueueItem | null;
  currentWord: WordItem | null;
  nextWordPreview: WordItem | null;
  // Derived helpers for current card
  activePhonetic: string;
  accentLabel: string;
  isPhraseEntry: boolean;
  lengthHintText: string;
  maskedWordHint: string;
  isOkOutcome: boolean;
  progressPct: number;
  syllableBands: string[];
  spellingDiff: { typedTokens: DiffToken[]; targetTokens: DiffToken[] } | null;
  typedCleanLen: number;
  targetCleanLen: number;
  // Actions
  triggerSpeak: (text: string, rate?: number) => void;
  handleOutcome: (
    outcome: 'correct' | 'wrong' | 'timeout' | 'peek' | 'mastered',
    choiceIdx?: number | null,
    submittedText?: string
  ) => Promise<void>;
  goNext: () => Promise<void>;
  handleTypingSubmit: (e: React.FormEvent) => void;
  handleSaveNote: () => Promise<void>;
  keepInputFocus: (e: React.MouseEvent) => void;
  restartSession: () => void;
  skipMastered: boolean;
  setSkipMastered: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useStudyEngine(props: StudyArenaProps): StudyEngineState {
  const { mode, bookId, unitName, accent, themeStyle, onCoinsUpdate } = props;
  const meta = MODE_META[mode];

  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [initialTotal, setInitialTotal] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [subMode, setSubMode] = useState<'recognize' | 'dictation' | 'spelling'>(meta.kind);
  const [skipMastered, setSkipMastered] = useState(false);

  const [answered, setAnswered] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [typedInput, setTypedInput] = useState('');
  const [lastOutcome, setLastOutcome] = useState<'correct' | 'wrong' | 'timeout' | 'peek' | 'mastered' | null>(null);
  const [scheduleToast, setScheduleToast] = useState<AnswerResponse['schedule'] | null>(null);
  const [timeLeft, setTimeLeft] = useState(COUNTDOWN_SECONDS);
  const [timerPaused, setTimerPaused] = useState(false);
  const [showHintLetters, setShowHintLetters] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioStatus, setAudioStatus] = useState<'idle' | 'loading' | 'playing' | 'blocked'>('idle');
  const [isDealing, setIsDealing] = useState(false);
  const [tdcVeilOpen, setTdcVeilOpen] = useState(false);
  const speakCallIdRef = useRef(0);
  const accentRef = useRef<AccentType>(accent);
  accentRef.current = accent;

  const [firstPassMap, setFirstPassMap] = useState<Record<number, boolean>>({});
  const [requeuedCount, setRequeuedCount] = useState(0);
  const [sessionCoins, setSessionCoins] = useState(0);
  const [wrongWordsHit, setWrongWordsHit] = useState<WordItem[]>([]);
  const [familiarWordsHit, setFamiliarWordsHit] = useState<WordItem[]>([]);
  const [finished, setFinished] = useState(false);
  const [stepResult, setStepResult] = useState<{ passed: boolean; best_score: number; bonus_coins: number } | null>(null);

  const [noteText, setNoteText] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const cardShownAtRef = useRef<number>(Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);

  const currentItem = queue[cursor] || null;
  const currentWord = currentItem?.word || null;
  const nextWordPreview = queue[cursor + 1]?.word || null;

  const triggerSpeak = useCallback((text: string, rate = 1.0) => {
    const callId = ++speakCallIdRef.current;
    setIsSpeaking(true);
    setAudioStatus('loading');
    void playEnglishAudio(text, accentRef.current, rate).then((res) => {
      if (speakCallIdRef.current !== callId) return;
      setIsSpeaking(false);
      if (res.source === 'blocked') {
        setAudioStatus('blocked');
      } else {
        setAudioStatus('idle');
      }
    });
  }, []);

  // Re-prefetch upcoming unit audio whenever accent toggles (without resetting current card)
  useEffect(() => {
    if (queue.length > 0) {
      prefetchUnitAudio(
        queue.map((x) => x.word.word),
        accent
      );
    }
  }, [accent, queue.length]);

  // Load study session
  useEffect(() => {
    setLoading(true);
    setFinished(false);
    setCursor(0);
    setFirstPassMap({});
    setRequeuedCount(0);
    setSessionCoins(0);
    setWrongWordsHit([]);
    setFamiliarWordsHit([]);
    setStepResult(null);
    setSubMode(meta.kind);
    startedAtRef.current = Date.now();

    api.getStudySession({
      mode,
      book_id: bookId,
      unit_name: unitName,
      limit: 30,
      skip_mastered: !meta.isTest && skipMastered,
    })
      .then((res) => {
        const q = (res.words || []).map((w) => ({ word: w, isRequeued: false }));
        setQueue(q);
        setInitialTotal(q.length);
        prefetchUnitAudio(
          q.map((x) => x.word.word),
          accentRef.current
        );
      })
      .catch(() => {
        setQueue([]);
        setInitialTotal(0);
      })
      .finally(() => setLoading(false));

    return () => stopAudio();
  }, [mode, bookId, unitName, meta.kind, meta.isTest, skipMastered]);

  // Reset card state & auto-play audio on card change (NEVER reset on accent toggle)
  useEffect(() => {
    if (!currentWord || finished) return;
    setAnswered(false);
    setSelectedIdx(null);
    setTypedInput('');
    setLastOutcome(null);
    setScheduleToast(null);
    setAudioStatus('idle');
    setTimeLeft(COUNTDOWN_SECONDS);
    setShowHintLetters(false);
    setTdcVeilOpen(false);
    setNoteText(currentWord.progress?.note || '');
    setNoteSaved(false);
    cardShownAtRef.current = Date.now();

    if (subMode === 'recognize' || subMode === 'dictation') {
      triggerSpeak(currentWord.word, 1.0);
    }
    if (subMode === 'dictation' || subMode === 'spelling') {
      const t = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [cursor, currentWord?.id, subMode, finished, triggerSpeak]);

  const handleOutcome = useCallback(
    async (
      outcome: 'correct' | 'wrong' | 'timeout' | 'peek' | 'mastered',
      choiceIdx: number | null = null,
      submittedText?: string
    ) => {
      if (!currentWord || answered) return;
      setAnswered(true);
      setTdcVeilOpen(true);
      setSelectedIdx(choiceIdx);
      setLastOutcome(outcome);

      const isOk = outcome === 'correct' || outcome === 'mastered';
      const durationMs = Math.max(0, Math.min(600_000, Date.now() - cardShownAtRef.current));
      const typedSnapshot = submittedText !== undefined ? submittedText : typedInput;
      const errorTags =
        outcome === 'wrong' && (subMode === 'dictation' || subMode === 'spelling')
          ? classifySpellingErrors(typedSnapshot, currentWord.word)
          : [];

      setFirstPassMap((prev) => {
        if (currentWord.id in prev) return prev;
        return { ...prev, [currentWord.id]: isOk };
      });

      if (subMode === 'spelling' || !isOk) {
        triggerSpeak(currentWord.word, 1.0);
      }

      try {
        const res = await api.submitAnswer({
          word_id: currentWord.id,
          outcome,
          mode,
          sub_mode: subMode,
          reason: outcome === 'wrong' ? `${subMode}_wrong` : outcome,
          typed_input: subMode === 'recognize' ? '' : typedSnapshot.trim().slice(0, 120),
          error_tags: errorTags,
          duration_ms: durationMs,
        });
        onCoinsUpdate(res.coins);
        setSessionCoins((c) => c + res.coin_delta);
        setScheduleToast(res.schedule);

        if (!isOk) {
          setWrongWordsHit((prev) => (prev.some((x) => x.id === currentWord.id) ? prev : [...prev, currentWord]));
          if (!meta.isTest) {
            setQueue((prevQ) => {
              const nextQ = [...prevQ];
              const insertAt = Math.min(nextQ.length, cursor + 3);
              nextQ.splice(insertAt, 0, { word: currentWord, isRequeued: true });
              return nextQ;
            });
            setRequeuedCount((r) => r + 1);
          }
        } else if (res.schedule.interval_days >= 3) {
          setFamiliarWordsHit((prev) => (prev.some((x) => x.id === currentWord.id) ? prev : [...prev, currentWord]));
        }
      } catch {
        // ignore network hiccup
      }
    },
    [currentWord, answered, typedInput, subMode, triggerSpeak, mode, meta.isTest, cursor, onCoinsUpdate]
  );

  // 5-second countdown timer for recognize mode
  useEffect(() => {
    if (loading || finished || answered || !currentWord || subMode !== 'recognize' || timerPaused) return;
    if (timeLeft <= 0) {
      void handleOutcome('timeout', null);
      return;
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [loading, finished, answered, currentWord, subMode, timerPaused, timeLeft, handleOutcome]);

  const goNext = useCallback(async () => {
    if (isDealing) return;
    stopAudio();
    if (cursor + 1 < queue.length) {
      const animOff = document.documentElement.getAttribute('data-anim') === 'off';
      if (themeStyle === 'arch-deck' && !animOff) {
        const speed = Math.max(0.25, Number(document.documentElement.style.getPropertyValue('--anim-speed')) || 1);
        const dealMs = Math.round(230 / speed);
        setIsDealing(true);
        window.setTimeout(() => {
          setIsDealing(false);
          setCursor((c) => c + 1);
        }, dealMs);
        return;
      }
      setCursor((c) => c + 1);
      return;
    }

    setFinished(true);
    const totalUnique = Math.max(1, initialTotal);
    const firstRight = Object.values(firstPassMap).filter(Boolean).length;
    const score = Math.round((firstRight * 100) / totalUnique);
    const dur = Math.max(5, Math.round((Date.now() - startedAtRef.current) / 1000));

    if (mode !== 'ebbinghaus_review' && mode !== 'wrongbook_drill' && unitName) {
      try {
        const res = await api.completeStep({
          book_id: bookId,
          unit_name: unitName,
          step_type: mode,
          score,
          duration_seconds: dur,
        });
        setStepResult({ passed: res.passed, best_score: res.best_score, bonus_coins: res.bonus_coins });
        onCoinsUpdate(res.coins);
      } catch {
        // ignore
      }
    }
  }, [isDealing, cursor, queue.length, themeStyle, initialTotal, firstPassMap, mode, unitName, bookId, onCoinsUpdate]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || !currentWord) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA') return;

      if (tag === 'INPUT') {
        if (e.key === 'Enter' && answered) {
          e.preventDefault();
          void goNext();
        }
        return;
      }

      if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        triggerSpeak(currentWord.word, e.shiftKey ? 0.75 : 1.0);
      } else if (e.key === 'Tab' && !answered && (subMode === 'dictation' || subMode === 'spelling')) {
        e.preventDefault();
        triggerSpeak(currentWord.word, e.shiftKey ? 0.75 : 1.0);
        inputRef.current?.focus();
      } else if (e.key === 'Enter' && answered) {
        e.preventDefault();
        void goNext();
      } else if (!answered && subMode === 'recognize' && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = currentWord.options?.[idx];
        if (opt) {
          void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx);
        }
      } else if (!answered && (e.key === 'h' || e.key === 'H')) {
        void handleOutcome('peek', null);
      } else if (!answered && !meta.isTest && (e.key === 'm' || e.key === 'M')) {
        void handleOutcome('mastered', null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, currentWord, answered, subMode, triggerSpeak, meta.isTest, goNext, handleOutcome]);

  const handleTypingSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!currentWord) return;
      if (answered) {
        void goNext();
        return;
      }
      const cleanInput = normalizeSpelling(typedInput);
      const target = normalizeSpelling(currentWord.word);
      if (!cleanInput) {
        if (subMode === 'dictation') triggerSpeak(currentWord.word, 1.0);
        inputRef.current?.focus();
        return;
      }
      void handleOutcome(cleanInput === target ? 'correct' : 'wrong', null, typedInput);
    },
    [currentWord, answered, goNext, typedInput, subMode, triggerSpeak, handleOutcome]
  );

  const handleSaveNote = useCallback(async () => {
    if (!currentWord) return;
    try {
      await api.saveNote(currentWord.id, noteText);
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 1800);
    } catch {
      // ignore
    }
  }, [currentWord, noteText]);

  const keepInputFocus = useCallback(
    (e: React.MouseEvent) => {
      if (subMode !== 'recognize') e.preventDefault();
    },
    [subMode]
  );

  const restartSession = useCallback(() => {
    setQueue((prev) => prev.filter((item) => !item.isRequeued));
    setFinished(false);
    setCursor(0);
    setFirstPassMap({});
    setRequeuedCount(0);
    setSessionCoins(0);
    setStepResult(null);
    setWrongWordsHit([]);
    setFamiliarWordsHit([]);
    startedAtRef.current = Date.now();
  }, []);

  const wordText = currentWord?.word || '';
  const activePhonetic = currentWord
    ? accent === 'uk'
      ? currentWord.phonetic_uk || currentWord.phonetic_us
      : currentWord.phonetic_us || currentWord.phonetic_uk
    : '';
  const accentLabel = accent === 'uk' ? '英音' : '美音';
  const isPhraseEntry = wordText.includes(' ');
  const lengthHintText = currentWord ? formatLengthHint(wordText) : '';
  const maskedWordHint = currentWord ? buildMaskedWordHint(wordText) : '';
  const isOkOutcome = lastOutcome === 'correct' || lastOutcome === 'mastered';
  const progressPct = Math.round(((cursor + (answered ? 1 : 0)) / Math.max(1, queue.length)) * 100);
  const syllableBands = currentWord ? splitSyllableBands(wordText, currentWord.syllables) : [];
  const spellingDiff =
    currentWord && answered && lastOutcome === 'wrong' && typedInput.trim().length > 0
      ? computeSpellingDiff(typedInput, wordText)
      : null;
  const typedCleanLen = normalizeSpelling(typedInput).replace(/\s+/g, '').length;
  const targetCleanLen = normalizeSpelling(wordText).replace(/\s+/g, '').length;

  return {
    props,
    meta,
    loading,
    queue,
    initialTotal,
    cursor,
    subMode,
    setSubMode,
    answered,
    selectedIdx,
    typedInput,
    setTypedInput,
    lastOutcome,
    scheduleToast,
    timeLeft,
    timerPaused,
    setTimerPaused,
    showHintLetters,
    setShowHintLetters,
    isSpeaking,
    audioStatus,
    isDealing,
    tdcVeilOpen,
    setTdcVeilOpen,
    firstPassMap,
    requeuedCount,
    sessionCoins,
    wrongWordsHit,
    familiarWordsHit,
    finished,
    stepResult,
    noteText,
    setNoteText,
    noteSaved,
    inputRef,
    currentItem,
    currentWord,
    nextWordPreview,
    activePhonetic,
    accentLabel,
    isPhraseEntry,
    lengthHintText,
    maskedWordHint,
    isOkOutcome,
    progressPct,
    syllableBands,
    spellingDiff,
    typedCleanLen,
    targetCleanLen,
    triggerSpeak,
    handleOutcome,
    goNext,
    handleTypingSubmit,
    handleSaveNote,
    keepInputFocus,
    restartSession,
    skipMastered,
    setSkipMastered,
  };
}
