import React from 'react';
import { Headphones } from 'lucide-react';
import type { StudyEngineState } from '../../hooks/useStudyEngine';
import type { StudySharedParts } from './StudySharedUI';

interface Props {
  engine: StudyEngineState;
  parts: StudySharedParts;
}

const StudyEditorialFamily: React.FC<Props> = ({ engine, parts }) => {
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
  void unitName;
  void examDate;
  void examName;
  void firstPassMap;

  // ============================================================================
  // PARADIGM 01: KINETIC EDITORIAL SPREAD (60/40 Magazine Spread + SVG Curve)
  // ============================================================================
  if (themeStyle === 'editorial') {
    const stageIdx = Math.min(6, currentWord.progress.stage || 0);
    const stageNodeX = [10, 68, 138, 200, 250, 285, 308][stageIdx] || 10;
    const stageNodeY = [22, 24, 20, 22, 18, 16, 14][stageIdx] || 22;

    return (
      <div className="max-w-5xl mx-auto space-y-5 pb-12 astra-enter">
        {arenaHeaderBar}
        <div className="ed-double-rule" />

        <div
          key={`${cursor}-${currentWord.id}`}
          className="astra-panel grid grid-cols-1 lg:grid-cols-12 overflow-hidden astra-enter"
        >
          {/* Left 7 Cols: Monumental Kinetic Word & Borderless Hairline Choices */}
          <div className="lg:col-span-7 p-6 sm:p-9 lg:border-r flex flex-col justify-between gap-6" style={{ borderColor: 'var(--surface-border)' }}>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs tracking-widest uppercase" style={{ color: 'var(--brand)' }}>
                  ENTRY NO. {String(cursor + 1).padStart(2, '0')} / {String(queue.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onMouseDown={keepInputFocus}
                  onClick={() => triggerSpeak(currentWord.word)}
                  className="font-mono text-xs px-3 py-1 border cursor-pointer transition-colors"
                  style={{
                    borderColor: 'var(--surface-border-strong)',
                    background: isSpeaking ? 'var(--brand)' : 'transparent',
                    color: isSpeaking ? '#fff' : 'var(--text-primary)',
                  }}
                >
                  {isSpeaking ? '● PLAYING AUDIO' : `▶ LISTEN · ${accent === 'us' ? 'US' : 'UK'} ${activePhonetic || ''}`}
                </button>
              </div>

              {statusBadgesRow}

              {subMode === 'recognize' && (
                <h1
                  onClick={() => triggerSpeak(currentWord.word)}
                  className={`font-display ed-kinetic-word font-bold leading-tight pt-2 cursor-pointer select-none ${
                    isPhraseEntry ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl leading-none'
                  }`}
                >
                  {answered ? currentWord.syllables : currentWord.word}
                </h1>
              )}

              {subMode === 'dictation' && (
                <div className="py-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 1.0)}
                      className="astra-btn astra-btn-primary px-5 py-3 text-xs font-mono"
                    >
                      <Headphones className="w-4 h-4" />
                      <span>{isSpeaking ? '正在播报发音...' : `点击重听${accentLabel} (${isPhraseEntry ? 'Tab' : 'Space'})`}</span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 0.75)}
                      className="astra-btn astra-btn-secondary px-4 py-3 text-xs font-mono"
                      title="0.75× 慢速精听 (Shift+Tab)"
                    >
                      0.75× 慢速
                    </button>
                  </div>
                  {!meta.isTest && (
                    <div className="font-mono text-sm" style={{ color: 'var(--brand)' }}>
                      {activePhonetic ? `音标：${activePhonetic} · ` : ''}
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
                  <div className="font-mono text-xs uppercase tracking-wider" style={{ color: 'var(--brand)' }}>
                    看释义 · 默写英文词条
                  </div>
                  {(currentWord.meanings.length > 0 ? currentWord.meanings.slice(0, 3) : [{ pos: '释义', def: currentWord.summary }]).map((m, i) => (
                    <div key={i} className="text-base font-bold">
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

            {/* Borderless Hairline Editorial Choices OR Typing */}
            {subMode === 'recognize' ? (
              <div className="border-b" style={{ borderColor: 'var(--surface-border)' }}>
                {(currentWord.options || []).map((opt, idx) => {
                  let mark: React.ReactNode = <span className="ed-arrow opacity-40 font-mono text-xs shrink-0">→</span>;
                  let rowStyle: React.CSSProperties = {};
                  if (answered) {
                    if (opt.is_correct) {
                      rowStyle = { background: 'var(--success-soft)' };
                      mark = <span className="font-mono text-xs font-bold shrink-0" style={{ color: 'var(--success)' }}>✓ 正确</span>;
                    } else if (selectedIdx === idx) {
                      rowStyle = { background: 'var(--danger-soft)' };
                      mark = <span className="font-mono text-xs font-bold shrink-0" style={{ color: 'var(--danger)' }}>✕ 错词</span>;
                    } else {
                      rowStyle = { opacity: 0.42 };
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                      className="ed-choice-row w-full py-4 px-2 flex items-center justify-between gap-3 text-left cursor-pointer disabled:cursor-default"
                      style={rowStyle}
                    >
                      <span className="flex items-baseline gap-4 min-w-0">
                        <span className="font-mono text-xs shrink-0" style={{ color: 'var(--text-muted)' }}>0{idx + 1}</span>
                        <span className="text-sm sm:text-base font-medium leading-snug">{opt.text}</span>
                      </span>
                      {mark}
                    </button>
                  );
                })}
              </div>
            ) : (
              typingInteraction
            )}

            {preAnswerBar}
            {answered && (
              <div className="space-y-3 pt-2">
                {scheduleBanner}
                <div className="flex justify-end">{nextWordCta}</div>
              </div>
            )}
          </div>

          {/* Right 5 Cols: Annotated Marginalia + Live SVG Ebbinghaus Curve */}
          <aside
            className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6 border-t lg:border-t-0"
            style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-inset)' }}
          >
            <div className="space-y-4">
              <div className="font-mono text-xs tracking-widest uppercase pb-2 border-b" style={{ borderColor: 'var(--surface-border)', color: 'var(--text-muted)' }}>
                MARGINALIA · {answered ? '多维释义批注' : '刊物栏注与曲线'}
              </div>

              {answered ? (
                <div className="space-y-4">
                  <ol className="space-y-2.5 text-sm">
                    {currentWord.meanings.map((m, idx) => (
                      <li key={idx} className="flex items-baseline gap-2.5">
                        <span className="font-display text-base font-bold shrink-0" style={{ color: 'var(--brand)' }}>
                          {['①', '②', '③', '④', '⑤'][idx] || `${idx + 1}.`}
                        </span>
                        <div>
                          <span className="font-mono text-xs mr-1.5" style={{ color: 'var(--text-muted)' }}>{m.pos}</span>
                          <span>{m.def}</span>
                        </div>
                      </li>
                    ))}
                  </ol>

                  {currentWord.sentences.length > 0 && (
                    <blockquote className="py-3.5 border-y space-y-1.5" style={{ borderColor: 'var(--surface-border)' }}>
                      <div className="font-display text-sm sm:text-base italic leading-relaxed">
                        “{currentWord.sentences[0].en}”
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        <span>— {currentWord.sentences[0].cn}</span>
                        <button
                          type="button"
                          onClick={() => triggerSpeak(currentWord.sentences[0].en)}
                          className="font-mono text-[11px] underline cursor-pointer shrink-0"
                          style={{ color: 'var(--brand)' }}
                        >
                          朗读例句
                        </button>
                      </div>
                    </blockquote>
                  )}
                  {noteInputRow}
                </div>
              ) : (
                <div className="space-y-3 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  <p>作答或点击「看答案 (H)」后，右侧栏注将自动展开该词条的完整三义解析、原刊语境例句及个人助记笔记。</p>
                  <div className="font-mono pt-1" style={{ color: 'var(--text-muted)' }}>
                    {subMode === 'recognize'
                      ? `SHORTCUTS: [1-4] 选义 · [Space] ${accentLabel} · [H] 详释 · [M] 斩词`
                      : `SHORTCUTS: [Enter] 提交/下一词 · [${isPhraseEntry ? 'Tab' : 'Space/Tab'}] ${accentLabel} · [Shift+Tab] 慢速`}
                  </div>
                </div>
              )}
            </div>

            {/* Hand-Plotted Inline SVG Ebbinghaus Curve */}
            <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--surface-border)' }}>
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span style={{ color: 'var(--text-muted)' }}>EBBINGHAUS CURVE</span>
                <span style={{ color: 'var(--brand)' }}>{currentWord.progress.stage_label || '首次遇见'}</span>
              </div>
              <svg viewBox="0 0 320 90" className="w-full h-20 overflow-visible">
                <line x1="0" y1="74" x2="320" y2="74" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
                <path d="M 10 22 Q 80 66, 175 72 T 310 74" fill="none" stroke="currentColor" strokeOpacity="0.24" strokeDasharray="4 4" strokeWidth="1.4" />
                <path
                  d="M 10 22 Q 42 46, 68 52 L 68 24 Q 108 42, 138 46 L 138 20 Q 174 34, 200 38 L 200 22 Q 256 28, 308 14"
                  fill="none"
                  stroke="var(--brand)"
                  strokeWidth="2.2"
                  className="ed-curve-draw"
                />
                <circle cx={stageNodeX} cy={stageNodeY} r="5" fill="var(--surface-bg)" stroke="var(--brand)" strokeWidth="2.5" />
                <text x="8" y="88" fontSize="11" fill="currentColor" opacity="0.6">D0</text>
                <text x="60" y="88" fontSize="11" fill="currentColor" opacity="0.6">D1</text>
                <text x="128" y="88" fontSize="11" fill="var(--brand)">D4 熟词</text>
                <text x="275" y="88" fontSize="11" fill="currentColor" opacity="0.6">D60+</text>
              </svg>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PARADIGM 05: ARCHITECTURAL GRID & 3-LAYER PHYSICAL INDEX CARD STACK
  // ============================================================================
  if (themeStyle === 'arch-deck') {
    return (
      <div className="max-w-4xl mx-auto space-y-5 pb-14 astra-enter">
        {arenaHeaderBar}

        {/* 3-Layer Physically Stacked Archival Index Card Deck (Fans out on hover!) */}
        <div className="ar-deck-wrap relative pt-11 pb-6 px-1 sm:px-4">
          {/* Card #3 (Deepest Deck Card) */}
          <div className="ar-stack-card ar-stack-back-2 absolute inset-x-8 top-4 bottom-2 pointer-events-none opacity-55" />

          {/* Card #2 (Next Word Peeking Out Cleanly Above Top Archival Tab — masked in dictation/spelling!) */}
          <div className="ar-stack-card ar-stack-back-1 absolute inset-x-4 top-0 bottom-5 pointer-events-none opacity-92 px-5 py-2 flex items-start justify-end gap-3">
            <span className="font-mono text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              {nextWordPreview
                ? subMode === 'recognize'
                  ? `NEXT IN DECK: ${nextWordPreview.word.toUpperCase()}`
                  : 'NEXT IN DECK: ••••••••'
                : 'FINAL CARD IN QUEUE'}
            </span>
            <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--brand)' }}>
              #{String(Math.min(queue.length, cursor + 2)).padStart(2, '0')}
            </span>
          </div>

          {/* Card #1 (Active Top Index Card with Physical Throw/Deal Animation) */}
          <div
            key={`${cursor}-${currentWord.id}`}
            className={`ar-stack-card ${isDealing ? 'is-dealing' : ''} relative z-10 p-6 sm:p-9 space-y-6 ar-stack-enter`}
          >
            {/* Archival Red Ledger Header Rule */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b-2" style={{ borderColor: 'var(--coral)' }}>
              <div className="flex items-center gap-3 font-mono text-xs">
                <span className="px-2 py-0.5 font-bold" style={{ background: 'var(--brand)', color: '#fff' }}>
                  CARD #{String(cursor + 1).padStart(2, '0')}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>{progressPct}% COMPLETE</span>
              </div>
              <button
                type="button"
                onMouseDown={keepInputFocus}
                onClick={() => triggerSpeak(currentWord.word)}
                className="font-mono text-xs px-3 py-1 border-[1.5px] font-bold cursor-pointer transition-colors"
                style={{
                  borderColor: 'var(--surface-border)',
                  background: isSpeaking ? 'var(--text-primary)' : 'transparent',
                  color: isSpeaking ? 'var(--paradigm-canvas)' : 'var(--text-primary)',
                }}
              >
                {isSpeaking ? '■ PLAYING' : `▶ ${accent === 'us' ? 'US' : 'UK'} AUDIO (${isPhraseEntry ? 'Tab' : 'Space'})`}
              </button>
            </div>

            {statusBadgesRow}

            {/* Prompt Zone */}
            <div>
              {subMode === 'recognize' && (
                <div className="space-y-1.5">
                  <h1
                    onClick={() => triggerSpeak(currentWord.word)}
                    className={`font-display font-black tracking-tight cursor-pointer ${
                      isPhraseEntry ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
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
              )}

              {subMode === 'dictation' && (
                <div className="py-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 1.0)}
                      className="astra-btn astra-btn-primary px-5 py-3 text-xs font-mono"
                    >
                      <Headphones className="w-4 h-4" />
                      <span>{isSpeaking ? 'PLAYING AUDIO...' : `PLAY DICTATION AUDIO (${isPhraseEntry ? 'Tab' : 'Space'})`}</span>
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
                    <div className="font-mono text-xs" style={{ color: 'var(--brand)' }}>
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
                <div className="space-y-2">
                  <div className="font-mono text-xs font-bold uppercase" style={{ color: 'var(--coral)' }}>
                    SPELLING RECALL · 看释义默写
                  </div>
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

            {/* Ruled Index Card Choices OR Typing */}
            {subMode === 'recognize' ? (
              <div className="divide-y border-y-[1.5px]" style={{ borderColor: 'var(--surface-border)' }}>
                {(currentWord.options || []).map((opt, idx) => {
                  let bg = 'transparent';
                  let fg = 'var(--text-primary)';
                  let flag = '□';
                  if (answered) {
                    if (opt.is_correct) {
                      bg = 'var(--brand)';
                      fg = '#ffffff';
                      flag = 'OK ✓';
                    } else if (selectedIdx === idx) {
                      bg = 'var(--coral)';
                      fg = '#ffffff';
                      flag = 'ERR ✕';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                      className="w-full py-3.5 px-3 text-left text-sm flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default transition-colors hover:bg-black/5"
                      style={{
                        background: bg,
                        color: fg,
                        opacity: answered && !opt.is_correct && selectedIdx !== idx ? 0.45 : 1,
                      }}
                    >
                      <span>
                        <strong className="font-mono mr-3">0{idx + 1}.</strong>
                        {opt.text}
                      </span>
                      <span className="font-mono text-xs font-bold shrink-0">{flag}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              typingInteraction
            )}

            {preAnswerBar}

            {answered && (
              <div className="space-y-4 pt-2">
                {scheduleBanner}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-4 border-[1.5px]" style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-inset)' }}>
                  {currentWord.meanings.map((m, idx) => (
                    <div key={idx} className="text-xs sm:text-sm">
                      <strong className="font-mono mr-1.5" style={{ color: 'var(--brand)' }}>{m.pos}</strong>
                      <span>{m.def}</span>
                    </div>
                  ))}
                  {currentWord.sentences.length > 0 && (
                    <div className="sm:col-span-2 pt-2 border-t text-xs flex items-center justify-between gap-2" style={{ borderColor: 'var(--surface-border)' }}>
                      <span>
                        <strong>EX.</strong> {currentWord.sentences[0].en} — {currentWord.sentences[0].cn}
                      </span>
                      <button
                        type="button"
                        onClick={() => triggerSpeak(currentWord.sentences[0].en)}
                        className="font-mono underline shrink-0 cursor-pointer"
                        style={{ color: 'var(--brand)' }}
                      >
                        朗读
                      </button>
                    </div>
                  )}
                  <div className="sm:col-span-2">{noteInputRow}</div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void goNext()}
                    className="astra-btn astra-btn-primary px-7 py-3 text-sm font-mono"
                  >
                    <span>{cursor + 1 < queue.length ? '发下一张实体卡 (Enter) →' : '查看本轮结算 →'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PARADIGM 06: TOKYO TDC EXHIBITION (Crop-Mark Sheet + Shoji Veil + Hanko Seal)
  // ============================================================================
  if (themeStyle === 'tokyo-tdc') {
    return (
      <div className="max-w-5xl mx-auto space-y-5 pb-12 astra-enter">
        {arenaHeaderBar}

        <div key={`${cursor}-${currentWord.id}`} className="astra-panel p-5 sm:p-7 space-y-5 astra-enter">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b font-mono text-xs" style={{ borderColor: 'var(--surface-border)' }}>
            <span style={{ color: 'var(--text-muted)' }}>
              TOKYO TDC SHEET · 第 {String(cursor + 1).padStart(2, '0')} 条目
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onMouseDown={keepInputFocus}
                onClick={() => triggerSpeak(currentWord.word)}
                className="underline underline-offset-4 cursor-pointer font-semibold"
                style={{ color: 'var(--brand)' }}
              >
                {isSpeaking ? '● 朗读中' : `▶ ${accentLabel} ${activePhonetic || ''}`}
              </button>
              {!meta.isTest && (
                <button
                  type="button"
                  onClick={() => {
                    if (!answered && !tdcVeilOpen) {
                      setTdcVeilOpen(true);
                    } else {
                      setTdcVeilOpen((v) => !v);
                    }
                  }}
                  className="px-2.5 py-1 border text-xs cursor-pointer"
                  style={{ borderColor: 'var(--surface-border-strong)' }}
                >
                  {tdcVeilOpen ? '合上宣纸遮幕' : '拉开宣纸遮幕'}
                </button>
              )}
            </div>
          </div>

          {statusBadgesRow}

          {/* Charged Negative Space (Ma) Focal Field with Crop Marks + Shoji Paper Veil */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            {/* Crop-Marked Focal Word Sheet */}
            <div
              className="md:col-span-7 tdc-crop p-6 flex flex-col justify-between gap-4 border"
              style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="tracking-widest" style={{ color: 'var(--text-muted)' }}>
                  {currentWord.unit_name || '词章条目'}
                </span>
                {answered ? (
                  <span className={`tdc-stamp ${isOkOutcome ? 'is-jade' : ''} px-2.5 py-0.5 text-xs font-bold`}>
                    {isOkOutcome ? '熟词印' : '错词记'}
                  </span>
                ) : (
                  <span className="font-mono" style={{ color: 'var(--text-muted)' }}>{progressPct}%</span>
                )}
              </div>

              {subMode === 'recognize' && (
                <h1
                  onClick={() => triggerSpeak(currentWord.word)}
                  className={`font-display font-bold tracking-tight cursor-pointer py-2 ${
                    isPhraseEntry ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
                  }`}
                >
                  {answered ? currentWord.syllables : currentWord.word}
                </h1>
              )}

              {subMode === 'dictation' && (
                <div className="py-3 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 1.0)}
                      className="astra-btn astra-btn-primary px-5 py-2.5 text-xs"
                    >
                      <Headphones className="w-4 h-4" />
                      <span>{isSpeaking ? '正在播报...' : `听音拼写 (${isPhraseEntry ? 'Tab' : 'Space'})`}</span>
                    </button>
                    <button
                      type="button"
                      onMouseDown={keepInputFocus}
                      onClick={() => triggerSpeak(currentWord.word, 0.75)}
                      className="astra-btn astra-btn-secondary px-3.5 py-2.5 text-xs font-mono"
                    >
                      0.75× 慢速
                    </button>
                  </div>
                  {!meta.isTest && (
                    <div className="font-mono text-xs" style={{ color: 'var(--brand)' }}>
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
                    <div key={i} className="text-sm sm:text-base font-bold">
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

              <div className="text-xs pt-3 border-t" style={{ borderColor: 'var(--surface-border)', color: 'var(--text-muted)' }}>
                {answered && currentWord.sentences[0]
                  ? `“${currentWord.sentences[0].en}”`
                  : subMode === 'recognize'
                    ? `轻点词条重听${accentLabel} · 按 1~4 快速辨义落印`
                    : `按 ${isPhraseEntry ? 'Tab' : 'Space / Tab'} 重听${accentLabel} · Enter 提交并进入下一词`}
              </div>
            </div>

            {/* Interactive Shoji Paper Veil (Self-Test Multi-Sense Sheet) */}
            <div
              className="md:col-span-5 relative overflow-hidden p-4 border flex flex-col justify-between gap-2.5 min-h-[155px]"
              style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
            >
              <div className="space-y-2.5">
                <div className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>多维释义 · 展卷</div>
                {currentWord.meanings.map((m, idx) => (
                  <div key={idx} className="text-xs flex items-baseline gap-2">
                    <span className="font-display font-bold shrink-0" style={{ color: 'var(--brand)' }}>
                      {['一', '二', '三', '四', '五'][idx] || `${idx + 1}`}
                    </span>
                    <span>
                      <strong className="font-mono mr-1">{m.pos}</strong>
                      {m.def}
                    </span>
                  </div>
                ))}
              </div>
              {currentWord.sentences[0] && (
                <div className="text-xs pt-2 border-t" style={{ borderColor: 'var(--surface-border)', color: 'var(--text-secondary)' }}>
                  {currentWord.sentences[0].cn}
                </div>
              )}

              {/* Sliding Translucent Shoji Veil */}
              <button
                type="button"
                disabled={meta.isTest && !answered}
                onClick={() => {
                  if (!answered && !meta.isTest) {
                    setTdcVeilOpen(true);
                  }
                }}
                className={`tdc-shoji-veil ${tdcVeilOpen || answered ? 'is-open' : ''} p-5 flex flex-col items-center justify-center gap-2 cursor-pointer text-center disabled:cursor-not-allowed`}
              >
                <span className="font-display text-sm font-bold tracking-[0.26em]">
                  {meta.isTest ? '闯关遮幕' : '掩义自测'}
                </span>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {meta.isTest ? '作答后自动滑开宣纸遮幕' : '轻触滑开宣纸遮幕，查看三义详解'}
                </span>
              </button>
            </div>
          </div>

          {/* Asymmetric Bottom Typographic Choice Grid OR Typing */}
          {subMode === 'recognize' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(currentWord.options || []).map((opt, idx) => {
                let borderCol = 'var(--surface-border)';
                let bg = 'transparent';
                let tag = `0${idx + 1}`;
                if (answered) {
                  if (opt.is_correct) {
                    borderCol = 'var(--success)';
                    bg = 'var(--success-soft)';
                    tag = `0${idx + 1} · 熟词印`;
                  } else if (selectedIdx === idx) {
                    borderCol = 'var(--brand)';
                    bg = 'var(--danger-soft)';
                    tag = `0${idx + 1} · 错词记`;
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                    className="p-4 text-left border cursor-pointer disabled:cursor-default transition-all space-y-1 hover:bg-black/[0.03]"
                    style={{
                      borderColor: borderCol,
                      background: bg,
                      opacity: answered && !opt.is_correct && selectedIdx !== idx ? 0.42 : 1,
                    }}
                  >
                    <div className="font-mono text-xs font-bold" style={{ color: answered && opt.is_correct ? 'var(--success)' : 'var(--brand)' }}>
                      {tag}
                    </div>
                    <div className="text-sm font-medium leading-snug">{opt.text}</div>
                  </button>
                );
              })}
            </div>
          ) : (
            typingInteraction
          )}

          {preAnswerBar}
          {answered && (
            <div className="space-y-3 pt-2">
              {scheduleBanner}
              {noteInputRow}
              <div className="flex justify-end">{nextWordCta}</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // PARADIGM 09: STUDIO DUMBAR BROADSIDE (Staggered Kinetic Syllable Poster Bands)
  // ============================================================================
  if (themeStyle === 'dumbar-poster') {
    return (
      <div className="max-w-5xl mx-auto space-y-5 pb-12 astra-enter">
        {arenaHeaderBar}

        <div key={`${cursor}-${currentWord.id}`} className="astra-panel grid grid-cols-1 lg:grid-cols-12 overflow-hidden astra-enter">
          {/* Left 7 Cols: Staggered Kinetic Syllable Poster Stage */}
          <div
            className={`lg:col-span-7 p-6 sm:p-9 lg:border-r flex flex-col justify-between gap-6 dm-poster ${isSpeaking ? 'dm-speaking' : ''}`}
            style={{ borderColor: 'var(--surface-border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-black px-2 py-0.5 uppercase" style={{ background: 'var(--brand)', color: '#fff' }}>
                SYLLABLE POSTER · {String(cursor + 1).padStart(2, '0')}/{String(queue.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onMouseDown={keepInputFocus}
                onClick={() => triggerSpeak(currentWord.word)}
                className="px-3.5 py-1.5 font-mono text-xs font-bold cursor-pointer"
                style={{ background: 'var(--dumbar-band-bg)', color: 'var(--dumbar-band-fg)' }}
              >
                {isSpeaking ? '● RHYTHM PLAYING...' : `▶ 韵律朗读 ${activePhonetic || ''}`}
              </button>
            </div>

            {statusBadgesRow}

            {subMode === 'recognize' ? (
              <div className="space-y-3 py-2 cursor-pointer" onClick={() => triggerSpeak(currentWord.word)}>
                <div className="font-mono text-[11px] uppercase" style={{ color: 'var(--text-muted)' }}>
                  HOVER OR SPEAK · 音节动态海报带（悬停或朗读触发反向律动）
                </div>
                {syllableBands.map((part, i) => {
                  const isAccentBand = syllableBands.length > 1 ? i === 1 : i === 0;
                  const indent =
                    i === 0 ? 'ml-0 mr-8' : i === 1 ? 'ml-8 mr-0' : i === 2 ? 'ml-3 mr-5' : 'ml-6 mr-2';
                  return (
                    <div
                      key={i}
                      className={`dm-syllable-band ${i % 2 === 0 ? 'dm-band-even' : 'dm-band-odd'} ${indent} px-5 py-3 flex items-baseline justify-between select-none`}
                      style={{
                        background: isAccentBand ? 'var(--brand)' : 'var(--dumbar-band-bg)',
                        color: isAccentBand ? '#ffffff' : 'var(--dumbar-band-fg)',
                      }}
                    >
                      <span className="font-display text-4xl sm:text-5xl font-black tracking-tighter leading-none">
                        {part}
                      </span>
                      <span className="font-mono text-xs opacity-75">SYL.0{i + 1}</span>
                    </div>
                  );
                })}
              </div>
            ) : subMode === 'dictation' ? (
              <div className="py-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onMouseDown={keepInputFocus}
                    onClick={() => triggerSpeak(currentWord.word, 1.0)}
                    className="px-6 py-4 font-mono text-sm font-black uppercase inline-flex items-center gap-3 cursor-pointer"
                    style={{ background: 'var(--brand)', color: '#fff' }}
                  >
                    <Headphones className="w-5 h-5" />
                    <span>{isSpeaking ? 'PLAYING TRACK...' : `PLAY AUDIO TRACK (${isPhraseEntry ? 'Tab' : 'Space'})`}</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={keepInputFocus}
                    onClick={() => triggerSpeak(currentWord.word, 0.75)}
                    className="px-4 py-4 font-mono text-xs font-black uppercase cursor-pointer"
                    style={{ background: 'var(--dumbar-band-bg)', color: 'var(--dumbar-band-fg)' }}
                  >
                    0.75× SLOW
                  </button>
                </div>
                {!meta.isTest && (
                  <div className="font-mono text-sm" style={{ color: 'var(--brand)' }}>
                    {activePhonetic ? `${activePhonetic} · ` : ''}
                    {lengthHintText}
                  </div>
                )}
                {showHintLetters && !answered && (
                  <div className="font-mono text-xl tracking-widest font-bold" style={{ color: 'var(--warning)' }}>
                    {maskedWordHint}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-4 space-y-3">
                <div className="font-mono text-xs font-black uppercase" style={{ color: 'var(--brand)' }}>
                  SPELLING POSTER · 看释义拼写
                </div>
                {(currentWord.meanings.length > 0 ? currentWord.meanings.slice(0, 3) : [{ pos: '释义', def: currentWord.summary }]).map((m, i) => (
                  <div key={i} className="text-lg font-extrabold">
                    <span className="font-mono text-xs mr-2" style={{ color: 'var(--brand)' }}>{m.pos}</span>
                    <span>{m.def}</span>
                  </div>
                ))}
                {showHintLetters && !answered && (
                  <div className="font-mono text-xl tracking-widest font-bold" style={{ color: 'var(--warning)' }}>
                    {maskedWordHint}
                  </div>
                )}
              </div>
            )}

            {/* Catalog Stamp Feedback */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t font-mono text-xs" style={{ borderColor: 'var(--surface-border)' }}>
              <span style={{ color: 'var(--text-muted)' }}>
                {answered && currentWord.sentences[0] ? currentWord.sentences[0].en : `${currentWord.unit_name || 'UNIT'} · ${progressPct}%`}
              </span>
              {answered && (
                <span
                  className="px-2.5 py-1 font-black uppercase"
                  style={{
                    background: isOkOutcome ? 'var(--dumbar-band-bg)' : 'var(--brand)',
                    color: isOkOutcome ? 'var(--dumbar-band-fg)' : '#fff',
                  }}
                >
                  {isOkOutcome ? 'CATALOGED · 熟词 ✓' : 'FLAGGED · 错词 ✕'}
                </span>
              )}
            </div>
          </div>

          {/* Right 5 Cols: Exhibition Choices, Senses & Next Action */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5 border-t lg:border-t-0" style={{ borderColor: 'var(--surface-border)' }}>
            {subMode === 'recognize' ? (
              <div className="space-y-2.5">
                <div className="font-mono text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  EXHIBITION RESPONSE · 辨义作答
                </div>
                {(currentWord.options || []).map((opt, idx) => {
                  const isCorrect = answered && opt.is_correct;
                  const isWrongSel = answered && selectedIdx === idx && !opt.is_correct;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                      className="w-full p-3.5 text-left text-xs sm:text-sm border transition-all cursor-pointer disabled:cursor-default flex items-center justify-between gap-3"
                      style={{
                        borderColor: isCorrect ? 'var(--success)' : isWrongSel ? 'var(--brand)' : 'var(--surface-border)',
                        background: isCorrect ? 'var(--dumbar-band-bg)' : isWrongSel ? 'var(--brand)' : 'transparent',
                        color: isCorrect ? 'var(--dumbar-band-fg)' : isWrongSel ? '#fff' : 'var(--text-primary)',
                        opacity: answered && !isCorrect && !isWrongSel ? 0.42 : 1,
                      }}
                    >
                      <span>
                        <strong className="font-mono mr-2">0{idx + 1}</strong>
                        {opt.text}
                      </span>
                      <span className="font-mono shrink-0">{isCorrect ? '✓' : isWrongSel ? '✕' : '↗'}</span>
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
                <div className="space-y-1.5 text-xs">
                  {currentWord.meanings.map((m, idx) => (
                    <div key={idx}>
                      <strong className="font-mono mr-1.5" style={{ color: 'var(--brand)' }}>{m.pos}</strong>
                      <span>{m.def}</span>
                    </div>
                  ))}
                </div>
                {noteInputRow}
                <div className="flex justify-end pt-1">{nextWordCta}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }


  return null;
};

export default StudyEditorialFamily;
