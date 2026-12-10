/**
 * Astra Vocabulary System - Antigravity-Grade 12-Paradigm Integrated Frameless Titlebar (v7.0)
 * Renders seamlessly at y=0 inside AstraVocabulary.exe, matching every active design paradigm
 * with native drag, double-click maximize, pin-on-top, folder shortcuts, and minimal controls.
 */

import React, { useEffect, useState } from 'react';
import {
  Copy,
  FolderOpen,
  Minus,
  Moon,
  Palette,
  Pin,
  PinOff,
  Square,
  Sun,
  X,
} from 'lucide-react';
import {
  desktopClose,
  desktopIsMaximized,
  desktopMinimize,
  desktopOpenFolder,
  desktopStartDrag,
  desktopToggleMaximize,
  desktopTogglePin,
  isDesktopApp,
} from '../lib/desktopBridge';
import type { ThemeMode, ThemeStyle } from '../types';

interface Props {
  themeStyle: ThemeStyle;
  themeMode: ThemeMode;
  activeLabel?: string;
  onQuickToggleStyle?: () => void;
  onQuickToggleMode?: () => void;
}

const PARADIGM_TITLES: Record<ThemeStyle, string> = {
  'endfield-protocol': 'ASTRA // ENDFIELD PROTOCOL',
  'song-celadon': '星穹词砚 · ASTRA CELADON',
  'cinema-monograph': 'ASTRA MONOGRAPH · 35MM',
  'livepaper-dot': 'ASTRA LIVEPAPER · E-INK',
  editorial: 'THE ASTRA LEXICON',
  'arch-deck': 'ASTRA ARCH·DECK',
  'tokyo-tdc': 'ASTRA · TOKYO TDC',
  'dumbar-poster': 'ASTRA // POSTER LAB',
  'liquid-glass': 'Astra Vocabulary Studio',
  neumorphism: 'Astra Vocabulary Studio',
  flat: 'Astra Vocabulary Studio',
  geometric: 'ASTRA STUDIO',
};

const SHARP_THEMES = new Set<ThemeStyle>([
  'editorial',
  'arch-deck',
  'tokyo-tdc',
  'dumbar-poster',
  'cinema-monograph',
  'endfield-protocol',
]);

export const DesktopTitleBar: React.FC<Props> = ({
  themeStyle,
  themeMode,
  activeLabel,
  onQuickToggleStyle,
  onQuickToggleMode,
}) => {
  const [maximized, setMaximized] = useState(false);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (!isDesktopApp()) return;
    let alive = true;
    const syncMax = () => {
      desktopIsMaximized()
        .then((m) => {
          if (alive) setMaximized(m);
        })
        .catch(() => {});
    };
    syncMax();
    window.addEventListener('resize', syncMax);
    return () => {
      alive = false;
      window.removeEventListener('resize', syncMax);
    };
  }, []);

  if (!isDesktopApp()) return null;

  const isEndfield = themeStyle === 'endfield-protocol';
  const isLivepaper = themeStyle === 'livepaper-dot';
  const isCinema = themeStyle === 'cinema-monograph';
  const isCeladon = themeStyle === 'song-celadon';
  const isSharp = SHARP_THEMES.has(themeStyle);

  const handleDragMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select')) return;
    if (e.detail === 2) {
      desktopToggleMaximize().then(setMaximized).catch(() => {});
    } else {
      void desktopStartDrag();
    }
  };

  const btnRadius = isSharp ? 'rounded-none' : 'rounded-md';

  const barBg = isEndfield
    ? themeMode === 'dark'
      ? 'rgba(13, 15, 19, 0.94)'
      : 'rgba(241, 242, 244, 0.94)'
    : isCinema
      ? 'rgba(11, 11, 13, 0.92)'
      : isLivepaper
        ? themeMode === 'dark'
          ? 'rgba(20, 20, 19, 0.95)'
          : 'rgba(244, 243, 238, 0.95)'
        : isCeladon
          ? themeMode === 'dark'
            ? 'rgba(21, 28, 30, 0.88)'
            : 'rgba(246, 245, 240, 0.88)'
          : themeMode === 'dark'
            ? 'rgba(15, 19, 32, 0.78)'
            : 'rgba(255, 255, 255, 0.72)';

  return (
    <div
      data-tauri-drag-region
      data-style={themeStyle}
      data-mode={themeMode}
      onMouseDown={handleDragMouseDown}
      className={`astra-desktop-titlebar fixed top-0 inset-x-0 h-9 z-[140] flex items-center justify-between px-2.5 select-none ${
        isLivepaper ? 'border-b border-dotted' : 'border-b'
      }`}
      style={{
        background: barBg,
        backdropFilter: isEndfield ? 'none' : isLivepaper ? 'blur(8px)' : 'blur(22px) saturate(160%)',
        WebkitBackdropFilter: isEndfield ? 'none' : isLivepaper ? 'blur(8px)' : 'blur(22px) saturate(160%)',
        borderColor: isEndfield ? 'var(--surface-border-strong)' : 'var(--surface-divider, var(--surface-border))',
        color: 'var(--text-primary)',
      }}
    >
      {/* Left Brand + Subtle Engine Pulse + Quick Desktop Utilities */}
      <div className="flex items-center gap-2 min-w-0">
        {/* Custom Astra Star Emblem */}
        <div
          className={`w-5 h-5 flex items-center justify-center shrink-0 ${isSharp ? 'rounded-none' : 'rounded-md'}`}
          style={{
            background: isEndfield ? 'var(--ef-yellow)' : 'var(--brand-soft)',
            color: isEndfield ? '#141518' : 'var(--brand)',
          }}
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true">
            <path d="M12 1.8L14.4 9.6L22.2 12L14.4 14.4L12 22.2L9.6 14.4L1.8 12L9.6 9.6L12 1.8Z" />
          </svg>
        </div>

        <span
          className={`text-[11px] tracking-[0.08em] truncate ${
            isEndfield || isSharp ? 'font-mono font-bold uppercase' : isCeladon ? 'font-display font-medium' : 'font-display font-bold'
          }`}
        >
          {PARADIGM_TITLES[themeStyle] || 'Astra Vocabulary Studio'}
        </span>

        {activeLabel && (
          <span
            className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono px-2 py-0.5 truncate"
            style={{ color: 'var(--text-muted)' }}
          >
            <span className="opacity-40">/</span>
            <span>{activeLabel}</span>
          </span>
        )}

        <span
          className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5"
          style={{ color: 'var(--text-muted)' }}
          title="本地离线 SQLite + 知识图谱引擎运行中"
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--success)' }} />
          LOCAL
        </span>
      </div>

      {/* Center Flexible Drag Handle */}
      <div data-tauri-drag-region className="flex-1 h-full" />

      {/* Right Quick Actions + Antigravity-Style Minimal Window Controls */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => void desktopOpenFolder('wordbooks')}
          className={`astra-win-btn h-7 px-2 inline-flex items-center gap-1 text-[11px] ${btnRadius} cursor-pointer`}
          style={{ color: 'var(--text-secondary)' }}
          title="打开本地词库挂载目录 (./wordbooks)"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="hidden lg:inline font-medium">词库目录</span>
        </button>

        {onQuickToggleStyle && (
          <button
            type="button"
            onClick={onQuickToggleStyle}
            className={`astra-win-btn w-7 h-7 inline-flex items-center justify-center ${btnRadius} cursor-pointer`}
            style={{ color: 'var(--text-secondary)' }}
            title="快速切换下一套视觉设计范式 (12 套)"
          >
            <Palette className="w-3.5 h-3.5" />
          </button>
        )}

        {onQuickToggleMode && (
          <button
            type="button"
            onClick={onQuickToggleMode}
            className={`astra-win-btn w-7 h-7 inline-flex items-center justify-center ${btnRadius} cursor-pointer`}
            style={{ color: 'var(--text-secondary)' }}
            title={themeMode === 'dark' ? '切换浅色模式' : '切换深色模式'}
          >
            {themeMode === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            desktopTogglePin().then(setPinned).catch(() => {});
          }}
          className={`astra-win-btn w-7 h-7 inline-flex items-center justify-center ${btnRadius} cursor-pointer`}
          style={{
            color: pinned ? (isEndfield ? '#141518' : 'var(--brand)') : 'var(--text-secondary)',
            background: pinned ? (isEndfield ? 'var(--ef-yellow)' : 'var(--brand-soft)') : undefined,
          }}
          title={pinned ? '取消窗口置顶' : '窗口置顶（边看文献边查词/背词）'}
        >
          {pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
        </button>

        <div className="w-px h-3.5 mx-1 opacity-25" style={{ background: 'var(--text-muted)' }} />

        <button
          type="button"
          onClick={() => void desktopMinimize()}
          className={`astra-win-btn w-8 h-7 inline-flex items-center justify-center ${btnRadius} cursor-pointer`}
          style={{ color: 'var(--text-secondary)' }}
          aria-label="最小化"
          title="最小化"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            desktopToggleMaximize().then(setMaximized).catch(() => {});
          }}
          className={`astra-win-btn w-8 h-7 inline-flex items-center justify-center ${btnRadius} cursor-pointer`}
          style={{ color: 'var(--text-secondary)' }}
          aria-label={maximized ? '向下还原' : '最大化'}
          title={maximized ? '向下还原' : '最大化'}
        >
          {maximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
        </button>

        <button
          type="button"
          onClick={() => void desktopClose()}
          className={`astra-win-btn astra-win-close w-8 h-7 inline-flex items-center justify-center ${btnRadius} cursor-pointer`}
          style={{ color: 'var(--text-secondary)' }}
          aria-label="关闭"
          title="关闭 Astra"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
