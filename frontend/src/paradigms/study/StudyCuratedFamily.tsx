import React from 'react';
import { ArrowRight, CheckCircle2, Headphones, Volume2, XCircle } from 'lucide-react';
import { DotMatrixRing, DotMatrixText } from '../../components/DotMatrixDisplay';
import { AnimatedNumber, ScrambleText } from '../../components/MotionPrimitives';
import type { StudyEngineState } from '../../hooks/useStudyEngine';
import { calcExamDays } from '../../lib/spelling';
import type { StudySharedParts } from './StudySharedUI';

interface Props {
  engine: StudyEngineState;
  parts: StudySharedParts;
}

const StudyCuratedFamily: React.FC<Props> = ({ engine, parts }) => {
  const {
    props: { accent, themeStyle, unitName, examDate, examName },
    meta,
    queue,
    cursor,
    subMode,
    answered,
    selectedIdx,
    isSpeaking,
    isDealing,
    tdcVeilOpen,
    setTdcVeilOpen,
    showHintLetters,
    firstPassMap,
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
    triggerSpeak,
    handleOutcome,
    goNext,
    keepInputFocus,
  } = engine;
  const {
    arenaHeaderBar,
    statusBadgesRow,
    typingInteraction,
    preAnswerBar,
    scheduleBanner,
    noteInputRow,
    nextWordCta,
  } = parts;
  if (!currentWord) return null;
  void isDealing;
  void tdcVeilOpen;
  void setTdcVeilOpen;
  void nextWordPreview;
  void syllableBands;
  void isOkOutcome;

  // ============================================================================
  // PARADIGM 10: CONTEMPORARY SONG CELADON (1:1 Concept B · Moon Silk + Porcelain Card)
  // ============================================================================
  if (themeStyle === 'song-celadon') {
    const examDays = calcExamDays(examDate);
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-12 celadon-enter">
        {arenaHeaderBar}

        <div key={`${cursor}-${currentWord.id}`} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2 celadon-enter">
          {/* Left 8 Cols: Open Moon-White Silk Canvas (Zero boxy border!) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                <span>
                  {String(cursor + 1).padStart(2, '0')} / {String(queue.length).padStart(2, '0')} · {unitName || meta.label}
                </span>
                {!meta.isTest && !answered && (
                  <button
                    type="button"
                    onClick={() => void handleOutcome('mastered', null)}
                    className="cursor-pointer hover:underline"
                    style={{ color: 'var(--success)' }}
                  >
                    太简单 / 斩词 (M)
                  </button>
                )}
              </div>

              {subMode === 'recognize' && (
                <>
                  <h1
                    onClick={() => triggerSpeak(currentWord.word)}
                    className={`font-display font-medium tracking-tight cursor-pointer select-none leading-tight ${
                      isPhraseEntry ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-[60px]'
                    }`}
                  >
                    {answered ? currentWord.syllables : currentWord.word}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {activePhonetic && (
                      <span className="font-mono text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {activePhonetic}
                      </span>
                    )}
                    {currentWord.meanings[0]?.pos && (
                      <span className="italic text-sm" style={{ color: 'var(--text-muted)' }}>
                        {currentWord.meanings[0].pos}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => triggerSpeak(currentWord.word)}
                      className="px-4 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border transition-opacity hover:opacity-80"
                      style={{
                        background: 'var(--brand-soft)',
                        borderColor: 'var(--surface-border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                      <span>{isSpeaking ? '朗读中...' : 'Listen'}</span>
                    </button>
                  </div>
                </>
              )}

              {subMode === 'dictation' && (
                <div className="py-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 1.0)}
                      className="px-5 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-2 cursor-pointer border"
                      style={{ background: 'var(--brand-soft)', borderColor: 'var(--surface-border-strong)' }}
                    >
                      <Headphones className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                      <span>{isSpeaking ? '正在朗读...' : `轻触重听${accentLabel} (${isPhraseEntry ? 'Tab' : 'Space'})`}</span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 0.75)}
                      className="px-4 py-2.5 rounded-full text-xs font-mono cursor-pointer border"
                      style={{ borderColor: 'var(--surface-border-strong)', color: 'var(--text-secondary)' }}
                    >
                      0.75× 慢速
                    </button>
                  </div>
                  {!meta.isTest && (
                    <div className="font-mono text-sm" style={{ color: 'var(--brand)' }}>
                      {activePhonetic ? `${activePhonetic} · ` : ''}
                      {lengthHintText}
                    </div>
                  )}
                  {showHintLetters && !answered && (
                    <div className="font-mono text-lg tracking-widest" style={{ color: 'var(--warning)' }}>
                      {maskedWordHint}
                    </div>
                  )}
                </div>
              )}

              {subMode === 'spelling' && (
                <div className="py-2 space-y-2">
                  {(currentWord.meanings.length > 0 ? currentWord.meanings.slice(0, 3) : [{ pos: '释义', def: currentWord.summary }]).map((m, i) => (
                    <div key={i} className="text-base font-medium">
                      <span className="font-mono text-xs mr-2" style={{ color: 'var(--brand)' }}>{m.pos}</span>
                      <span>{m.def}</span>
                    </div>
                  ))}
                  {showHintLetters && !answered && (
                    <div className="font-mono text-lg tracking-widest pt-1" style={{ color: 'var(--warning)' }}>
                      {maskedWordHint}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Borderless Hairline Choices with Ethereal Ru-Ware Celadon Mist Wash */}
            {subMode === 'recognize' ? (
              <div className="pt-2">
                {(currentWord.options || []).map((opt, idx) => {
                  let cls = 'celadon-choice w-full py-4 px-2 text-left flex items-center justify-between gap-4 cursor-pointer disabled:cursor-default';
                  if (answered) {
                    if (opt.is_correct) cls += ' is-correct';
                    else if (selectedIdx === idx) cls += ' is-wrong';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                      className={cls}
                      style={{ opacity: answered && !opt.is_correct && selectedIdx !== idx ? 0.38 : 1 }}
                    >
                      <span className="text-sm sm:text-base leading-snug">{opt.text}</span>
                      <span className="font-mono text-xs shrink-0" style={{ color: answered && opt.is_correct ? 'var(--success)' : answered && selectedIdx === idx ? 'var(--danger)' : 'var(--text-muted)' }}>
                        {answered && opt.is_correct ? '熟识' : answered && selectedIdx === idx ? '记错' : `0${idx + 1}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              typingInteraction
            )}

            {preAnswerBar}

            {answered && (
              <div className="space-y-4 pt-3 celadon-enter">
                {scheduleBanner}
                <div className="space-y-2 text-xs sm:text-sm">
                  {currentWord.meanings.map((m, idx) => (
                    <div key={idx} className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs shrink-0" style={{ color: 'var(--brand)' }}>{m.pos}</span>
                      <span>{m.def}</span>
                    </div>
                  ))}
                  {currentWord.sentences[0] && (
                    <div className="pt-2 flex items-start justify-between gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <div className="space-y-1">
                        <div className="font-display italic text-sm" style={{ color: 'var(--text-primary)' }}>
                          “{currentWord.sentences[0].en}”
                        </div>
                        <div>{currentWord.sentences[0].cn}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerSpeak(currentWord.sentences[0].en)}
                        className="font-mono text-[11px] underline cursor-pointer shrink-0 pt-0.5"
                        style={{ color: 'var(--brand)' }}
                      >
                        朗读例句
                      </button>
                    </div>
                  )}
                </div>
                {noteInputRow}
                <div className="flex justify-end">{nextWordCta}</div>
              </div>
            )}
          </div>

          {/* Right 4 Cols: Floating White Porcelain Card (Brushstroke Ink Curve + Calm Countdown) */}
          <aside className="lg:col-span-4 celadon-porcelain-card p-6 sm:p-7 flex flex-col items-center justify-between gap-6 text-center">
            <div className="w-full space-y-4">
              <div className="text-xs tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Retention · 记忆曲线
              </div>
              <div
                className="w-full py-5 rounded-xl flex items-center justify-center"
                style={{
                  background: 'radial-gradient(circle at 50% 50%, var(--celadon-mist), transparent 72%)',
                }}
              >
                <svg viewBox="0 0 180 110" className="w-40 h-28 overflow-visible">
                  <path
                    d="M 16 14 C 28 12, 34 42, 54 66 C 78 92, 118 98, 166 102"
                    fill="none"
                    stroke="var(--text-primary)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeOpacity="0.82"
                    className="celadon-brush-path"
                  />
                  <path
                    d="M 16 14 C 28 12, 34 42, 54 66 C 78 92, 118 98, 166 102"
                    fill="none"
                    stroke="var(--brand)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeOpacity="0.16"
                  />
                  <circle cx="54" cy="66" r="3.5" fill="var(--coral)" />
                </svg>
              </div>
            </div>

            <div className="space-y-1 pt-2 border-t w-full" style={{ borderColor: 'var(--surface-divider)' }}>
              <div className="text-xs pt-3" style={{ color: 'var(--text-secondary)' }}>
                {examName || 'Exam countdown'}
              </div>
              <div className="font-display text-5xl font-medium tracking-tight leading-none pt-1 tabular-nums">
                {examDays}
              </div>
              <div className="text-[11px] font-mono tracking-[0.18em] uppercase pt-1" style={{ color: 'var(--text-muted)' }}>
                DAYS REMAINING
              </div>
              <div className="text-[11px] pt-2" style={{ color: 'var(--brand)' }}>
                {currentWord.progress.stage_label || '初遇新词'} · 进度 {progressPct}%
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PARADIGM 11: A24 / MUBI CINEMA MONOGRAPH (1:1 Concept C · Spotlight + Subtitles)
  // ============================================================================
  if (themeStyle === 'cinema-monograph') {
    return (
      <div className="max-w-5xl mx-auto space-y-4 pb-8 cinema-dissolve">
        {arenaHeaderBar}

        <div
          key={`${cursor}-${currentWord.id}`}
          className="cinema-spotlight border rounded-[4px] overflow-hidden flex flex-col justify-between min-h-[480px] cinema-dissolve"
          style={{ borderColor: 'var(--surface-divider)', background: 'var(--shell-bg)' }}
        >
          {/* Top 2.39:1 Anamorphic Header Line */}
          <div
            className="px-6 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
            style={{ borderColor: 'var(--surface-divider)' }}
          >
            <span className="tracking-[0.2em] uppercase" style={{ color: 'var(--text-muted)' }}>
              ASTRA MONOGRAPH · {unitName || meta.label}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full cinema-rec-dot" style={{ background: 'var(--coral)' }} />
              <span style={{ color: 'var(--coral)' }}>REC</span>
              <span style={{ color: 'var(--text-muted)' }}>
                FRAME {String(cursor + 1).padStart(2, '0')} / {String(queue.length).padStart(2, '0')}
              </span>
            </span>
          </div>

          {/* Center Spotlight Projection Stage */}
          <div className="px-6 sm:px-12 py-5 sm:py-7 flex-1 flex flex-col items-center justify-center gap-5">
            <div className="w-full max-w-2xl">{statusBadgesRow}</div>

            {subMode === 'recognize' && (
              <div className="text-center space-y-3">
                <h1
                  onClick={() => triggerSpeak(currentWord.word)}
                  className={`font-display font-medium tracking-tight cursor-pointer select-none leading-none ${
                    isPhraseEntry ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-7xl'
                  }`}
                >
                  {answered ? currentWord.syllables : currentWord.word}
                </h1>
                <div className="inline-flex items-center justify-center gap-3">
                  {activePhonetic && (
                    <span className="font-mono text-sm sm:text-base" style={{ color: 'var(--text-muted)' }}>
                      {activePhonetic}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => triggerSpeak(currentWord.word)}
                    className="p-1.5 rounded cursor-pointer hover:opacity-80 transition-opacity"
                    style={{ color: isSpeaking ? 'var(--coral)' : 'var(--text-secondary)' }}
                    title={`${accentLabel}朗读 (Space)`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {subMode === 'dictation' && (
              <div className="text-center space-y-3">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onMouseDown={keepInputFocus}
                    onClick={() => triggerSpeak(currentWord.word, 1.0)}
                    className="astra-btn astra-btn-primary px-6 py-3 text-xs font-mono tracking-widest uppercase"
                  >
                    <Headphones className="w-4 h-4" />
                    <span>{isSpeaking ? 'PLAYING SOUNDTRACK...' : `PLAY SOUNDTRACK (${isPhraseEntry ? 'Tab' : 'Space'})`}</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={keepInputFocus}
                    onClick={() => triggerSpeak(currentWord.word, 0.75)}
                    className="astra-btn astra-btn-secondary px-4 py-3 text-xs font-mono"
                  >
                    0.75× SLOW
                  </button>
                </div>
                {!meta.isTest && (
                  <div className="font-mono text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {activePhonetic ? `${activePhonetic} · ` : ''}
                    {lengthHintText}
                  </div>
                )}
                {showHintLetters && !answered && (
                  <div className="font-mono text-lg tracking-widest" style={{ color: 'var(--warning)' }}>
                    {maskedWordHint}
                  </div>
                )}
              </div>
            )}

            {subMode === 'spelling' && (
              <div className="text-center max-w-xl space-y-2">
                {(currentWord.meanings.length > 0 ? currentWord.meanings.slice(0, 3) : [{ pos: '释义', def: currentWord.summary }]).map((m, i) => (
                  <div key={i} className="text-base sm:text-lg font-medium">
                    <span className="font-mono text-xs mr-2" style={{ color: 'var(--coral)' }}>{m.pos}</span>
                    <span>{m.def}</span>
                  </div>
                ))}
                {showHintLetters && !answered && (
                  <div className="font-mono text-lg tracking-widest pt-1" style={{ color: 'var(--warning)' }}>
                    {maskedWordHint}
                  </div>
                )}
              </div>
            )}

            {/* Criterion-Collection Subtitle Choices OR Typing */}
            {subMode === 'recognize' ? (
              <div className="w-full max-w-xl space-y-1.5">
                {(currentWord.options || []).map((opt, idx) => {
                  const isCorrect = answered && opt.is_correct;
                  const isWrong = answered && selectedIdx === idx && !opt.is_correct;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                      className="cinema-sub-choice w-full px-4 py-2.5 text-left flex items-center justify-between gap-4 cursor-pointer disabled:cursor-default"
                      style={{
                        background: isCorrect ? 'var(--success-soft)' : isWrong ? 'var(--danger-soft)' : undefined,
                        borderColor: isCorrect ? 'var(--success)' : isWrong ? 'var(--danger)' : undefined,
                        opacity: answered && !isCorrect && !isWrong ? 0.35 : 1,
                      }}
                    >
                      <span className="flex items-baseline gap-4 min-w-0">
                        <span className="font-mono text-xs shrink-0" style={{ color: 'var(--text-muted)' }}>
                          0{idx + 1}
                        </span>
                        <span className="text-sm sm:text-base leading-snug">{opt.text}</span>
                      </span>
                      {isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--success)' }} />}
                      {isWrong && <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--danger)' }} />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="w-full">{typingInteraction}</div>
            )}

            <div className="w-full max-w-xl">{preAnswerBar}</div>

            {answered && (
              <div className="w-full max-w-xl space-y-3 pt-3 border-t cinema-dissolve" style={{ borderColor: 'var(--surface-divider)' }}>
                {scheduleBanner}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {currentWord.meanings.map((m, idx) => (
                    <div key={idx}>
                      <span className="font-mono mr-1.5" style={{ color: 'var(--coral)' }}>{m.pos}</span>
                      <span>{m.def}</span>
                    </div>
                  ))}
                </div>
                {currentWord.sentences[0] && (
                  <div className="flex items-start justify-between gap-3 text-xs italic pt-1" style={{ color: 'var(--text-secondary)' }}>
                    <div className="space-y-0.5">
                      <div style={{ color: 'var(--text-primary)' }}>“{currentWord.sentences[0].en}”</div>
                      <div>{currentWord.sentences[0].cn}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerSpeak(currentWord.sentences[0].en)}
                      className="font-mono not-italic text-[11px] underline cursor-pointer shrink-0"
                      style={{ color: 'var(--coral)' }}
                    >
                      朗读例句
                    </button>
                  </div>
                )}
                {noteInputRow}
                <div className="flex justify-end pt-1">{nextWordCta}</div>
              </div>
            )}
          </div>

          {/* Bottom 35mm Filmstrip Session Scrubber */}
          <div
            className="px-6 py-3 border-t flex items-center justify-between gap-6"
            style={{ borderColor: 'var(--surface-divider)' }}
          >
            <div className="flex-1 min-w-0 space-y-1">
              <div
                className="cinema-ticks w-full"
                style={{ color: 'var(--text-primary)', backgroundPositionX: `${cursor * -14}px` }}
              />
              <div className="flex items-center gap-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {Array.from({ length: Math.min(8, queue.length) }).map((_, i) => {
                  const frameNum = i + 1;
                  const isNow = i === cursor % Math.min(8, queue.length);
                  return (
                    <span key={i} style={{ color: isNow ? 'var(--text-primary)' : undefined, fontWeight: isNow ? 700 : 400 }}>
                      {String(frameNum).padStart(2, '0')}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-3 font-mono text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
              <svg viewBox="0 0 80 20" className="w-16 h-4">
                <path d="M 2 3 C 14 14, 34 17, 78 18" fill="none" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              <span>EBBINGHAUS · {progressPct}% PROGRESS</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PARADIGM 12: NOTHING × DAYLIGHT LIVEPAPER (Dot-Matrix + 24-Dot Ring + Red Dot)
  // ============================================================================
  if (themeStyle === 'livepaper-dot') {
    const examDays = calcExamDays(examDate);
    const liveAccuracy = Object.keys(firstPassMap).length > 0
      ? Math.round((Object.values(firstPassMap).filter(Boolean).length * 100) / Object.keys(firstPassMap).length)
      : progressPct || 84;

    return (
      <div className="max-w-5xl mx-auto space-y-5 pb-12 livepaper-settle">
        {arenaHeaderBar}

        <div key={`${cursor}-${currentWord.id}`} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch livepaper-settle">
          {/* Left 8 Cols: Matte E-Ink LivePaper Study Module */}
          <div className="lg:col-span-8 astra-panel p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--surface-border)' }}>
              <DotMatrixText
                text={`${String(cursor + 1).padStart(2, '0')}/${String(queue.length).padStart(2, '0')}`}
                dotSize={2.6}
                gap={1.3}
              />
              <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                {unitName || meta.label}
              </span>
            </div>

            {statusBadgesRow}

            {/* Prompt Zone with Signature Nothing Circular Red-Dot Audio Trigger */}
            <div>
              {subMode === 'recognize' && (
                <div className="flex flex-wrap items-center justify-between gap-4 py-2">
                  <div className="space-y-1 min-w-0">
                    <h1
                      onClick={() => triggerSpeak(currentWord.word)}
                      className={`font-display font-bold tracking-tight cursor-pointer leading-tight ${
                        isPhraseEntry ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-[52px]'
                      }`}
                    >
                      {answered ? currentWord.syllables : currentWord.word}
                    </h1>
                    {activePhonetic && (
                      <div className="font-mono text-sm" style={{ color: 'var(--text-muted)' }}>
                        {activePhonetic}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerSpeak(currentWord.word)}
                    className="w-12 h-12 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0 transition-transform active:scale-95"
                    style={{
                      background: 'var(--brand)',
                      boxShadow: isSpeaking ? '0 0 0 6px var(--brand-soft)' : 'none',
                    }}
                    title={`${accentLabel}朗读 (Space)`}
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              )}

              {subMode === 'dictation' && (
                <div className="py-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 1.0)}
                      className="inline-flex items-center gap-2.5 px-5 py-3 rounded-full text-xs font-mono font-bold text-white cursor-pointer"
                      style={{
                        background: 'var(--brand)',
                        boxShadow: isSpeaking ? '0 0 0 6px var(--brand-soft)' : 'none',
                      }}
                    >
                      <Headphones className="w-4 h-4" />
                      <span>{isSpeaking ? 'PLAYING AUDIO...' : `PLAY AUDIO · ${isPhraseEntry ? 'TAB' : 'SPACE'}`}</span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 0.75)}
                      className="px-4 py-3 rounded-full text-xs font-mono font-bold border cursor-pointer"
                      style={{ borderColor: 'var(--surface-border-strong)', color: 'var(--text-primary)' }}
                    >
                      0.75× SLOW
                    </button>
                  </div>
                  {!meta.isTest && (
                    <div className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {activePhonetic ? `${activePhonetic} · ` : ''}
                      {lengthHintText}
                    </div>
                  )}
                  {showHintLetters && !answered && (
                    <div className="font-mono text-lg tracking-widest" style={{ color: 'var(--warning)' }}>
                      {maskedWordHint}
                    </div>
                  )}
                </div>
              )}

              {subMode === 'spelling' && (
                <div className="space-y-2 py-2">
                  {(currentWord.meanings.length > 0 ? currentWord.meanings.slice(0, 3) : [{ pos: '释义', def: currentWord.summary }]).map((m, i) => (
                    <div key={i} className="text-base font-bold">
                      <span className="font-mono text-xs mr-2" style={{ color: 'var(--brand)' }}>{m.pos}</span>
                      <span>{m.def}</span>
                    </div>
                  ))}
                  {showHintLetters && !answered && (
                    <div className="font-mono text-lg tracking-widest" style={{ color: 'var(--warning)' }}>
                      {maskedWordHint}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Tactile Matte E-Ink Choice Tiles */}
            {subMode === 'recognize' ? (
              <div className="space-y-2.5">
                {(currentWord.options || []).map((opt, idx) => {
                  const isCorrect = answered && opt.is_correct;
                  const isWrong = answered && selectedIdx === idx && !opt.is_correct;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                      className="w-full px-4 py-3.5 rounded-[16px] border text-left flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default transition-all"
                      style={{
                        background: isCorrect ? 'var(--text-primary)' : isWrong ? 'var(--brand)' : 'var(--surface-inset)',
                        color: isCorrect ? 'var(--paradigm-canvas)' : isWrong ? '#ffffff' : 'var(--text-primary)',
                        borderColor: isCorrect ? 'var(--text-primary)' : isWrong ? 'var(--brand)' : 'var(--surface-border)',
                        opacity: answered && !isCorrect && !isWrong ? 0.4 : 1,
                      }}
                    >
                      <span className="flex items-center gap-3 min-w-0 text-sm font-medium">
                        <span className="font-mono text-xs opacity-70 shrink-0">0{idx + 1}</span>
                        <span>{opt.text}</span>
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          background: isCorrect ? 'var(--brand)' : isWrong ? '#ffffff' : 'var(--surface-border)',
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            ) : (
              typingInteraction
            )}

            {preAnswerBar}

            {answered && (
              <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--surface-border)' }}>
                {scheduleBanner}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {currentWord.meanings.map((m, idx) => (
                    <div key={idx}>
                      <strong className="font-mono mr-1.5" style={{ color: 'var(--brand)' }}>{m.pos}</strong>
                      <span>{m.def}</span>
                    </div>
                  ))}
                </div>
                {currentWord.sentences[0] && (
                  <div className="flex items-start justify-between gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <div className="space-y-0.5">
                      <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{currentWord.sentences[0].en}</div>
                      <div>{currentWord.sentences[0].cn}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerSpeak(currentWord.sentences[0].en)}
                      className="font-mono text-[11px] underline cursor-pointer shrink-0"
                      style={{ color: 'var(--brand)' }}
                    >
                      朗读例句
                    </button>
                  </div>
                )}
                {noteInputRow}
                <div className="flex justify-end">{nextWordCta}</div>
              </div>
            )}
          </div>

          {/* Right 4 Cols: Modular Nothing Dot-Matrix Telemetry Widgets */}
          <aside className="lg:col-span-4 flex flex-col gap-5">
            {/* Widget 1: 24-Dot Circular Ebbinghaus Dial */}
            <div className="astra-panel p-6 flex flex-col items-center justify-between gap-4 text-center flex-1">
              <div className="w-full flex items-center justify-between font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <span>RETENTION DIAL</span>
                <span className="w-2 h-2 rounded-full" style={{ background: 'var(--brand)' }} />
              </div>
              <DotMatrixRing percent={liveAccuracy} size={140} dots={24} />
              <div className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                {currentWord.progress.stage_label || 'LIVEPAPER SRS'}
              </div>
            </div>

            {/* Widget 2: 5x7 Dot-Matrix Exam Countdown */}
            <div className="astra-panel p-6 flex flex-col items-center justify-center gap-3 text-center">
              <div className="font-mono text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                {examName || 'EXAM COUNTDOWN'}
              </div>
              <DotMatrixText text={`${examDays}D`} dotSize={4.2} gap={2} accentLast />
              <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                SESSION PROGRESS · {progressPct}%
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PARADIGM 13: ARKNIGHTS: ENDFIELD PROTOCOL (Clean-Room White × Monolith × Reticle Study)
  // ============================================================================
  if (themeStyle === 'endfield-protocol') {
    const examDays = calcExamDays(examDate);
    const totalAnswered = Object.keys(firstPassMap).length;
    const okCount = Object.values(firstPassMap).filter(Boolean).length;
    const errCount = totalAnswered - okCount;
    const liveAccuracy = totalAnswered > 0 ? Math.round((okCount * 100) / totalAnswered) : 90;
    const circ = 251.3;

    return (
      <div className="max-w-[1160px] mx-auto space-y-5 pb-12 ef-shutter">
        {arenaHeaderBar}

        <div
          key={`${cursor}-${currentWord.id}`}
          className="ef-scan-host ef-shutter border grid grid-cols-1 lg:grid-cols-12"
          style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--surface-card)' }}
        >
          {/* Top Full-Width Jet-Black Monolith Status Strip */}
          <div
            className="lg:col-span-12 px-6 py-3 flex flex-wrap items-center justify-between gap-3 font-mono text-xs"
            style={{ background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}
          >
            <div className="flex items-center gap-3">
              <span className="px-2 py-0.5 font-bold" style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}>
                <ScrambleText text={`ENTRY ${String(cursor + 1).padStart(2, '0')} / ${String(queue.length).padStart(2, '0')}`} triggerKey={currentWord.id} />
              </span>
              <span className="tracking-[0.14em] uppercase">{unitName || meta.label}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-10 h-2 ef-hazard-stripe ef-hazard-moving hidden sm:inline-block" />
              <span style={{ color: 'var(--ef-yellow)' }}>
                <ScrambleText text={`// ${currentWord.progress.stage_label || 'INITIAL SCAN'}`} triggerKey={currentWord.id} />
              </span>
            </div>
          </div>

          {/* LEFT 8 COLS: Clean-Room CAD Word & Targeting-Reticle Choices */}
          <div className="lg:col-span-8 p-6 sm:p-9 space-y-7 lg:border-r" style={{ borderColor: 'var(--surface-border-strong)' }}>
            {statusBadgesRow}

            {subMode === 'recognize' && (
              <div className="space-y-4">
                <h1
                  onClick={() => triggerSpeak(currentWord.word)}
                  className={`font-display font-bold tracking-[-0.025em] leading-[1.06] cursor-pointer select-none ${
                    isPhraseEntry ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-[64px]'
                  }`}
                >
                  {answered ? currentWord.syllables : currentWord.word}
                </h1>

                <div className="flex flex-wrap items-center gap-4 font-mono text-xs tracking-[0.1em]">
                  {activePhonetic && (
                    <span className="px-2.5 py-1 border" style={{ borderColor: 'var(--surface-divider)', color: 'var(--text-secondary)' }}>
                      {accent.toUpperCase()} {activePhonetic}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => triggerSpeak(currentWord.word)}
                    className={`ef-target-lock ef-cut inline-flex items-center gap-2.5 px-4 py-1.5 font-bold cursor-pointer ${
                      isSpeaking ? 'ef-speaking is-locked' : ''
                    }`}
                    style={{ background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}
                  >
                    <span className="tracking-[0.14em]">{isSpeaking ? 'TRANSMITTING' : `PLAY ${accent.toUpperCase()}`}</span>
                    <span className="flex items-end gap-[2px] h-3">
                      <span className="ef-wave-bar w-[2px] h-full" style={{ background: 'var(--ef-yellow)', animationDelay: '0ms' }} />
                      <span className="ef-wave-bar w-[2px] h-full" style={{ background: 'var(--ef-yellow)', animationDelay: '90ms' }} />
                      <span className="ef-wave-bar w-[2px] h-full" style={{ background: 'var(--ef-yellow)', animationDelay: '180ms' }} />
                    </span>
                  </button>
                </div>
              </div>
            )}

            {subMode === 'dictation' && (
              <div className="py-3 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onMouseDown={keepInputFocus}
                    onClick={() => triggerSpeak(currentWord.word, 1.0)}
                    className={`ef-target-lock ef-cut-both px-6 py-3 font-mono text-xs font-bold tracking-[0.18em] uppercase inline-flex items-center gap-2.5 cursor-pointer ${
                      isSpeaking ? 'ef-speaking is-locked' : ''
                    }`}
                    style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}
                  >
                    <Headphones className="w-4 h-4" />
                    <span>
                      {isSpeaking
                        ? `TRANSMITTING ${accent.toUpperCase()}...`
                        : `TRANSMIT ${accent.toUpperCase()} AUDIO (${isPhraseEntry ? 'Tab' : 'Space'})`}
                    </span>
                    <span className="flex items-end gap-[2px] h-3">
                      <span className="ef-wave-bar w-[2px] h-full" style={{ background: 'var(--ef-yellow-ink)', animationDelay: '0ms' }} />
                      <span className="ef-wave-bar w-[2px] h-full" style={{ background: 'var(--ef-yellow-ink)', animationDelay: '90ms' }} />
                      <span className="ef-wave-bar w-[2px] h-full" style={{ background: 'var(--ef-yellow-ink)', animationDelay: '180ms' }} />
                    </span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={keepInputFocus}
                    onClick={() => triggerSpeak(currentWord.word, 0.75)}
                    className="ef-target-lock ef-cut px-4 py-3 font-mono text-xs font-bold tracking-[0.14em] uppercase border cursor-pointer"
                    style={{
                      background: 'var(--ef-monolith)',
                      color: 'var(--ef-monolith-fg)',
                      borderColor: 'var(--surface-border-strong)',
                    }}
                    title="0.75× 慢速精听 (Shift+Tab)"
                  >
                    0.75× SLOW
                  </button>
                </div>
                {!meta.isTest && (
                  <div className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {activePhonetic ? `${activePhonetic} · ` : ''}
                    {lengthHintText}
                  </div>
                )}
                {showHintLetters && !answered && (
                  <div className="font-mono text-lg tracking-widest font-bold" style={{ color: 'var(--ef-yellow-text)' }}>
                    {maskedWordHint}
                  </div>
                )}
              </div>
            )}

            {subMode === 'spelling' && (
              <div className="space-y-2.5">
                <div className="font-mono text-xs tracking-[0.16em] font-bold" style={{ color: 'var(--ef-yellow-text)' }}>
                  // INPUT TARGET LEXICON
                </div>
                {(currentWord.meanings.length > 0 ? currentWord.meanings.slice(0, 3) : [{ pos: '释义', def: currentWord.summary }]).map((m, i) => (
                  <div key={i} className="text-base sm:text-lg font-medium">
                    <span className="font-mono text-xs font-bold mr-2.5 px-1.5 py-0.5" style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}>
                      {m.pos}
                    </span>
                    <span>{m.def}</span>
                  </div>
                ))}
                {showHintLetters && !answered && (
                  <div className="font-mono text-lg tracking-widest font-bold pt-1" style={{ color: 'var(--ef-yellow-text)' }}>
                    {maskedWordHint}
                  </div>
                )}
              </div>
            )}

            {/* Rigid Industrial Choice Blocks with 4-Corner Contracting Reticle on Hover */}
            {subMode === 'recognize' ? (
              <div className="space-y-2.5">
                {(currentWord.options || []).map((opt, idx) => {
                  const isCorrect = answered && opt.is_correct;
                  const isWrong = answered && selectedIdx === idx && !opt.is_correct;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                      className={`ef-target-lock ef-cut w-full px-4 py-3.5 border text-left flex items-center justify-between gap-4 cursor-pointer disabled:cursor-default ${
                        isCorrect || isWrong ? 'is-locked' : ''
                      }`}
                      style={{
                        borderColor: isCorrect ? 'var(--success)' : isWrong ? 'var(--danger)' : 'var(--surface-border-strong)',
                        background: isCorrect ? 'var(--success-soft)' : isWrong ? 'var(--danger-soft)' : 'var(--surface-inset)',
                        opacity: answered && !isCorrect && !isWrong ? 0.34 : 1,
                      }}
                    >
                      <span className="flex items-center gap-3.5 min-w-0">
                        <span
                          className="font-mono text-xs font-bold px-2 py-0.5 shrink-0"
                          style={{
                            background: isCorrect ? 'var(--success)' : isWrong ? 'var(--danger)' : 'var(--ef-monolith)',
                            color: isCorrect || isWrong ? '#ffffff' : 'var(--ef-yellow)',
                          }}
                        >
                          0{idx + 1}
                        </span>
                        <span className="text-sm sm:text-base font-medium leading-snug">{opt.text}</span>
                      </span>
                      <span
                        className="font-mono text-xs font-bold tracking-[0.14em] shrink-0"
                        style={{ color: isCorrect ? 'var(--success)' : isWrong ? 'var(--danger)' : 'var(--text-muted)' }}
                      >
                        {isCorrect ? 'VERIFIED' : isWrong ? 'RE-QUEUE' : 'LOCK →'}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              typingInteraction
            )}

            {preAnswerBar}

            {answered && (
              <div className="space-y-4 pt-3 border-t ef-shutter" style={{ borderColor: 'var(--surface-divider)' }}>
                {scheduleBanner}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {currentWord.meanings.map((m, idx) => (
                    <div key={idx}>
                      <span className="font-mono font-bold mr-2" style={{ color: 'var(--ef-yellow-text)' }}>{m.pos}</span>
                      <span>{m.def}</span>
                    </div>
                  ))}
                </div>
                {currentWord.sentences[0] && (
                  <div className="pl-4 border-l-2 flex items-start justify-between gap-3 text-xs" style={{ borderColor: 'var(--ef-monolith)' }}>
                    <div className="space-y-1">
                      <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{currentWord.sentences[0].en}</div>
                      <div style={{ color: 'var(--text-secondary)' }}>{currentWord.sentences[0].cn}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerSpeak(currentWord.sentences[0].en)}
                      className="font-mono text-[11px] font-bold underline cursor-pointer shrink-0"
                      style={{ color: 'var(--ef-yellow-text)' }}
                    >
                      PLAY EX.
                    </button>
                  </div>
                )}
                {noteInputRow}
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => void goNext()}
                    className="ef-target-lock ef-cut-both px-7 py-2.5 font-display text-xs font-bold tracking-[0.2em] uppercase inline-flex items-center gap-2 cursor-pointer"
                    style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}
                  >
                    <span>{cursor + 1 < queue.length ? 'NEXT ENTRY (ENTER)' : 'SESSION REPORT'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT 4 COLS: Monolithic Telemetry Side Bay with Live Radar Sweep */}
          <aside className="lg:col-span-4 p-6 flex flex-col justify-between gap-6" style={{ background: 'var(--surface-inset)' }}>
            <div
              className="relative overflow-hidden p-5 space-y-5"
              style={{ background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}
            >
              <div className="ef-radar-beam" />
              <div className="relative z-10 flex items-center justify-between font-mono text-xs tracking-[0.16em]" style={{ color: 'var(--ef-monolith-muted)' }}>
                <span>RETENTION</span>
                <span className="ef-signal-blink" style={{ color: 'var(--ef-yellow)' }}>● LIVE</span>
              </div>

              <div className="relative z-10 flex items-center gap-5">
                <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                  <svg width="96" height="96" viewBox="0 0 96 96">
                    <circle cx="48" cy="48" r="40" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="2.5" strokeDasharray="3 4" />
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      fill="none"
                      stroke="var(--ef-yellow)"
                      strokeWidth="3.2"
                      strokeDasharray={circ}
                      strokeDashoffset={circ * (1 - liveAccuracy / 100)}
                      transform="rotate(-90 48 48)"
                      style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                    />
                  </svg>
                  <span className="absolute font-display text-xl font-bold tabular-nums">
                    <AnimatedNumber value={liveAccuracy} suffix="%" durationMs={360} />
                  </span>
                </div>

                <div className="space-y-3 font-mono text-xs">
                  <div>
                    <div style={{ color: 'var(--ef-monolith-muted)' }}>VERIFIED</div>
                    <div className="font-display text-lg font-bold mt-0.5 tabular-nums" style={{ color: '#32d5a4' }}>
                      {okCount}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--ef-monolith-muted)' }}>RE-QUEUE</div>
                    <div className="font-display text-lg font-bold mt-0.5 tabular-nums" style={{ color: '#ff4d42' }}>
                      {errCount}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="border p-5 space-y-2" style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--surface-card)' }}>
              <div className="font-mono text-[11px] tracking-[0.16em]" style={{ color: 'var(--text-muted)' }}>
                {examName || 'TARGET DEADLINE'}
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-5xl font-bold leading-none tabular-nums">
                  <AnimatedNumber value={examDays} durationMs={480} />
                </span>
                <span className="px-2 py-0.5 font-mono text-xs font-bold" style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}>
                  DAYS
                </span>
              </div>
            </div>

            <div className="space-y-2 font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
              <div className="flex justify-between font-bold">
                <span>SESSION PROGRESS</span>
                <span style={{ color: 'var(--text-primary)' }}>{progressPct}%</span>
              </div>
              <div className="h-2 w-full ef-hatch-light border" style={{ borderColor: 'var(--surface-divider)' }}>
                <div className="h-full transition-all duration-300" style={{ width: `${Math.max(4, progressPct)}%`, background: 'var(--ef-monolith)' }} />
              </div>
              <div className="h-1.5 w-full ef-hazard-stripe opacity-85" />
            </div>
          </aside>
        </div>
      </div>
    );
  }


  return null;
};

export default StudyCuratedFamily;
