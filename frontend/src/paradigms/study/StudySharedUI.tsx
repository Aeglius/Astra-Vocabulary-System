import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Eye,
  GitBranch,
  RotateCcw,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { LexemeGraphCanvas } from '../../components/LexemeGraphCanvas';
import { COUNTDOWN_SECONDS, MODE_META, type StudyEngineState } from '../../hooks/useStudyEngine';
import type { AccentType, ThemeStyle } from '../../types';

const StudyGraphAccordion: React.FC<{ word: string; accent: AccentType; themeStyle: ThemeStyle }> = ({
  word,
  accent,
  themeStyle,
}) => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [word]);

  return (
    <div className="mt-2.5 text-left">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer border transition-colors"
        style={{
          background: open ? 'var(--brand)' : 'var(--surface-card)',
          color: open ? '#ffffff' : 'var(--brand)',
          borderColor: open ? 'var(--brand)' : 'var(--surface-border-strong)',
        }}
      >
        <GitBranch className="w-3.5 h-3.5" />
        <span>{open ? '收起词汇知识图谱' : `展开「${word}」词汇图谱（派生 · 近义 · 搭配 · 形近词）`}</span>
      </button>
      {open && (
        <div className="mt-2.5">
          <LexemeGraphCanvas mode="compact" initialWord={word} accent={accent} themeStyle={themeStyle} />
        </div>
      )}
    </div>
  );
};

export interface StudySharedParts {
  arenaHeaderBar: React.ReactNode;
  statusBadgesRow: React.ReactNode;
  typingInteraction: React.ReactNode;
  preAnswerBar: React.ReactNode;
  scheduleBanner: React.ReactNode;
  noteInputRow: React.ReactNode;
  nextWordCta: React.ReactNode;
}

export const StudyStatusGate: React.FC<{ engine: StudyEngineState }> = ({ engine }) => {
  const {
    props: { mode, bookId, unitName, onExit, onNextStep },
    meta,
    loading,
    initialTotal,
    finished,
    firstPassMap,
    sessionCoins,
    stepResult,
    requeuedCount,
    familiarWordsHit,
    wrongWordsHit,
    restartSession,
  } = engine;

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto astra-panel rounded-3xl p-12 text-center">
        <div className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin mx-auto mb-3" style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }} />
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>正在装载 Astra 沉浸学习舱...</p>
      </div>
    );
  }

  if (initialTotal === 0) {
    return (
      <div className="max-w-2xl mx-auto astra-panel rounded-3xl p-10 text-center space-y-4">
        <CheckCircle2 className="w-14 h-14 mx-auto" style={{ color: 'var(--success)' }} />
        <h3 className="text-xl font-extrabold">当前队列已全部清空！</h3>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {mode === 'ebbinghaus_review'
            ? '此刻没有到期的艾宾浩斯复习单词，去学习新单元或查看未来 7 天复习预报吧。'
            : mode === 'wrongbook_drill'
              ? '太棒了，你的个人错词本目前干干净净！'
              : '该单元暂无单词，请切换到其他单元。'}
        </p>
        <button type="button" onClick={() => onExit(false)} className="astra-btn astra-btn-primary px-6 py-2.5 text-sm">
          返回学习中心
        </button>
      </div>
    );
  }

  // Session Complete Summary Screen
  if (finished) {
    const firstRight = Object.values(firstPassMap).filter(Boolean).length;
    const score = Math.round((firstRight * 100) / Math.max(1, initialTotal));
    const passed = !meta.isTest || score >= 90;

    return (
      <div className="max-w-3xl mx-auto astra-panel astra-glass-shimmer rounded-3xl p-7 sm:p-10 space-y-6">
        <div className="text-center space-y-2">
          <div
            className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center"
            style={{ background: passed ? 'var(--success-soft)' : 'var(--warning-soft)' }}
          >
            <Award className="w-9 h-9" style={{ color: passed ? 'var(--success)' : 'var(--warning)' }} />
          </div>
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            {meta.label} {unitName ? `· ${unitName}` : ''}
          </div>
          <h2 className="text-3xl font-black">
            {meta.isTest ? (passed ? `闯关成功 · ${score} 分！` : `本次得分 ${score} 分（需 90 分过关）`) : `本轮学习完成 · 首次正确率 ${score}%`}
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            获得金币 +{sessionCoins + (stepResult?.bonus_coins || 0)} · 共攻克 {initialTotal} 个核心词
            {requeuedCount > 0 ? `（含 ${requeuedCount} 次错词本轮即时回炉强化）` : ''}
          </p>
        </div>

        {/* Ebbinghaus scheduling summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="astra-inset rounded-2xl p-4">
            <div className="text-xs font-bold flex items-center gap-1.5 mb-2" style={{ color: 'var(--success)' }}>
              <Sparkles className="w-4 h-4" />
              进入艾宾浩斯熟词曲线 (3~5天后巩固): {familiarWordsHit.length} 词
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {familiarWordsHit.length === 0 ? (
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>本次暂无新增熟词直通词条</span>
              ) : (
                familiarWordsHit.map((w) => (
                  <span key={w.id} className="text-xs px-2.5 py-0.5 rounded-full" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                    {w.word}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="astra-inset rounded-2xl p-4">
            <div className="text-xs font-bold flex items-center gap-1.5 mb-2" style={{ color: 'var(--danger)' }}>
              <AlertCircle className="w-4 h-4" />
              收入错词本 & 短期高频回炉: {wrongWordsHit.length} 词
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {wrongWordsHit.length === 0 ? (
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>全对零失误，表现惊艳！</span>
              ) : (
                wrongWordsHit.map((w) => (
                  <span key={w.id} className="text-xs px-2.5 py-0.5 rounded-full" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                    {w.word}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button type="button" onClick={() => onExit(true)} className="astra-btn astra-btn-secondary px-5 py-3 text-sm">
            <ArrowLeft className="w-4 h-4" />
            返回每日计划
          </button>
          <button
            type="button"
            onClick={restartSession}
            className="astra-btn astra-btn-secondary px-5 py-3 text-sm"
          >
            <RotateCcw className="w-4 h-4" />
            再刷一遍
          </button>
          {meta.next && onNextStep && unitName && (
            <button
              type="button"
              onClick={() => onNextStep(meta.next!, bookId, unitName)}
              className="astra-btn astra-btn-primary px-6 py-3 text-sm"
            >
              <span>进入下一步：{MODE_META[meta.next].label}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }


  return null;
};

export function buildStudySharedParts(engine: StudyEngineState): StudySharedParts {
  const {
    props: { mode, unitName, accent, themeStyle, onExit },
    meta,
    queue,
    cursor,
    subMode,
    setSubMode,
    answered,
    typedInput,
    setTypedInput,
    lastOutcome,
    scheduleToast,
    timeLeft,
    timerPaused,
    setTimerPaused,
    showHintLetters,
    setShowHintLetters,
    audioStatus,
    noteText,
    setNoteText,
    noteSaved,
    inputRef,
    currentItem,
    currentWord,
    activePhonetic,
    accentLabel,
    isPhraseEntry,
    isOkOutcome,
    spellingDiff,
    typedCleanLen,
    targetCleanLen,
    triggerSpeak,
    handleOutcome,
    goNext,
    handleTypingSubmit,
    handleSaveNote,
    keepInputFocus,
    skipMastered,
    setSkipMastered,
  } = engine;

  if (!currentWord) {
    return {
      arenaHeaderBar: null,
      statusBadgesRow: null,
      typingInteraction: null,
      preAnswerBar: null,
      scheduleBanner: null,
      noteInputRow: null,
      nextWordCta: null,
    };
  }

  const arenaHeaderBar = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <button type="button" onClick={() => onExit(false)} className="astra-btn astra-btn-secondary px-3.5 py-2 text-xs">
        <ArrowLeft className="w-4 h-4" />
        退出返回
      </button>

      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-bold px-3 py-1.5 rounded-full astra-pill">
          {meta.label} {unitName ? `· ${unitName}` : ''}
        </span>
        {(mode === 'ebbinghaus_review' || mode === 'wrongbook_drill') && (
          <div className="flex items-center gap-1 astra-inset rounded-xl p-1 text-[11px]">
            {(['recognize', 'dictation', 'spelling'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setSubMode(k)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${subMode === k ? 'astra-btn-primary' : ''}`}
                style={subMode !== k ? { color: 'var(--text-secondary)' } : undefined}
              >
                {k === 'recognize' ? '认词' : k === 'dictation' ? '听写' : '默写'}
              </button>
            ))}
          </div>
        )}
        {!meta.isTest && mode !== 'ebbinghaus_review' && mode !== 'wrongbook_drill' && (
          <button
            type="button"
            onClick={() => setSkipMastered((v) => !v)}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer border transition-colors ${
              skipMastered ? 'astra-btn-primary' : 'astra-inset'
            }`}
            style={!skipMastered ? { borderColor: 'var(--surface-border)', color: 'var(--text-secondary)' } : undefined}
            title="开启后将自动跳过跨词库已斩/已完全掌握的词条，专注新词"
          >
            {skipMastered ? '✓ 已跳过全局已掌握词' : '跳过全局已掌握词'}
          </button>
        )}
      </div>

      <div className="text-xs font-mono font-bold" style={{ color: 'var(--text-secondary)' }}>
        {String(cursor + 1).padStart(2, '0')} / {String(queue.length).padStart(2, '0')}
      </div>
    </div>
  );

  const statusBadgesRow = (
    <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
      <div className="flex items-center gap-2 flex-wrap">
        {currentItem?.isRequeued && (
          <span
            className="px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1"
            style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}
          >
            <RotateCcw className="w-3 h-3" />
            错词本轮即时回炉
          </span>
        )}
        {currentWord.progress.shared_from_other_book && (
          <span
            className="px-2.5 py-1 rounded-full font-semibold"
            style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
            title="该词已在其他词书中学习过，跨词库记忆已自动同步"
          >
            跨词库同步 · {currentWord.progress.stage_label}
          </span>
        )}
        {!currentWord.progress.shared_from_other_book && currentWord.progress.stage > 0 && (
          <span className="px-2.5 py-1 rounded-full astra-inset font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {currentWord.progress.stage_label}
          </span>
        )}
        {currentWord.progress.in_wrongbook && (
          <span
            className="px-2.5 py-1 rounded-full font-semibold"
            style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
          >
            错词本 · 错 {currentWord.progress.wrong_count} 次
          </span>
        )}
      </div>

      {!meta.isTest && !answered && (
        <button
          type="button"
          onClick={() => void handleOutcome('mastered', null)}
          className="astra-btn astra-btn-secondary px-3 py-1 text-[11px]"
          title="标记为完全掌握（快捷键 M），180天内不再打扰"
        >
          <Zap className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
          太简单 / 斩词
        </button>
      )}
    </div>
  );

  const typingInteraction = (
    <form onSubmit={handleTypingSubmit} className="max-w-lg mx-auto space-y-4">
      {audioStatus === 'blocked' && subMode === 'dictation' && (
        <button
          type="button"
          onMouseDown={keepInputFocus}
          onClick={() => triggerSpeak(currentWord.word, 1.0)}
          className="w-full rounded-xl px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer border"
          style={{ background: 'var(--warning-soft)', color: 'var(--warning)', borderColor: 'var(--warning)' }}
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>浏览器暂停了自动播放，点此播放读音或按 {isPhraseEntry ? 'Tab' : 'Space / Tab'} 重听</span>
        </button>
      )}

      <div className={answered && lastOutcome === 'wrong' ? 'astra-wrong-shake' : ''}>
        <input
          ref={inputRef}
          type="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          readOnly={answered}
          value={typedInput}
          onChange={(e) => {
            if (answered) return;
            const rawVal = e.target.value;
            // Fallback for Chinese IME / synthetic space injection on single-word entries
            if (!isPhraseEntry && rawVal.length === typedInput.length + 1 && /[\s\u3000]$/.test(rawVal)) {
              triggerSpeak(currentWord.word, 1.0);
              return;
            }
            setTypedInput(rawVal);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (answered) {
                e.preventDefault();
                e.stopPropagation();
                void goNext();
              } else {
                // Stop propagation so window keydown doesn't double-fire; form onSubmit handles check
                e.stopPropagation();
              }
              return;
            }
            const isSpace = e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';
            if (!answered && isSpace && (!isPhraseEntry || e.ctrlKey || e.metaKey)) {
              // Single-word entries: Space replays audio cleanly instead of typing a stray space!
              // Phrase entries: Space inserts word separator; Ctrl+Space or Tab replays audio!
              e.preventDefault();
              e.stopPropagation();
              triggerSpeak(currentWord.word, 1.0);
              return;
            }
            if (!answered && e.key === 'Tab') {
              e.preventDefault();
              e.stopPropagation();
              triggerSpeak(currentWord.word, e.shiftKey ? 0.75 : 1.0);
              return;
            }
            if (!answered && !meta.isTest && (e.altKey || e.ctrlKey) && e.key.toLowerCase() === 'h') {
              e.preventDefault();
              e.stopPropagation();
              setShowHintLetters(true);
            }
          }}
          placeholder={
            isPhraseEntry
              ? '输入完整英文词组后按 Enter 提交...'
              : '输入英文拼写后按 Enter 提交...'
          }
          className="w-full astra-inset rounded-2xl px-5 py-4 text-center font-mono text-2xl font-bold tracking-wider outline-none transition-colors"
          style={{
            color: answered
              ? isOkOutcome
                ? 'var(--success)'
                : 'var(--danger)'
              : 'var(--text-primary)',
            opacity: answered ? 0.92 : 1,
          }}
        />
      </div>

      {!answered && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            <button type="submit" className="astra-btn astra-btn-primary px-7 py-2.5 text-sm">
              提交拼写 (Enter)
            </button>
            {!meta.isTest && (
              <button
                type="button"
                onMouseDown={keepInputFocus}
                onClick={() => {
                  setShowHintLetters((v) => !v);
                  inputRef.current?.focus();
                }}
                className="astra-btn astra-btn-secondary px-4 py-2.5 text-xs"
              >
                {showHintLetters ? '隐藏字母提示' : '首尾字母提示'}
              </button>
            )}
          </div>
          <div className="flex items-center justify-center gap-3 flex-wrap text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
            <span>
              {!meta.isTest ? `已输入 ${typedCleanLen} / ${targetCleanLen} 字符` : `已输入 ${typedCleanLen} 字符`}
            </span>
            <span>·</span>
            <span>
              {isPhraseEntry
                ? 'Tab / Ctrl+Space 重听 · Shift+Tab 慢速 · Space 输入词间空格'
                : 'Space / Tab 重听 · Shift+Tab 0.75× 慢速'}
            </span>
          </div>
        </div>
      )}

      {/* Universal Post-Answer Word & Character-Diff Reveal (visible across ALL 12 themes, including Peek / 看答案!) */}
      {answered && (
        <div
          className="rounded-2xl border p-4 sm:p-5 space-y-3 text-left astra-enter"
          style={{
            background: 'var(--surface-inset)',
            borderColor: isOkOutcome ? 'var(--success)' : 'var(--brand)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="font-mono text-[11px] uppercase tracking-wider font-bold" style={{ color: isOkOutcome ? 'var(--success)' : 'var(--brand)' }}>
                {lastOutcome === 'peek'
                  ? '答案揭晓 · REVEALED SPELLING'
                  : lastOutcome === 'wrong'
                    ? '标准拼写对照 · CORRECT SPELLING'
                    : '拼写完全正确 · VERIFIED'}
              </div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  {currentWord.word}
                </span>
                {currentWord.syllables && currentWord.syllables !== currentWord.word && (
                  <span className="font-mono text-sm font-semibold" style={{ color: 'var(--brand)' }}>
                    {currentWord.syllables}
                  </span>
                )}
                {activePhonetic && (
                  <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {accentLabel} {activePhonetic}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => triggerSpeak(currentWord.word, 1.0)}
                className="astra-btn astra-btn-secondary px-3 py-1.5 text-xs"
                title={`重听${accentLabel} (1.0×)`}
              >
                <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                <span>重听</span>
              </button>
              <button
                type="button"
                onClick={() => triggerSpeak(currentWord.word, 0.75)}
                className="astra-btn astra-btn-secondary px-2.5 py-1.5 text-xs font-mono"
                title="0.75× 慢速精听"
              >
                0.75×
              </button>
            </div>
          </div>

          {spellingDiff && (
            <div className="pt-2.5 border-t space-y-1.5 font-mono text-sm" style={{ borderColor: 'var(--surface-border)' }}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-sans font-semibold shrink-0" style={{ color: 'var(--text-muted)' }}>
                  你的拼写：
                </span>
                <span className="tracking-wider">
                  {spellingDiff.typedTokens.map((t, idx) => (
                    <span
                      key={idx}
                      style={
                        t.kind === 'wrong'
                          ? {
                              color: 'var(--danger)',
                              background: 'var(--danger-soft)',
                              textDecoration: 'line-through',
                              padding: '0 2px',
                              borderRadius: '3px',
                              fontWeight: 700,
                            }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      {t.ch === ' ' ? '␣' : t.ch}
                    </span>
                  ))}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-sans font-semibold shrink-0" style={{ color: 'var(--text-muted)' }}>
                  标准对照：
                </span>
                <span className="tracking-wider">
                  {spellingDiff.targetTokens.map((t, idx) => (
                    <span
                      key={idx}
                      style={
                        t.kind === 'missing'
                          ? {
                              color: 'var(--brand)',
                              background: 'var(--brand-soft)',
                              textDecoration: 'underline',
                              padding: '0 2px',
                              borderRadius: '3px',
                              fontWeight: 800,
                            }
                          : { color: 'var(--success)', fontWeight: 700 }
                      }
                    >
                      {t.ch === ' ' ? '␣' : t.ch}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </form>
  );

  const preAnswerBar = !answered && (
    <div className="pt-5 flex items-center justify-between text-xs gap-2 flex-wrap">
      <div className="flex items-center gap-2">
        {subMode === 'recognize' ? (
          <button
            type="button"
            onClick={() => setTimerPaused((p) => !p)}
            className="inline-flex items-center gap-2 cursor-pointer font-semibold"
            style={{ color: timeLeft <= 2 ? 'var(--danger)' : 'var(--text-secondary)' }}
            title="点击暂停或恢复 5 秒倒计时"
          >
            <div className="relative w-10 h-10 flex items-center justify-center">
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15" fill="none" stroke="var(--surface-border)" strokeWidth="2.5" />
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke={timeLeft <= 2 ? 'var(--danger)' : 'var(--brand)'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={94.25}
                  strokeDashoffset={94.25 * (1 - timeLeft / COUNTDOWN_SECONDS)}
                  style={{ transition: 'stroke-dashoffset 0.9s linear' }}
                />
              </svg>
              <span className="absolute text-[11px] font-mono font-bold">
                {timerPaused ? '||' : `${timeLeft}s`}
              </span>
            </div>
          </button>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>拼写不区分大小写</span>
        )}
      </div>

      <button
        type="button"
        onClick={() => void handleOutcome('peek', null)}
        className="astra-btn astra-btn-secondary px-5 py-2 text-xs sm:text-sm"
      >
        <Eye className="w-4 h-4" />
        {subMode === 'recognize' ? '看答案 (H)' : '不会 / 看答案'}
      </button>

      <div className="font-mono" style={{ color: 'var(--text-muted)' }}>
        进度 {cursor}/{queue.length}
      </div>
    </div>
  );

  const scheduleBanner = answered && scheduleToast && (
    <div>
      <div
        key={`fb-${currentWord.id}-${lastOutcome}`}
        className={`relative rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold ${
          isOkOutcome ? 'astra-answer-pop' : 'astra-wrong-shake'
        }`}
        style={{
          background: isOkOutcome ? 'var(--success-soft)' : 'var(--danger-soft)',
          color: isOkOutcome ? 'var(--success)' : 'var(--danger)',
        }}
      >
        {isOkOutcome && (
          <span
            className="astra-float-reward absolute -top-3 right-4 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-sm"
            style={{ background: 'var(--success)', color: '#ffffff' }}
          >
            ✓ 记忆稳固
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          {isOkOutcome ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>
            {lastOutcome === 'timeout'
              ? '时间到！'
              : lastOutcome === 'peek'
                ? `正确答案：${currentWord.word} · 已查看答案 · `
                : lastOutcome === 'wrong'
                  ? `正确答案：${currentWord.word} · `
                  : ''}
            {scheduleToast.schedule_hint}
          </span>
        </span>
        <span className="opacity-85">{scheduleToast.stage_label}</span>
      </div>
      <StudyGraphAccordion word={currentWord.word} accent={accent} themeStyle={themeStyle} />
    </div>
  );

  const noteInputRow = (
    <div className="pt-2 border-t flex items-center gap-2" style={{ borderColor: 'var(--surface-border)' }}>
      <input
        type="text"
        value={noteText}
        onChange={(e) => setNoteText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            void handleSaveNote();
          }
        }}
        placeholder="写一句助记笔记（按 Enter 直接保存）..."
        className="flex-1 bg-transparent text-xs outline-none"
        style={{ color: 'var(--text-primary)' }}
      />
      <button
        type="button"
        onClick={handleSaveNote}
        className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
        style={{ color: noteSaved ? 'var(--success)' : 'var(--accent)' }}
      >
        {noteSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
        {noteSaved ? '已保存' : '存笔记'}
      </button>
    </div>
  );

  const nextWordCta = (
    <button type="button" onClick={() => void goNext()} className="astra-btn astra-btn-primary px-7 py-3 text-sm">
      <span>{cursor + 1 < queue.length ? '下一个单词 (Enter)' : '查看本轮结算'}</span>
      <ArrowRight className="w-4 h-4" />
    </button>
  );


  return {
    arenaHeaderBar,
    statusBadgesRow,
    typingInteraction,
    preAnswerBar,
    scheduleBanner,
    noteInputRow,
    nextWordCta,
  };
}
