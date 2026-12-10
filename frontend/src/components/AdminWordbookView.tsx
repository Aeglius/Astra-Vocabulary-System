import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  FolderSync,
  PlusCircle,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, getBackendMode } from '../lib/api';
import type { WordbookInfo } from '../types';

interface Props {
  onWordbooksChanged: () => void;
}

export const AdminWordbookView: React.FC<Props> = ({ onWordbooksChanged }) => {
  const [books, setBooks] = useState<WordbookInfo[]>([]);
  const [dirInfo, setDirInfo] = useState<{ directory: string; files: { name: string; size_kb: number }[] }>({
    directory: '',
    files: [],
  });
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [scanning, setScanning] = useState(false);

  // Import form
  const [file, setFile] = useState<File | null>(null);
  const [bookName, setBookName] = useState('');
  const [category, setCategory] = useState('自定义词书');
  const [description, setDescription] = useState('');
  const [saveToDisk, setSaveToDisk] = useState(true);
  const [importing, setImporting] = useState(false);

  // Quick single-word add form
  const [targetBookId, setTargetBookId] = useState('gaokao-4600');
  const [wWord, setWWord] = useState('');
  const [wPhonUs, setWPhonUs] = useState('');
  const [wUnit, setWUnit] = useState('UnitCustom');
  const [wMeaningsRaw, setWMeaningsRaw] = useState('');
  const [wSentEn, setWSentEn] = useState('');
  const [wSentCn, setWSentCn] = useState('');

  const isServer = getBackendMode() === 'server';

  const refresh = () => {
    api.getWordbooks(true)
      .then((res) => {
        setBooks(res.wordbooks || []);
        if (res.wordbooks?.length && !res.wordbooks.some((b) => b.id === targetBookId)) {
          setTargetBookId(res.wordbooks[0].id);
        }
      })
      .catch(() => {});
    api.getWordbooksDirInfo()
      .then((res) => setDirInfo(res))
      .catch(() => {});
  };

  useEffect(() => {
    refresh();
  }, []);

  const flash = (msg: string, isErr = false) => {
    if (isErr) {
      setErrorMsg(msg);
      setStatusMsg('');
    } else {
      setStatusMsg(msg);
      setErrorMsg('');
    }
  };

  const handleScanMount = async (force = false) => {
    setScanning(true);
    try {
      const res = await api.scanWordbooks(force);
      flash(`本地目录扫描完成！共检查 ${res.results.length} 个词包文件并完成挂载。`);
      refresh();
      onWordbooksChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : '扫描失败', true);
    } finally {
      setScanning(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      flash('请先选择要导入的 JSON / CSV / Excel / TXT 文件', true);
      return;
    }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('name', bookName);
      fd.append('category', category);
      fd.append('description', description);
      fd.append('save_to_disk', String(saveToDisk));
      const res = await api.importWordbook(fd, file, { name: bookName, category, description });
      const r = res.result as { name?: string; total_words?: number };
      flash(`成功导入并挂载词书「${r.name || bookName || file.name}」，共 ${r.total_words ?? 0} 个单词！`);
      setFile(null);
      setBookName('');
      setDescription('');
      refresh();
      onWordbooksChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : '导入失败', true);
    } finally {
      setImporting(false);
    }
  };

  const handleAddSingleWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wWord.trim() || !wMeaningsRaw.trim()) {
      flash('请填写英文单词与释义', true);
      return;
    }
    const lines = wMeaningsRaw
      .split(/\n|;|；/)
      .map((s) => s.trim())
      .filter(Boolean);
    const meanings = lines.map((ln) => {
      const m = ln.match(/^(n|v|vt|vi|adj|adv|prep|conj|pron|int)\.\s*(.+)$/i);
      if (m) return { pos: `${m[1].toLowerCase()}.`, def: m[2].trim() };
      return { pos: '释义', def: ln };
    });
    const summary = meanings.slice(0, 3).map((m) => `${m.pos === '释义' ? '' : m.pos}${m.def}`).join('；');

    try {
      await api.upsertWord(targetBookId, {
        word: wWord.trim(),
        syllables: '',
        phonetic_us: wPhonUs.trim(),
        phonetic_uk: wPhonUs.trim(),
        summary,
        meanings,
        sentences: wSentEn.trim() ? [{ en: wSentEn.trim(), cn: wSentCn.trim() }] : [],
        unit_name: wUnit.trim() || 'UnitCustom',
      });
      flash(`单词「${wWord.trim()}」已写入词书并自动切分音节！`);
      setWWord('');
      setWPhonUs('');
      setWMeaningsRaw('');
      setWSentEn('');
      setWSentCn('');
      refresh();
      onWordbooksChanged();
    } catch (err) {
      flash(err instanceof Error ? err.message : '添加失败', true);
    }
  };

  const downloadCsvTemplate = () => {
    const csv =
      '\ufeffword,phonetic_us,summary,sentence_en,sentence_cn,unit\n' +
      'resilient,/rɪˈzɪljənt/,adj.有弹性的；能迅速恢复的；有适应力的,She proved remarkably resilient after the setback.,她在遭遇挫折后展现出惊人的恢复力。,Unit1\n' +
      'catalyst,/ˈkætəlɪst/,n.催化剂；促成因素；引发变革的人,The speech served as a catalyst for reform.,那场演讲成为了改革的催化剂。,Unit1\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'astra-wordbook-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Feedback Toast */}
      {(statusMsg || errorMsg) && (
        <div
          className="astra-panel rounded-2xl px-5 py-3.5 text-sm font-semibold flex items-center gap-2"
          style={{
            background: errorMsg ? 'var(--danger-soft)' : 'var(--success-soft)',
            color: errorMsg ? 'var(--danger)' : 'var(--success)',
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{errorMsg || statusMsg}</span>
        </div>
      )}

      {/* 1. External ./wordbooks/ Local Hot-Mount Panel */}
      <section className="astra-panel astra-glass-shimmer rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full astra-pill text-xs font-bold mb-1.5">
              <FolderSync className="w-3.5 h-3.5" />
              <span>外挂单词本 · 本地目录热挂载</span>
            </div>
            <h2 className="text-xl font-black">词库管理与批量导入后台</h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              将任意 <code>.json</code> / <code>.csv</code> / <code>.xlsx</code> / <code>.txt</code> 词本放进目录{' '}
              <code className="px-2 py-0.5 rounded astra-inset">{dirInfo.directory || './wordbooks'}</code>，点击下方扫描即可秒级挂载！
            </p>
          </div>

          {isServer && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={scanning}
                onClick={() => void handleScanMount(false)}
                className="astra-btn astra-btn-primary px-4 py-2.5 text-xs sm:text-sm"
              >
                <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
                扫描挂载新词本
              </button>
              <button
                type="button"
                disabled={scanning}
                onClick={() => void handleScanMount(true)}
                className="astra-btn astra-btn-secondary px-3.5 py-2.5 text-xs"
              >
                强制重载全部
              </button>
            </div>
          )}
        </div>

        {dirInfo.files.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {dirInfo.files.map((f) => (
              <span key={f.name} className="text-xs px-3 py-1.5 rounded-xl astra-inset font-mono">
                {f.name} <span style={{ color: 'var(--text-muted)' }}>({f.size_kb} KB)</span>
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 2. File Import Form */}
        <section className="lg:col-span-6 astra-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              上传导入新词书 (JSON / CSV / Excel / TXT)
            </h3>
            <button
              type="button"
              onClick={downloadCsvTemplate}
              className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              下载 CSV 模板
            </button>
          </div>

          <form onSubmit={handleImport} className="space-y-3.5">
            <label className="block astra-inset rounded-2xl p-6 text-center cursor-pointer border border-dashed" style={{ borderColor: 'var(--surface-border-strong)' }}>
              <input
                type="file"
                accept=".json,.csv,.xlsx,.txt"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                  if (f && !bookName) setBookName(f.name.replace(/\.[^.]+$/, ''));
                }}
                className="hidden"
              />
              <Upload className="w-7 h-7 mx-auto mb-2" style={{ color: 'var(--accent)' }} />
              <div className="text-sm font-bold">{file ? file.name : '点击选择本地词表文件'}</div>
              <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                支持 Astra JSON、CSV、Excel (.xlsx) 或制表符 TXT，自动识别音节划分与分单元
              </div>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={bookName}
                onChange={(e) => setBookName(e.target.value)}
                placeholder="词书名称（例如：托福核心 3000 词）"
                className="astra-inset rounded-xl px-3.5 py-2.5 text-sm outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="分类标签（如：留学 / 考研 / 专业）"
                className="astra-inset rounded-xl px-3.5 py-2.5 text-sm outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="词书简介（选填）"
              className="w-full astra-inset rounded-xl px-3.5 py-2.5 text-sm outline-none"
              style={{ color: 'var(--text-primary)' }}
            />

            {isServer && (
              <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={saveToDisk} onChange={(e) => setSaveToDisk(e.target.checked)} />
                <span>同步保存为标准 JSON 到本地 <code>./wordbooks/</code> 目录（便于备份与同步到 GitHub）</span>
              </label>
            )}

            <button type="submit" disabled={importing} className="w-full astra-btn astra-btn-primary py-3 text-sm">
              <Database className="w-4 h-4" />
              {importing ? '正在解析与入库...' : '解析并挂载词书'}
            </button>
          </form>
        </section>

        {/* 3. Quick Add Single Rich Word */}
        <section className="lg:col-span-6 astra-panel rounded-3xl p-6 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <PlusCircle className="w-4 h-4" style={{ color: 'var(--success)' }} />
            手工录入 / 补充多义词条
          </h3>

          {!isServer ? (
            <div className="astra-inset rounded-2xl p-5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              当前运行在纯静态浏览器模式（GitHub Pages），可通过左侧直接导入自定义 JSON/CSV/TXT 词书；若需单条编辑并持久化写入 SQLite 与本地目录，请使用本地 <code>start.bat</code> 启动服务。
            </div>
          ) : (
            <form onSubmit={handleAddSingleWord} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={targetBookId}
                  onChange={(e) => setTargetBookId(e.target.value)}
                  className="astra-inset rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold outline-none"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {books.map((b) => (
                    <option key={b.id} value={b.id} style={{ background: 'var(--dropdown-bg)' }}>
                      写入：{b.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={wUnit}
                  onChange={(e) => setWUnit(e.target.value)}
                  placeholder="所属单元（如 UnitT(1)）"
                  className="astra-inset rounded-xl px-3 py-2.5 text-sm outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={wWord}
                  onChange={(e) => setWWord(e.target.value)}
                  placeholder="英文单词（如 resilient）"
                  className="astra-inset rounded-xl px-3 py-2.5 text-sm outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
                <input
                  type="text"
                  value={wPhonUs}
                  onChange={(e) => setWPhonUs(e.target.value)}
                  placeholder="美音音标（如 /rɪˈzɪljənt/）"
                  className="astra-inset rounded-xl px-3 py-2.5 text-sm outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>

              <textarea
                rows={3}
                required
                value={wMeaningsRaw}
                onChange={(e) => setWMeaningsRaw(e.target.value)}
                placeholder={'每行一个常见释义（建议 3 个以上）：\nadj. 有弹性的；可迅速复原的\nadj. 有韧性的；适应力强的\nn. 弹性体'}
                className="w-full astra-inset rounded-xl px-3 py-2.5 text-xs sm:text-sm outline-none resize-none"
                style={{ color: 'var(--text-primary)' }}
              />

              <input
                type="text"
                value={wSentEn}
                onChange={(e) => setWSentEn(e.target.value)}
                placeholder="英文例句（选填）"
                className="w-full astra-inset rounded-xl px-3 py-2 text-xs sm:text-sm outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
              <input
                type="text"
                value={wSentCn}
                onChange={(e) => setWSentCn(e.target.value)}
                placeholder="例句中文翻译（选填）"
                className="w-full astra-inset rounded-xl px-3 py-2 text-xs sm:text-sm outline-none"
                style={{ color: 'var(--text-primary)' }}
              />

              <button type="submit" className="w-full astra-btn astra-btn-secondary py-2.5 text-sm">
                <PlusCircle className="w-4 h-4" style={{ color: 'var(--success)' }} />
                保存词条并自动拆分音节
              </button>
            </form>
          )}
        </section>
      </div>

      {/* 4. Mounted Wordbooks Inventory Table */}
      <section className="astra-panel rounded-3xl p-6 space-y-4">
        <h3 className="text-base font-extrabold">已挂载词书清单 ({books.length})</h3>
        <div className="space-y-3">
          {books.map((b) => (
            <div key={b.id} className="astra-inset rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-sm sm:text-base">{b.name}</span>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full astra-pill">{b.category}</span>
                  <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                    {b.total_words.toLocaleString()} 词
                  </span>
                  {b.is_builtin === 1 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                      核心内置
                    </span>
                  )}
                </div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {b.description} {b.source_file ? `· 挂载文件：${b.source_file}` : ''}
                </p>
              </div>

              {isServer && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.downloadWordbook(b.id, 'json');
                        flash(`词书「${b.name}」JSON 已开始下载`);
                      } catch (err) {
                        flash(err instanceof Error ? err.message : '导出失败', true);
                      }
                    }}
                    className="astra-btn astra-btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.downloadWordbook(b.id, 'csv');
                        flash(`词书「${b.name}」CSV 已开始下载`);
                      } catch (err) {
                        flash(err instanceof Error ? err.message : '导出失败', true);
                      }
                    }}
                    className="astra-btn astra-btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateWordbook(b.id, { is_enabled: !b.is_enabled });
                      refresh();
                      onWordbooksChanged();
                    }}
                    className="astra-btn astra-btn-secondary px-3 py-1.5 text-xs"
                  >
                    {b.is_enabled ? '已启用' : '已停用'}
                  </button>
                  {b.is_builtin === 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteWordbook(b.id);
                        flash(`已删除自定义词书「${b.name}」`);
                        refresh();
                        onWordbooksChanged();
                      }}
                      className="astra-btn astra-btn-secondary p-2"
                      style={{ color: 'var(--danger)' }}
                      title="删除自定义词书"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
