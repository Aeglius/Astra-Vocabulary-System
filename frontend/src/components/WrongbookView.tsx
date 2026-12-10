import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import { api } from '../lib/api';
import { playEnglishAudio } from '../lib/audio';
import type { AccentType, WordItem, WordbookInfo } from '../types';

interface Props {
  wordbooks: WordbookInfo[];
  accent: AccentType;
  onStartWrongbookDrill: (bookId: string) => void;
  onWrongbookChanged: () => void;
}

const REASON_LABELS: Record<string, string> = {
  recognize_wrong: '认词选错',
  dictation_wrong: '听写拼错',
  spelling_wrong: '默写拼错',
  timeout: '5秒超时',
  peek: '看了答案',
  manual: '手动收藏',
  wrong: '答题错误',
};

export const WrongbookView: React.FC<Props> = ({
  wordbooks,
  accent,
  onStartWrongbookDrill,
  onWrongbookChanged,
}) => {
  const [bookId, setBookId] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'recent' | 'count'>('recent');
  const [words, setWords] = useState<WordItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.getWrongbook(bookId, search, sort)
      .then((res) => setWords(res.words || []))
      .catch(() => setWords([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [bookId, search, sort]);

  const handleRemove = async (wordId: number) => {
    try {
      await api.toggleWrongbook(wordId);
      setWords((prev) => prev.filter((w) => w.id !== wordId));
      onWrongbookChanged();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5 pb-12 astra-enter">
      {/* Header Banner */}
      <section className="astra-tile-peach astra-specular rounded-[28px] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold mb-2" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>个人专属错词本 · 按账号独立隔离</span>
          </div>
          <h2 className="text-2xl font-black">
            待攻克错词：<span style={{ color: 'var(--danger)' }}>{words.length}</span> 词
          </h2>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            所有答错、超时、看答案或手动收藏的词汇均沉淀于此。在错词消灭战中<strong>连续答对 2 次</strong>即可自动移出！
          </p>
        </div>

        <button
          type="button"
          disabled={words.length === 0}
          onClick={() => onStartWrongbookDrill(bookId)}
          className="astra-btn astra-btn-primary px-6 py-3.5 text-sm shrink-0"
        >
          <Play className="w-4 h-4" />
          发起错词消灭战 ({words.length})
        </button>
      </section>

      {/* Filter Toolbar */}
      <div className="astra-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <select
          value={bookId}
          onChange={(e) => setBookId(e.target.value)}
          className="astra-inset rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold outline-none"
          style={{ color: 'var(--text-primary)' }}
        >
          <option value="ALL" style={{ background: 'var(--dropdown-bg)' }}>全部词书错词</option>
          {wordbooks.map((b) => (
            <option key={b.id} value={b.id} style={{ background: 'var(--dropdown-bg)' }}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as 'recent' | 'count')}
          className="astra-inset rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold outline-none"
          style={{ color: 'var(--text-primary)' }}
        >
          <option value="recent" style={{ background: 'var(--dropdown-bg)' }}>按最近出错排序</option>
          <option value="count" style={{ background: 'var(--dropdown-bg)' }}>按高频错误次数排序</option>
        </select>

        <div className="flex-1 min-w-[200px] astra-inset rounded-xl px-3.5 py-2 flex items-center gap-2">
          <Search className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索错词或中文释义..."
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
        </div>
      </div>

      {/* Wrong Words List */}
      {loading ? (
        <div className="astra-panel rounded-3xl p-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          正在读取个人错词本...
        </div>
      ) : words.length === 0 ? (
        <div className="astra-panel rounded-3xl p-12 text-center space-y-3">
          <CheckCircle2 className="w-12 h-12 mx-auto" style={{ color: 'var(--success)' }} />
          <div className="text-lg font-bold">错词本目前为空！</div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            在「每日计划」或「词句本」中遇到生词答错、看答案或点击收藏后，它们就会自动出现在这里。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {words.map((w) => {
            const phon = accent === 'uk' ? w.phonetic_uk || w.phonetic_us : w.phonetic_us || w.phonetic_uk;
            return (
              <div key={w.id} className="astra-card rounded-2xl p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2 text-[11px]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full font-bold" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
                        错 {w.progress.wrong_count} 次
                      </span>
                      <span className="px-2 py-0.5 rounded-full astra-inset font-semibold" style={{ color: 'var(--text-secondary)' }}>
                        {REASON_LABELS[w.progress.wrong_reason] || '需强化'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full astra-pill font-semibold">
                        连对毕业 {w.progress.consecutive_correct}/2
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemove(w.id)}
                      className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                      title="已掌握，手动移出错词本"
                    >
                      <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                    </button>
                  </div>

                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-2xl font-extrabold" style={{ color: 'var(--accent)' }}>
                      {w.syllables}
                    </span>
                    {phon && (
                      <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {phon}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void playEnglishAudio(w.word, accent)}
                      className="p-1.5 rounded-lg astra-inset cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" style={{ color: 'var(--success)' }} />
                    </button>
                  </div>

                  <div className="mt-2.5 space-y-1">
                    {w.meanings.slice(0, 4).map((m, i) => (
                      <div key={i} className="text-xs sm:text-sm flex items-start gap-1.5">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 mt-0.5" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                          {m.pos}
                        </span>
                        <span>{m.def}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {w.sentences[0] && (
                  <div className="pt-2.5 border-t text-xs space-y-0.5" style={{ borderColor: 'var(--surface-border)' }}>
                    <div>{w.sentences[0].en}</div>
                    <div style={{ color: 'var(--text-secondary)' }}>{w.sentences[0].cn}</div>
                  </div>
                )}

                {w.progress.note && (
                  <div className="text-xs px-3 py-1.5 rounded-xl astra-inset" style={{ color: 'var(--warning)' }}>
                    笔记：{w.progress.note}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
