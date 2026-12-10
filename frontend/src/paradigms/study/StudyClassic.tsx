import React from 'react';
import { CheckCircle2, Headphones, Keyboard, Volume2, XCircle } from 'lucide-react';
import type { StudyEngineState } from '../../hooks/useStudyEngine';
import type { StudySharedParts } from './StudySharedUI';

interface Props {
  engine: StudyEngineState;
  parts: StudySharedParts;
}

const StudyClassic: React.FC<Props> = ({ engine, parts }) => {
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
  void themeStyle;
  void unitName;
  void examDate;
  void examName;
  void queue;
  void cursor;
  void isDealing;
  void tdcVeilOpen;
  void setTdcVeilOpen;
  void firstPassMap;
  void nextWordPreview;
  void isOkOutcome;
  void syllableBands;
  void goNext;

  // ============================================================================
  // CLASSIC 4 STYLES (Neumorphism, Liquid Glass, Flat, Geometric)
  // ============================================================================
  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-12">
      {arenaHeaderBar}

      {/* Main Stage Panel (v3 Atelier Zen Study Card) */}
      <div className="astra-panel astra-specular astra-glass-shimmer rounded-[32px] p-6 sm:p-10 relative overflow-hidden astra-enter">
        {/* Top Progress Bar */}
        <div className="absolute top-0 inset-x-0 h-1 bg-white/5">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, var(--accent), var(--accent-2))',
            }}
          />
        </div>

        <div className="mb-6">{statusBadgesRow}</div>

        {/* Prompt Zone */}
        <div className="text-center mb-8">
          {subMode === 'recognize' && (
            <>
              <h1
                className={`font-display font-extrabold tracking-[-0.03em] cursor-pointer hover:opacity-85 transition-opacity ${
                  isPhraseEntry ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-[56px]'
                }`}
                style={{ color: 'var(--text-primary)' }}
                onClick={() => triggerSpeak(currentWord.word)}
              >
                {answered ? currentWord.syllables : currentWord.word}
              </h1>
              <div className="mt-3.5 flex items-center justify-center gap-3">
                {activePhonetic && (
                  <span className="font-mono text-sm" style={{ color: 'var(--text-muted)' }}>
                    {activePhonetic}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => triggerSpeak(currentWord.word)}
                  className="astra-btn astra-btn-secondary rounded-full px-3.5 py-1.5 text-xs"
                >
                  <Volume2 className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                  {accent === 'us' ? '美音朗读' : '英音朗读'} (Space)
                </button>
              </div>
            </>
          )}

          {subMode === 'dictation' && (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onMouseDown={keepInputFocus}
                  onClick={() => triggerSpeak(currentWord.word, 1.0)}
                  className="w-20 h-20 rounded-3xl astra-btn-primary flex items-center justify-center shadow-xl cursor-pointer transition-transform active:scale-95"
                  style={isSpeaking ? { boxShadow: '0 0 0 8px var(--brand-soft)' } : undefined}
                  title={`点击重播${accentLabel} (${isPhraseEntry ? 'Tab' : 'Space'})`}
                >
                  <Headphones className="w-9 h-9 text-white" />
                </button>
                <button
                  type="button"
                  onMouseDown={keepInputFocus}
                  onClick={() => triggerSpeak(currentWord.word, 0.75)}
                  className="astra-btn astra-btn-secondary px-4 py-3 rounded-2xl text-xs font-mono font-bold"
                  title="0.75× 慢速精听 (Shift+Tab)"
                >
                  0.75× 慢速
                </button>
              </div>
              <div className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                听{accentLabel}并拼写（按 <kbd className="px-1.5 py-0.5 rounded astra-inset text-xs">{isPhraseEntry ? 'Tab' : 'Space / Tab'}</kbd> 重播 · <kbd className="px-1.5 py-0.5 rounded astra-inset text-xs">Shift+Tab</kbd> 慢速）
              </div>
              {!meta.isTest && (
                <div className="font-mono text-sm" style={{ color: 'var(--accent)' }}>
                  {activePhonetic ? `音标提示：${activePhonetic} · ` : ''}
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
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-2)' }}>
                <Keyboard className="w-3.5 h-3.5 inline mr-1" />
                看中文释义 · 默写英文单词
              </div>
              <div className="max-w-xl mx-auto space-y-1.5">
                {(currentWord.meanings.length > 0 ? currentWord.meanings.slice(0, 4) : [{ pos: '释义', def: currentWord.summary }]).map((m, i) => (
                  <div key={i} className="text-base sm:text-lg font-bold">
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-md mr-2" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                      {m.pos}
                    </span>
                    <span>{m.def}</span>
                  </div>
                ))}
              </div>
              {showHintLetters && !answered && (
                <div className="font-mono text-lg tracking-widest pt-1" style={{ color: 'var(--warning)' }}>
                  {maskedWordHint} ({currentWord.word.length} 字母)
                </div>
              )}
            </div>
          )}
        </div>

        {/* Interaction Zone: 4-Choice Options (Recognize) OR Typing Input */}
        {subMode === 'recognize' ? (
          <div className="space-y-3 max-w-xl mx-auto">
            {(currentWord.options || []).map((opt, idx) => {
              let choiceClass = 'astra-card astra-card-interactive';
              let borderStyle: React.CSSProperties = {};
              if (answered) {
                if (opt.is_correct) {
                  choiceClass = 'astra-card astra-choice-correct';
                } else if (selectedIdx === idx && !opt.is_correct) {
                  choiceClass = 'astra-card astra-choice-wrong';
                } else {
                  borderStyle = { opacity: 0.44 };
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  onClick={() => void handleOutcome(opt.is_correct ? 'correct' : 'wrong', idx)}
                  className={`w-full text-left ${choiceClass} rounded-2xl px-5 py-4 flex items-center gap-3.5 cursor-pointer disabled:cursor-default`}
                  style={borderStyle}
                >
                  <span
                    className="w-7 h-7 rounded-lg astra-inset flex items-center justify-center text-xs font-bold shrink-0"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-sm sm:text-base font-medium leading-snug flex-1">{opt.text}</span>
                  {answered && opt.is_correct && <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--success)' }} />}
                  {answered && selectedIdx === idx && !opt.is_correct && <XCircle className="w-5 h-5 shrink-0" style={{ color: 'var(--danger)' }} />}
                </button>
              );
            })}
          </div>
        ) : (
          typingInteraction
        )}

        {preAnswerBar}

        {/* Rich Multi-Sense Reveal & Ebbinghaus Schedule Panel AFTER answering */}
        {answered && (
          <div className="mt-7 pt-6 border-t space-y-4" style={{ borderColor: 'var(--surface-border)' }}>
            {scheduleBanner}

            <div className="astra-inset rounded-2xl p-5 space-y-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-3 flex-wrap">
                  <span className="text-2xl font-black" style={{ color: 'var(--accent)' }}>
                    {currentWord.syllables}
                  </span>
                  {currentWord.phonetic_us && (
                    <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                      美 {currentWord.phonetic_us}
                    </span>
                  )}
                  {currentWord.phonetic_uk && currentWord.phonetic_uk !== currentWord.phonetic_us && (
                    <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                      英 {currentWord.phonetic_uk}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => triggerSpeak(currentWord.word)}
                  className="astra-btn astra-btn-secondary px-3 py-1 text-xs"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  重听发音
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {currentWord.meanings.map((m, idx) => (
                  <div key={idx} className="text-sm flex items-start gap-2">
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md shrink-0 mt-0.5"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      {m.pos}
                    </span>
                    <span>{m.def}</span>
                  </div>
                ))}
              </div>

              {currentWord.sentences.length > 0 && (
                <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--surface-border)' }}>
                  {currentWord.sentences.slice(0, 1).map((s, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-3">
                      <div className="text-xs sm:text-sm space-y-0.5">
                        <div className="font-medium">{s.en}</div>
                        <div style={{ color: 'var(--text-secondary)' }}>{s.cn}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerSpeak(s.en)}
                        className="astra-btn astra-btn-secondary p-2 shrink-0"
                        title="朗读例句"
                      >
                        <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {noteInputRow}
            </div>

            <div className="flex justify-end">{nextWordCta}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudyClassic;
