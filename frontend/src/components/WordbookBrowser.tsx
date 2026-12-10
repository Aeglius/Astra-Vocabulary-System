import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GitBranch,
  Headphones,
  List,
  MessageSquareText,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { playChineseAudio, playEnglishAudio, prefetchUnitAudio, stopAudio } from '../lib/audio';
import type { AccentType, ThemeStyle, UnitSummary, WordItem, WordbookInfo } from '../types';
import { LexemeGraphCanvas } from './LexemeGraphCanvas';

interface Props {
  wordbooks: WordbookInfo[];
  initialBookId: string;
  initialUnit?: string;
  initialSearch?: string;
  initialOpenPlayer?: boolean;
  accent: AccentType;
  themeStyle?: ThemeStyle;
  onWrongbookChanged: () => void;
}

type BrowserTab = 'cards' | 'words' | 'sentences' | 'graph';
type PlayerMode = 'word' | 'word_sentence' | 'sentence';

export const WordbookBrowser: React.FC<Props> = ({
  wordbooks,
  initialBookId,
  initialUnit,
  initialSearch,
  initialOpenPlayer,
  accent,
  themeStyle = 'liquid-glass',
  onWrongbookChanged,
}) => {
  const [bookId, setBookId] = useState(initialBookId || wordbooks[0]?.id || 'gaokao-4600');
  const [units, setUnits] = useState<UnitSummary[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<string>(initialUnit || 'ALL');
  const [search, setSearch] = useState(initialSearch || '');
  const [tab, setTab] = useState<BrowserTab>('cards');
  const [graphSeedWord, setGraphSeedWord] = useState<string>('reflect');
  const [page, setPage] = useState(1);
  const pageSize = 40;
  const [total, setTotal] = useState(0);
  const [words, setWords] = useState<WordItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Self-test mask switches (honoring Screenshots 6 & 7!)
  const [hideWords, setHideWords] = useState(false);
  const [hideMeanings, setHideMeanings] = useState(false);
  const [hideSentEn, setHideSentEn] = useState(false);
  const [hideSentCn, setHideSentCn] = useState(false);
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>({});

  // Detail modal
  const [detailWord, setDetailWord] = useState<WordItem | null>(null);
  const [detailNote, setDetailNote] = useState('');

  // Audio Player Dock (词句播放机 / 单词播放机 / 例句播放机)
  const [playerOpen, setPlayerOpen] = useState(Boolean(initialOpenPlayer));
  const [isPlaying, setIsPlaying] = useState(false);
  const [playIndex, setPlayIndex] = useState(0);
  const [playerMode, setPlayerMode] = useState<PlayerMode>('word_sentence');
  const [playSpeed, setPlaySpeed] = useState(1.0);
  const [repeatTimes, setRepeatTimes] = useState(2);
  const [speakChinese, setSpeakChinese] = useState(false);
  const [playTick, setPlayTick] = useState(0);
  const playLoopAbort = useRef(false);
  const playIndexRef = useRef(0);

  useEffect(() => {
    playIndexRef.current = playIndex;
  }, [playIndex]);

  useEffect(() => {
    if (initialBookId) setBookId(initialBookId);
  }, [initialBookId]);

  useEffect(() => {
    if (initialUnit) setSelectedUnit(initialUnit);
  }, [initialUnit]);

  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearch(initialSearch);
      setPage(1);
    }
  }, [initialSearch]);

  useEffect(() => {
    setPlayIndex(0);
    setIsPlaying(false);
    stopAudio();
  }, [bookId, selectedUnit, search, page]);

  useEffect(() => {
    api.getUnits(bookId)
      .then((res) => setUnits(res.units || []))
      .catch(() => setUnits([]));
  }, [bookId]);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      api.getWords(bookId, {
        unit: selectedUnit,
        search,
        page,
        page_size: pageSize,
      })
        .then((res) => {
          const list = res.words || [];
          setWords(list);
          setTotal(res.total || 0);
          prefetchUnitAudio(
            list.slice(0, 15).map((x) => x.word),
            accent
          );
        })
        .catch(() => {
          setWords([]);
          setTotal(0);
        })
        .finally(() => setLoading(false));
    }, 150);
    return () => clearTimeout(t);
  }, [bookId, selectedUnit, search, page]);

  // Continuous Player loop
  useEffect(() => {
    if (!isPlaying || words.length === 0) {
      playLoopAbort.current = true;
      stopAudio();
      return;
    }
    playLoopAbort.current = false;
    let alive = true;

    const run = async () => {
      let idx = Math.min(playIndexRef.current, Math.max(0, words.length - 1));
      while (alive && !playLoopAbort.current && idx < words.length) {
        setPlayIndex(idx);
        const w = words[idx];
        if (!w) break;
        if (playerMode === 'word' || playerMode === 'word_sentence') {
          for (let r = 0; r < repeatTimes && alive && !playLoopAbort.current; r++) {
            await playEnglishAudio(w.word, accent, playSpeed);
            await new Promise((res) => setTimeout(res, 450));
          }
          if (speakChinese && alive && !playLoopAbort.current) {
            await playChineseAudio(w.summary, 1.05);
            await new Promise((res) => setTimeout(res, 400));
          }
        }
        if ((playerMode === 'word_sentence' || playerMode === 'sentence') && w.sentences[0] && alive && !playLoopAbort.current) {
          await playEnglishAudio(w.sentences[0].en, accent, playSpeed);
          await new Promise((res) => setTimeout(res, 600));
        }
        await new Promise((res) => setTimeout(res, 550));
        idx++;
      }
      if (alive) setIsPlaying(false);
    };
    void run();

    return () => {
      alive = false;
      playLoopAbort.current = true;
      stopAudio();
    };
  }, [isPlaying, playTick, playerMode, playSpeed, repeatTimes, speakChinese, accent, words]);

  const toggleRevealCell = (key: string) => {
    setRevealedCells((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleWrongbook = async (word: WordItem) => {
    try {
      const res = await api.toggleWrongbook(word.id);
      setWords((prev) =>
        prev.map((w) =>
          w.id === word.id ? { ...w, progress: { ...w.progress, in_wrongbook: res.in_wrongbook } } : w
        )
      );
      if (detailWord?.id === word.id) {
        setDetailWord({ ...detailWord, progress: { ...detailWord.progress, in_wrongbook: res.in_wrongbook } });
      }
      onWrongbookChanged();
    } catch {
      // ignore
    }
  };

  const highlightTarget = (sentence: string, target: string) => {
    if (!target) return sentence;
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = sentence.split(new RegExp(`(\\b${escaped}[a-z]*\\b)`, 'gi'));
    return parts.map((part, i) =>
      i % 2 === 1 ? (
        <span key={i} className="font-bold underline decoration-2 underline-offset-4" style={{ color: 'var(--accent)' }}>
          {part}
        </span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentBook = wordbooks.find((b) => b.id === bookId);

  return (
    <div className="space-y-5 pb-28">
      {/* Header & Toolbar (v3 Atelier Edition) */}
      <section className="astra-panel astra-specular astra-glass-shimmer rounded-[28px] p-5 sm:p-6 space-y-4 astra-enter">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              Astra 词句初学 · 音节拆分 & 多义精解
            </div>
            <h2 className="text-xl font-extrabold mt-0.5 flex items-center gap-2 flex-wrap">
              <span>{currentBook?.name || '词句本'}</span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full astra-inset" style={{ color: 'var(--text-secondary)' }}>
                共 {total.toLocaleString()} 词
              </span>
            </h2>
          </div>

          {/* Four view tabs (单词卡片 / 单词浏览 / 例句浏览 / 知识图谱) */}
          <div className="flex flex-wrap items-center gap-1.5 astra-inset rounded-2xl p-1.5">
            {[
              { id: 'cards' as BrowserTab, label: '单词卡片', icon: <BookOpen className="w-3.5 h-3.5" /> },
              { id: 'words' as BrowserTab, label: '单词浏览', icon: <List className="w-3.5 h-3.5" /> },
              { id: 'sentences' as BrowserTab, label: '例句浏览', icon: <MessageSquareText className="w-3.5 h-3.5" /> },
              { id: 'graph' as BrowserTab, label: '知识图谱', icon: <GitBranch className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === 'graph' && words[0] && !search.trim()) {
                    setGraphSeedWord((prev) => prev || words[0].word);
                  } else if (t.id === 'graph' && search.trim()) {
                    setGraphSeedWord(search.trim());
                  }
                  setTab(t.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                  tab === t.id ? 'astra-btn-primary' : ''
                }`}
                style={tab !== t.id ? { color: 'var(--text-secondary)' } : undefined}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Filter bar: Book + Unit Dropdown + Search + Audio Player trigger (hidden in global graph tab) */}
        {tab !== 'graph' && (
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={bookId}
            onChange={(e) => {
              setBookId(e.target.value);
              setSelectedUnit('ALL');
              setPage(1);
            }}
            className="astra-inset rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold outline-none max-w-[230px]"
            style={{ color: 'var(--text-primary)' }}
          >
            {Array.from(new Set(wordbooks.map((b) => b.category))).map((cat) => (
              <optgroup key={cat} label={cat} style={{ background: 'var(--dropdown-bg)', color: 'var(--text-muted)' }}>
                {wordbooks
                  .filter((b) => b.category === cat)
                  .map((b) => (
                    <option key={b.id} value={b.id} style={{ background: 'var(--dropdown-bg)', color: 'var(--text-primary)' }}>
                      {b.name} ({b.total_words.toLocaleString()})
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>

          <select
            value={selectedUnit}
            onChange={(e) => {
              setSelectedUnit(e.target.value);
              setPage(1);
            }}
            className="astra-inset rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold outline-none min-w-[165px]"
            style={{ color: 'var(--text-primary)' }}
          >
            <option value="ALL" style={{ background: 'var(--dropdown-bg)' }}>
              全部单元 ({currentBook?.total_words || total})
            </option>
            {units.map((u) => (
              <option key={u.unit_name} value={u.unit_name} style={{ background: 'var(--dropdown-bg)' }}>
                {u.unit_name} ({u.word_count})
              </option>
            ))}
          </select>

          <div className="flex-1 min-w-[210px] astra-inset rounded-xl px-3.5 py-2 flex items-center gap-2">
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="搜索英文单词或中文释义..."
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} className="cursor-pointer opacity-60 hover:opacity-100">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (!playerOpen) {
                setPlayerMode(tab === 'sentences' ? 'sentence' : tab === 'words' ? 'word' : 'word_sentence');
                setPlayerOpen(true);
              } else {
                setIsPlaying(false);
                setPlayerOpen(false);
              }
            }}
            className={`astra-btn px-4 py-2.5 text-xs sm:text-sm ${playerOpen ? 'astra-btn-secondary' : 'astra-btn-primary'}`}
          >
            <Headphones className="w-4 h-4" />
            <span>
              {playerOpen
                ? '收起播放机'
                : tab === 'sentences'
                  ? '例句播放机'
                  : tab === 'words'
                    ? '单词播放机'
                    : '词句播放机'}
            </span>
          </button>
        </div>
        )}
      </section>

      {/* Content Area */}
      {tab === 'graph' ? (
        <LexemeGraphCanvas
          mode="explorer"
          initialWord={graphSeedWord}
          accent={accent}
          themeStyle={themeStyle}
          onJumpToWordbook={(w) => {
            setSearch(w);
            setSelectedUnit('ALL');
            setPage(1);
            setTab('cards');
          }}
        />
      ) : loading ? (
        <div className="astra-panel rounded-3xl p-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          正在检索词条...
        </div>
      ) : words.length === 0 ? (
        <div className="astra-panel rounded-3xl p-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          没有找到匹配的词条，试试更换关键词或单元筛选。
        </div>
      ) : (
        <>
          {/* TAB 1: Word Cards (Reimagining Screenshot 3 with >=3 meanings!) */}
          {tab === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {words.map((w, idx) => {
                const globalNo = (page - 1) * pageSize + idx + 1;
                const phon = accent === 'uk' ? w.phonetic_uk || w.phonetic_us : w.phonetic_us || w.phonetic_uk;
                const isActivePlaying = isPlaying && playIndex === idx;

                return (
                  <article
                    key={w.id}
                    className="astra-card astra-card-interactive astra-specular rounded-[24px] p-5 flex flex-col justify-between gap-3"
                    style={isActivePlaying ? { boxShadow: '0 0 0 2px var(--brand), var(--surface-shadow)' } : undefined}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
                        <span>{globalNo}/{total}</span>
                        <div className="flex items-center gap-2 flex-wrap">
                          {w.progress.shared_from_other_book && (
                            <span
                              className="px-2 py-0.5 rounded-md font-semibold text-[10px]"
                              style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
                              title="该词已在其他词书中学习过，跨词库记忆已同步"
                            >
                              跨词库同步 · {w.progress.stage_label}
                            </span>
                          )}
                          {!w.progress.shared_from_other_book && w.progress.status === 'mastered' && (
                            <span
                              className="px-2 py-0.5 rounded-md font-semibold text-[10px]"
                              style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
                            >
                              已掌握
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-md astra-inset font-semibold">{w.unit_name}</span>
                          <button
                            type="button"
                            onClick={() => void handleToggleWrongbook(w)}
                            className="cursor-pointer p-1 rounded-lg hover:bg-white/10"
                            title={w.progress.in_wrongbook ? '已加入错词本（点击移出）' : '加入个人错词本'}
                          >
                            <AlertTriangle
                              className="w-3.5 h-3.5"
                              style={{ color: w.progress.in_wrongbook ? 'var(--danger)' : 'var(--text-muted)' }}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Word with syllable dots + phonetic + speaker */}
                      <div className="flex items-baseline flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailWord(w);
                            setDetailNote(w.progress.note || '');
                          }}
                          className="text-2xl font-extrabold tracking-tight hover:underline cursor-pointer text-left"
                          style={{ color: 'var(--accent)' }}
                        >
                          {w.syllables}
                        </button>
                        {phon && (
                          <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {phon}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void playEnglishAudio(w.word, accent)}
                          className="p-1.5 rounded-lg astra-inset cursor-pointer hover:scale-105 transition-transform"
                          title="点击朗读单词"
                        >
                          <Volume2 className="w-4 h-4" style={{ color: 'var(--success)' }} />
                        </button>
                      </div>

                      {/* Multi-sense Meanings (showing up to 4 crisp senses on card) */}
                      <div className="mt-3 space-y-1">
                        {(w.meanings.length > 0 ? w.meanings.slice(0, 4) : [{ pos: '释义', def: w.summary }]).map((m, mi) => (
                          <div key={mi} className="text-xs sm:text-sm flex items-start gap-1.5">
                            <span
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 mt-0.5"
                              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              {m.pos}
                            </span>
                            <span className="leading-snug">{m.def}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Example Sentence */}
                    {w.sentences[0] && (
                      <div
                        className="pt-3 mt-1 border-t flex items-start justify-between gap-2 text-xs"
                        style={{ borderColor: 'var(--surface-border)' }}
                      >
                        <div className="space-y-0.5">
                          <div className="leading-relaxed">
                            <span
                              className="inline-block text-[10px] font-bold px-1.5 py-0.2 rounded mr-1.5"
                              style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}
                            >
                              例
                            </span>
                            {highlightTarget(w.sentences[0].en, w.word)}
                          </div>
                          <div style={{ color: 'var(--text-secondary)' }}>{w.sentences[0].cn}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void playEnglishAudio(w.sentences[0].en, accent)}
                          className="p-1.5 rounded-lg astra-inset shrink-0 cursor-pointer"
                          title="朗读例句"
                        >
                          <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* TAB 2: Words Table View with Conceal Self-Test Toggles (Reimagining Screenshot 6!) */}
          {tab === 'words' && (
            <div className="astra-panel rounded-3xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b text-xs font-bold" style={{ borderColor: 'var(--surface-border)', background: 'var(--accent-soft)' }}>
                      <th className="py-3.5 px-4 w-16">序号</th>
                      <th className="py-3.5 px-4 w-44">音标 (点击听音)</th>
                      <th className="py-3.5 px-4">
                        <div className="flex items-center justify-between gap-2">
                          <span>单词</span>
                          <button
                            type="button"
                            onClick={() => {
                              setHideWords((v) => !v);
                              setRevealedCells({});
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] astra-btn-secondary cursor-pointer"
                          >
                            {hideWords ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            {hideWords ? '全部显示' : '全部遮挡'}
                          </button>
                        </div>
                      </th>
                      <th className="py-3.5 px-4">
                        <div className="flex items-center justify-between gap-2">
                          <span>词义 (多义精解)</span>
                          <button
                            type="button"
                            onClick={() => {
                              setHideMeanings((v) => !v);
                              setRevealedCells({});
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] astra-btn-secondary cursor-pointer"
                          >
                            {hideMeanings ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            {hideMeanings ? '全部显示' : '全部遮挡'}
                          </button>
                        </div>
                      </th>
                      <th className="py-3.5 px-4 w-16 text-center">错词</th>
                    </tr>
                  </thead>
                  <tbody>
                    {words.map((w, idx) => {
                      const globalNo = (page - 1) * pageSize + idx + 1;
                      const phon = accent === 'uk' ? w.phonetic_uk || w.phonetic_us : w.phonetic_us || w.phonetic_uk;
                      const maskW = hideWords && !revealedCells[`w-${w.id}`];
                      const maskM = hideMeanings && !revealedCells[`m-${w.id}`];

                      return (
                        <tr
                          key={w.id}
                          className="border-b last:border-b-0 hover:bg-white/5 transition-colors text-sm"
                          style={{ borderColor: 'var(--surface-border)' }}
                        >
                          <td className="py-3 px-4 font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                            {globalNo}
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => void playEnglishAudio(w.word, accent)}
                              className="inline-flex items-center gap-1.5 font-mono text-xs cursor-pointer hover:underline"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--success)' }} />
                              <span>{phon || '[发音]'}</span>
                            </button>
                          </td>
                          <td
                            className="py-3 px-4 font-bold"
                            onClick={() => maskW && toggleRevealCell(`w-${w.id}`)}
                          >
                            <span
                              className={maskW ? 'astra-masked' : 'cursor-pointer hover:underline'}
                              style={{ color: 'var(--accent)' }}
                              onClick={() => {
                                if (!maskW) {
                                  setDetailWord(w);
                                  setDetailNote(w.progress.note || '');
                                }
                              }}
                            >
                              {w.syllables}
                            </span>
                            {w.progress.shared_from_other_book && (
                              <span
                                className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold align-middle"
                                style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
                              >
                                跨词库
                              </span>
                            )}
                          </td>
                          <td
                            className="py-3 px-4 text-xs sm:text-sm"
                            onClick={() => hideMeanings && toggleRevealCell(`m-${w.id}`)}
                          >
                            <div className={maskM ? 'astra-masked' : ''}>
                              {w.summary}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => void handleToggleWrongbook(w)}
                              className="p-1.5 rounded-lg cursor-pointer hover:bg-white/10"
                            >
                              <AlertTriangle
                                className="w-4 h-4 mx-auto"
                                style={{ color: w.progress.in_wrongbook ? 'var(--danger)' : 'var(--text-muted)' }}
                              />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Sentences Table View with Conceal Self-Test Toggles (Reimagining Screenshot 7!) */}
          {tab === 'sentences' && (
            <div className="astra-panel rounded-3xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b text-xs font-bold" style={{ borderColor: 'var(--surface-border)', background: 'var(--accent-soft)' }}>
                      <th className="py-3.5 px-4 w-16">序号</th>
                      <th className="py-3.5 px-4 w-32">句子读音</th>
                      <th className="py-3.5 px-4">
                        <div className="flex items-center justify-between gap-2">
                          <span>句子英文</span>
                          <button
                            type="button"
                            onClick={() => {
                              setHideSentEn((v) => !v);
                              setRevealedCells({});
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] astra-btn-secondary cursor-pointer"
                          >
                            {hideSentEn ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            {hideSentEn ? '全部显示' : '全部遮挡'}
                          </button>
                        </div>
                      </th>
                      <th className="py-3.5 px-4">
                        <div className="flex items-center justify-between gap-2">
                          <span>句子中文</span>
                          <button
                            type="button"
                            onClick={() => {
                              setHideSentCn((v) => !v);
                              setRevealedCells({});
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] astra-btn-secondary cursor-pointer"
                          >
                            {hideSentCn ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            {hideSentCn ? '全部显示' : '全部遮挡'}
                          </button>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {words
                      .filter((w) => w.sentences.length > 0)
                      .map((w, idx) => {
                        const s = w.sentences[0];
                        const maskEn = hideSentEn && !revealedCells[`se-${w.id}`];
                        const maskCn = hideSentCn && !revealedCells[`sc-${w.id}`];
                        return (
                          <tr
                            key={w.id}
                            className="border-b last:border-b-0 hover:bg-white/5 transition-colors text-sm"
                            style={{ borderColor: 'var(--surface-border)' }}
                          >
                            <td className="py-3.5 px-4 font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                              {(page - 1) * pageSize + idx + 1}
                            </td>
                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                onClick={() => void playEnglishAudio(s.en, accent)}
                                className="astra-btn astra-btn-secondary px-3 py-1.5 text-xs"
                              >
                                <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
                                听读音
                              </button>
                            </td>
                            <td
                              className="py-3.5 px-4 leading-relaxed"
                              onClick={() => hideSentEn && toggleRevealCell(`se-${w.id}`)}
                            >
                              <div className={maskEn ? 'astra-masked' : ''}>{highlightTarget(s.en, w.word)}</div>
                            </td>
                            <td
                              className="py-3.5 px-4 text-xs sm:text-sm"
                              style={{ color: 'var(--text-secondary)' }}
                              onClick={() => hideSentCn && toggleRevealCell(`sc-${w.id}`)}
                            >
                              <div className={maskCn ? 'astra-masked' : ''}>{s.cn}</div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="astra-btn astra-btn-secondary px-3.5 py-2 text-xs"
              >
                <ChevronLeft className="w-4 h-4" />
                上一页
              </button>
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                第 {page} / {totalPages} 页
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="astra-btn astra-btn-secondary px-3.5 py-2 text-xs"
              >
                下一页
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}

      {/* Floating Audio Player Dock — Portaled to document.body so fixed positioning NEVER gets trapped or clipped! */}
      {playerOpen &&
        createPortal(
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] w-[min(94vw,900px)] astra-panel-strong rounded-3xl px-5 py-4 shadow-2xl astra-dock-enter">
            {words.length === 0 ? (
              <div className="flex items-center justify-between gap-3 text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>当前筛选条件下暂无可播放词条，请清空搜索或切换单元。</span>
                <button
                  type="button"
                  onClick={() => setPlayerOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--accent)' }}>
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Astra 随身听播放机 ({Math.min(playIndex + 1, words.length)}/{words.length})</span>
                    {isPlaying && (
                      <span className="inline-flex items-center gap-0.5 h-3 ml-1">
                        <span className="w-0.5 h-2.5 rounded-full astra-wave-bar" style={{ background: 'var(--success)' }} />
                        <span className="w-0.5 h-3 rounded-full astra-wave-bar" style={{ background: 'var(--success)', animationDelay: '0.15s' }} />
                        <span className="w-0.5 h-2 rounded-full astra-wave-bar" style={{ background: 'var(--success)', animationDelay: '0.3s' }} />
                      </span>
                    )}
                  </div>
                  <div className="truncate font-display font-extrabold text-base mt-0.5">
                    {words[playIndex]?.syllables || words[0]?.syllables}{' '}
                    <span className="text-xs font-normal" style={{ color: 'var(--text-secondary)' }}>
                      — {words[playIndex]?.summary || words[0]?.summary}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(0, playIndex - 1);
                      playIndexRef.current = next;
                      setPlayIndex(next);
                      if (isPlaying) setPlayTick((t) => t + 1);
                    }}
                    className="astra-btn astra-btn-secondary p-2"
                    title="上一个"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="astra-btn astra-btn-primary px-4 py-2 text-xs"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {isPlaying ? '暂停' : '开始连播'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.min(words.length - 1, playIndex + 1);
                      playIndexRef.current = next;
                      setPlayIndex(next);
                      if (isPlaying) setPlayTick((t) => t + 1);
                    }}
                    className="astra-btn astra-btn-secondary p-2"
                    title="下一个"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={playerMode}
                    onChange={(e) => setPlayerMode(e.target.value as PlayerMode)}
                    className="astra-inset rounded-xl px-2.5 py-1.5 outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <option value="word_sentence" style={{ background: 'var(--dropdown-bg)' }}>单词 + 例句</option>
                    <option value="word" style={{ background: 'var(--dropdown-bg)' }}>仅读单词</option>
                    <option value="sentence" style={{ background: 'var(--dropdown-bg)' }}>仅读例句</option>
                  </select>
                  <select
                    value={repeatTimes}
                    onChange={(e) => setRepeatTimes(Number(e.target.value))}
                    className="astra-inset rounded-xl px-2.5 py-1.5 outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <option value={1} style={{ background: 'var(--dropdown-bg)' }}>读 1 遍</option>
                    <option value={2} style={{ background: 'var(--dropdown-bg)' }}>读 2 遍</option>
                    <option value={3} style={{ background: 'var(--dropdown-bg)' }}>读 3 遍</option>
                  </select>
                  <select
                    value={playSpeed}
                    onChange={(e) => setPlaySpeed(Number(e.target.value))}
                    className="astra-inset rounded-xl px-2.5 py-1.5 outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <option value={0.8} style={{ background: 'var(--dropdown-bg)' }}>0.8x</option>
                    <option value={1.0} style={{ background: 'var(--dropdown-bg)' }}>1.0x</option>
                    <option value={1.2} style={{ background: 'var(--dropdown-bg)' }}>1.2x</option>
                  </select>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input type="checkbox" checked={speakChinese} onChange={(e) => setSpeakChinese(e.target.checked)} />
                    <span>朗读中文</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setPlayerOpen(false);
                    }}
                    className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                    title="关闭播放机"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}

      {/* Rich Word Detail Modal — Portaled cleanly to document.body */}
      {detailWord &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setDetailWord(null)}
          >
          <div
            className="w-full max-w-2xl astra-panel-strong rounded-3xl p-6 sm:p-7 max-h-[88vh] overflow-y-auto space-y-5 astra-modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-3xl font-black" style={{ color: 'var(--accent)' }}>
                    {detailWord.syllables}
                  </h3>
                  <span className="text-xs px-2.5 py-0.5 rounded-full astra-inset">{detailWord.unit_name}</span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full astra-pill">{detailWord.progress.stage_label}</span>
                </div>
                <div className="flex items-center gap-4 mt-2 text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                  <button type="button" onClick={() => void playEnglishAudio(detailWord.word, 'us')} className="inline-flex items-center gap-1 cursor-pointer hover:underline">
                    <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> 美音 {detailWord.phonetic_us || 'US'}
                  </button>
                  <button type="button" onClick={() => void playEnglishAudio(detailWord.word, 'uk')} className="inline-flex items-center gap-1 cursor-pointer hover:underline">
                    <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} /> 英音 {detailWord.phonetic_uk || 'UK'}
                  </button>
                </div>
              </div>
              <button type="button" onClick={() => setDetailWord(null)} className="astra-btn astra-btn-secondary p-2">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Complete Meanings */}
            <div className="astra-inset rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                完整多义项精解（共 {detailWord.meanings.length} 个常见义项）
              </div>
              {detailWord.meanings.map((m, i) => (
                <div key={i} className="text-sm flex items-start gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded shrink-0" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                    {m.pos}
                  </span>
                  <span>{m.def}</span>
                </div>
              ))}
            </div>

            {/* Sentences */}
            {detailWord.sentences.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  经典双语例句
                </div>
                {detailWord.sentences.map((s, i) => (
                  <div key={i} className="astra-inset rounded-2xl p-4 flex items-start justify-between gap-3">
                    <div className="space-y-1 text-sm">
                      <div>{highlightTarget(s.en, detailWord.word)}</div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{s.cn}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void playEnglishAudio(s.en, accent)}
                      className="astra-btn astra-btn-secondary p-2 shrink-0"
                    >
                      <Volume2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Phrases & Synonyms */}
            {(detailWord.phrases.length > 0 || detailWord.synonyms.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {detailWord.phrases.length > 0 && (
                  <div className="astra-inset rounded-2xl p-4 space-y-1.5">
                    <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>常见短语搭配</div>
                    {detailWord.phrases.map((p, i) => (
                      <div key={i} className="text-xs">
                        <strong style={{ color: 'var(--accent)' }}>{p.en}</strong> — {p.cn}
                      </div>
                    ))}
                  </div>
                )}
                {detailWord.synonyms.length > 0 && (
                  <div className="astra-inset rounded-2xl p-4 space-y-2">
                    <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>近义关联词</div>
                    <div className="flex flex-wrap gap-1.5">
                      {detailWord.synonyms.map((sy) => (
                        <span key={sy} className="text-xs px-2.5 py-0.5 rounded-full astra-pill">
                          {sy}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Interactive Lexical Knowledge Graph inside Word Detail Modal */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                  <GitBranch className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                  词汇知识图谱（同根派生 / 近义辨析 / 搭配 / 形近预警）
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGraphSeedWord(detailWord.word);
                    setDetailWord(null);
                    setTab('graph');
                  }}
                  className="text-xs font-bold cursor-pointer hover:underline"
                  style={{ color: 'var(--brand)' }}
                >
                  在全屏图谱中探索 →
                </button>
              </div>
              <LexemeGraphCanvas
                mode="compact"
                initialWord={detailWord.word}
                accent={accent}
                themeStyle={themeStyle}
              />
            </div>

            {/* Personal Note & Wrongbook Toggle */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <div className="flex-1 astra-inset rounded-xl px-3.5 py-2 flex items-center gap-2">
                <input
                  type="text"
                  value={detailNote}
                  onChange={(e) => setDetailNote(e.target.value)}
                  placeholder="添加个人记忆笔记..."
                  className="flex-1 bg-transparent text-xs outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
                <button
                  type="button"
                  onClick={async () => {
                    await api.saveNote(detailWord.id, detailNote);
                    setWords((prev) =>
                      prev.map((x) => (x.id === detailWord.id ? { ...x, progress: { ...x.progress, note: detailNote } } : x))
                    );
                  }}
                  className="text-xs font-bold cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  保存
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleWrongbook(detailWord)}
                className="astra-btn astra-btn-secondary px-4 py-2 text-xs"
              >
                <AlertTriangle className="w-3.5 h-3.5" style={{ color: detailWord.progress.in_wrongbook ? 'var(--danger)' : 'var(--text-muted)' }} />
                {detailWord.progress.in_wrongbook ? '移出错词本' : '加入错词本'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
