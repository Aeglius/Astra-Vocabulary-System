import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BookMarked,
  BrainCircuit,
  CalendarCheck2,
  Crosshair,
  LayoutDashboard,
  LogOut,
  Menu,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { NavTab, ThemeStyle, User } from '../types';
import { DotMatrixText } from './DotMatrixDisplay';
import { ScrambleText } from './MotionPrimitives';
import { Sidebar } from './Sidebar';
import { UserAvatar } from './UserAvatar';

interface Props {
  themeStyle: ThemeStyle;
  user: User;
  activeTab: NavTab;
  dueReviewCount: number;
  wrongbookCount: number;
  onSelectTab: (tab: NavTab) => void;
  onOpenPortal: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

function computeCountdown(targetDateStr: string) {
  const target = new Date(`${targetDateStr || '2027-06-07'}T09:00:00`).getTime();
  const diff = Math.max(0, target - Date.now());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return {
    days: String(Math.min(999, days)).padStart(3, '0'),
    daysShort: String(Math.min(999, days)).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
  };
}

interface NavMeta {
  id: NavTab;
  num: string;
  label: string;
  en: string;
  short: string;
  badge?: number;
}

export const ParadigmShell: React.FC<Props> = ({
  themeStyle,
  user,
  activeTab,
  dueReviewCount,
  wrongbookCount,
  onSelectTab,
  onOpenPortal,
  onLogout,
  children,
}) => {
  const [countdown, setCountdown] = useState(() => computeCountdown(user.exam_date));
  const [colophonOpen, setColophonOpen] = useState(false);

  useEffect(() => {
    setCountdown(computeCountdown(user.exam_date));
    const t = setInterval(() => setCountdown(computeCountdown(user.exam_date)), 30000);
    return () => clearInterval(t);
  }, [user.exam_date]);

  useEffect(() => {
    if (!colophonOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setColophonOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [colophonOpen]);

  const navItems: NavMeta[] = [
    { id: 'dashboard', num: '01', label: '学习概览', en: 'EXHIBITION HALL', short: '概览' },
    { id: 'plan', num: '02', label: '每日计划', en: 'DAILY SEQUENCE', short: '计划' },
    { id: 'review', num: '03', label: '智能复习', en: 'EBBINGHAUS CURVE', short: '复习', badge: dueReviewCount },
    { id: 'wordbook', num: '04', label: '词句本', en: 'LEXICON SHELF', short: '词句' },
    { id: 'wrongbook', num: '05', label: '错词本', en: 'WRONGBOOK', short: '错词', badge: wrongbookCount },
    { id: 'game', num: '06', label: '词战略', en: 'PROTOCOL RUN', short: '词战略' },
  ];

  const activeMeta = navItems.find((n) => n.id === activeTab) || navItems[0];

  // ==========================================================================
  // PARADIGM 01: KINETIC EDITORIAL SPREAD (Top Magazine Masthead · Zero Sidebar)
  // ==========================================================================
  if (themeStyle === 'editorial') {
    return (
      <div className="relative z-10 min-h-screen lg:h-screen flex justify-center">
        <div
          className="w-full max-w-[1480px] lg:h-full flex flex-col border-x"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--shell-bg)' }}
        >
          {/* Editorial Magazine Masthead */}
          <header className="px-5 sm:px-9 lg:px-12 pt-4 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => onSelectTab('dashboard')}
                className="flex items-baseline gap-3 cursor-pointer text-left group"
              >
                <span className="font-display text-lg sm:text-xl font-bold tracking-tight ed-kinetic-word">
                  THE ASTRA LEXICON
                </span>
                <span className="font-mono text-[11px] uppercase tracking-widest hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
                  VOL. IV · {user.exam_name || '目标考试'} {countdown.daysShort}D
                </span>
              </button>

              {/* Inline Editorial Hairline Navigation */}
              <nav className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs sm:text-[13px]">
                {navItems.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className="pb-1 cursor-pointer transition-colors relative font-semibold inline-flex items-center gap-1.5"
                      style={{
                        color: active ? 'var(--brand)' : 'var(--text-secondary)',
                        borderBottom: active ? '2px solid var(--brand)' : '2px solid transparent',
                      }}
                    >
                      <span>{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="font-mono text-[11px]" style={{ color: active ? 'var(--brand)' : 'var(--text-muted)' }}>
                          ({item.badge > 99 ? '99+' : item.badge})
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Right Editorial Colophon Controls */}
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="inline-flex items-center gap-2 px-2.5 py-1 border cursor-pointer hover:opacity-80 transition-opacity"
                  style={{ borderColor: 'var(--surface-border)', color: 'var(--text-primary)' }}
                  title="打开学生个人后台"
                >
                  <UserAvatar avatar={user.avatar} name={user.display_name} size="xs" />
                  <span className="font-semibold hidden md:inline">{user.display_name}</span>
                  <span className="font-mono text-[11px]" style={{ color: 'var(--brand)' }}>后台</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="font-mono text-[11px] cursor-pointer hover:underline"
                  style={{ color: 'var(--text-muted)' }}
                  title="切换或退出账号"
                >
                  EXIT
                </button>
              </div>
            </div>
            <div className="ed-double-rule mt-3" />
          </header>

          {/* Wide Editorial Reading Canvas */}
          <main key={activeTab} className="flex-1 min-h-0 min-w-0 px-5 sm:px-9 lg:px-12 py-6 overflow-y-auto ed-page-enter">
            {children}
          </main>

          {/* Editorial Folio Footer */}
          <footer
            className="px-5 sm:px-9 lg:px-12 py-2.5 border-t flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]"
            style={{ borderColor: 'var(--surface-border)', color: 'var(--text-muted)' }}
          >
            <span>FOLIO // {activeMeta.num} · {activeMeta.en}</span>
            <span>{user.student_code} · STREAK {user.streak_days}D · COINS {user.coins}</span>
          </footer>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // PARADIGM 05: ARCHITECTURAL GRID & PHYSICAL DECK (Edge-to-Edge Structural Grid)
  // ==========================================================================
  if (themeStyle === 'arch-deck') {
    return (
      <div className="relative z-10 min-h-screen lg:h-screen flex flex-col lg:flex-row" style={{ background: 'var(--shell-bg)' }}>
        {/* Left Architectural Structural Bay */}
        <aside
          className="w-full lg:w-[278px] shrink-0 lg:h-full border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] flex flex-col justify-between"
          style={{ borderColor: 'var(--surface-divider)', background: 'var(--sidebar-bg)' }}
        >
          <div>
            {/* Giant Architectural Monogram + Stark Monochrome Exam Countdown */}
            <div
              className="p-5 border-b-[1.5px] flex items-end justify-between gap-2"
              style={{ borderColor: 'var(--surface-divider)' }}
            >
              <button
                type="button"
                onClick={() => onSelectTab('dashboard')}
                className="text-left cursor-pointer shrink-0"
              >
                <div className="font-mono text-[10px] tracking-[0.18em] uppercase" style={{ color: 'var(--text-muted)' }}>
                  ASTRA ARCHIVE
                </div>
                <div className="font-display text-5xl font-black leading-none tracking-tighter mt-1">
                  A<span style={{ color: 'var(--brand)' }}>.</span>
                </div>
              </button>
              <button
                type="button"
                onClick={onOpenPortal}
                className="text-right font-mono cursor-pointer hover:opacity-80 min-w-0"
                title="点击设置考试倒计时"
              >
                <div className="text-2xl font-black leading-none tabular-nums">{countdown.days}</div>
                <div className="text-[10px] mt-1 uppercase whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                  DAYS · {user.exam_name || 'EXAM'}
                </div>
              </button>
            </div>

            {/* Full-bleed Hover-Inverting Architectural Grid Nav Cells */}
            <nav className="font-mono text-xs uppercase tracking-wider">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`ar-nav-cell w-full px-5 py-3.5 flex items-center justify-between cursor-pointer text-left ${
                      active ? 'is-active' : ''
                    }`}
                  >
                    <span className="font-bold">
                      {item.num} / {item.label}
                    </span>
                    <span className="text-[11px] font-bold">
                      {item.badge !== undefined && item.badge > 0
                        ? `${item.badge > 99 ? '99+' : item.badge}`
                        : active
                          ? 'ACTIVE'
                          : '→'}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onOpenPortal}
                className="ar-nav-cell w-full px-5 py-3.5 flex items-center justify-between cursor-pointer text-left"
              >
                <span className="font-bold">07 / 学生后台</span>
                <span className="text-[11px]" style={{ color: 'var(--brand)' }}>CONFIG</span>
              </button>
            </nav>
          </div>

          {/* Bottom Structural Profile & Dot Strip */}
          <div className="p-4 border-t-[1.5px] space-y-3" style={{ borderColor: 'var(--surface-divider)' }}>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onOpenPortal}
                className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
              >
                <UserAvatar avatar={user.avatar} name={user.display_name} size="xs" />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{user.display_name}</div>
                  <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
                    {user.student_code}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="px-2.5 py-1 border-[1.5px] font-mono text-[10px] font-bold cursor-pointer hover:opacity-75"
                style={{ borderColor: 'var(--surface-divider)', color: 'var(--coral)' }}
              >
                EXIT
              </button>
            </div>
          </div>
        </aside>

        {/* Right Structural Main Bay + Architectural Matrix Ticker */}
        <div className="flex-1 min-w-0 lg:h-full flex flex-col">
          <main key={activeTab} className="flex-1 min-h-0 min-w-0 p-5 sm:p-8 overflow-y-auto ar-page-enter">
            {children}
          </main>
          <footer
            className="px-5 sm:px-8 py-2.5 border-t-[1.5px] flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]"
            style={{ borderColor: 'var(--surface-divider)' }}
          >
            <span>GRID // {activeMeta.num} {activeMeta.en}</span>
            <div className="hidden sm:flex items-center gap-1">
              {[1, 1, 1, 0, 1, 1, 1, 1, 2, 1].map((v, i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 border"
                  style={{
                    borderColor: 'var(--surface-divider)',
                    background:
                      v === 2 ? 'var(--brand)' : v === 1 ? 'var(--text-primary)' : 'transparent',
                  }}
                />
              ))}
            </div>
            <span style={{ color: 'var(--text-muted)' }}>
              STREAK {user.streak_days}D · COINS {user.coins}
            </span>
          </footer>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // PARADIGM 06: TOKYO TDC EXHIBITION (Left Millimeter Ruler + Right Vertical Spine)
  // ==========================================================================
  if (themeStyle === 'tokyo-tdc') {
    return (
      <div className="relative z-10 min-h-screen lg:h-screen flex flex-col lg:flex-row">
        {/* Far-Left Millimeter Coordinate Index Ruler (Desktop) */}
        <div
          className="hidden lg:flex w-[50px] shrink-0 border-r py-6 flex-col items-center justify-between font-mono text-[11px]"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--sidebar-bg)', color: 'var(--text-muted)' }}
        >
          <span>00</span>
          <div className="flex flex-col items-center gap-2.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="w-7 h-7 flex items-center justify-center cursor-pointer transition-colors"
                  style={{
                    background: active ? 'var(--text-primary)' : 'transparent',
                    color: active ? 'var(--paradigm-canvas)' : 'var(--text-muted)',
                  }}
                  title={item.label}
                >
                  {item.num}
                </button>
              );
            })}
          </div>
          <span>MM</span>
        </div>

        {/* Mobile Compact Exhibition Top Strip */}
        <header
          className="flex lg:hidden flex-wrap items-center justify-between gap-2 px-4 py-3 border-b"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--sidebar-bg)' }}
        >
          <span className="font-display text-sm font-bold tracking-widest">星辰词典 · TDC</span>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="px-2 py-1 cursor-pointer font-semibold"
                style={{ color: activeTab === item.id ? 'var(--brand)' : 'var(--text-secondary)' }}
              >
                {item.short}
              </button>
            ))}
            <button
              type="button"
              onClick={onOpenPortal}
              className="px-2 py-1 border text-xs cursor-pointer"
              style={{ borderColor: 'var(--surface-border)' }}
            >
              后台
            </button>
          </div>
        </header>

        {/* Center Generous Ma Canvas */}
        <div className="flex-1 min-w-0 lg:h-full flex flex-col">
          <div
            className="hidden lg:flex px-8 py-3 border-b items-center justify-between font-mono text-[11px]"
            style={{ borderColor: 'var(--surface-border)', color: 'var(--text-muted)' }}
          >
            <span>TOKYO TDC EDITION · {activeMeta.num} / {activeMeta.en}</span>
            <div className="flex items-center gap-5">
              <span>{user.exam_name || '目标考试'} · 余 {countdown.daysShort} 日</span>
              <button
                type="button"
                onClick={onOpenPortal}
                className="cursor-pointer hover:underline"
                style={{ color: 'var(--brand)' }}
              >
                个人后台 ({user.student_code})
              </button>
            </div>
          </div>

          <main key={activeTab} className="flex-1 min-h-0 min-w-0 px-5 sm:px-9 lg:px-12 py-6 sm:py-8 overflow-y-auto tdc-page-enter">
            {children}
          </main>
        </div>

        {/* Far-Right Vertical Japanese/Chinese Book-Spine Navigation (Desktop) */}
        <aside
          className="hidden lg:flex w-[86px] shrink-0 border-l py-5 px-2 flex-col items-center justify-between gap-3 overflow-hidden"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--sidebar-bg)' }}
        >
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="tdc-vertical font-display text-xs font-bold tracking-[0.26em] cursor-pointer hover:opacity-75 shrink-0"
          >
            星辰词典・策展
          </button>

          <nav className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 overflow-y-auto py-1 w-full">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="tdc-vertical py-1.5 px-2 text-xs tracking-[0.18em] cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                  style={{
                    color: active ? 'var(--brand)' : 'var(--text-secondary)',
                    fontWeight: active ? 700 : 500,
                    borderRight: active ? '2px solid var(--brand)' : '2px solid transparent',
                    background: active ? 'var(--brand-soft)' : 'transparent',
                  }}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="font-mono text-[10px]" style={{ color: 'var(--brand)' }}>
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenPortal}
              className="cursor-pointer transition-transform hover:scale-105"
              title={`${user.display_name} · 进入学生后台`}
            >
              <UserAvatar avatar={user.avatar} name={user.display_name} size="xs" />
            </button>
            <button
              type="button"
              onClick={onOpenPortal}
              className="p-1.5 border cursor-pointer hover:opacity-75"
              style={{ borderColor: 'var(--surface-border)', color: 'var(--text-secondary)' }}
              title="学生个人后台"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="p-1.5 cursor-pointer hover:opacity-75"
              style={{ color: 'var(--brand)' }}
              title="切换或退出账号"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>
    );
  }

  // ==========================================================================
  // PARADIGM 09: STUDIO DUMBAR BROADSIDE (Full-Bleed Stage + Slide-Out Colophon)
  // ==========================================================================
  if (themeStyle === 'dumbar-poster') {
    const colophonPortal = createPortal(
      <div
        className={`fixed inset-0 z-[75] ${colophonOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
        aria-hidden={!colophonOpen}
      >
        {/* Backdrop dim */}
        <div
          onClick={() => setColophonOpen(false)}
          className="dm-colophon-backdrop fixed inset-0 bg-black/55"
          style={{ opacity: colophonOpen ? 1 : 0 }}
        />

        {/* Slide-Out Art-Book Colophon Drawer */}
        <aside
          className="dm-colophon-drawer fixed top-0 right-0 bottom-0 w-[340px] max-w-[90vw] p-6 sm:p-7 flex flex-col justify-between shadow-2xl"
          style={{ transform: colophonOpen ? 'translateX(0)' : 'translateX(100%)' }}
        >
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-3.5 border-b border-current/20">
              <span className="font-mono text-xs font-bold tracking-[0.18em] uppercase">
                COLOPHON · 展册目录
              </span>
              <button
                type="button"
                onClick={() => setColophonOpen(false)}
                className="inline-flex items-center gap-1 font-mono text-xs font-bold cursor-pointer hover:opacity-75"
              >
                <span>CLOSE</span>
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setColophonOpen(false);
                    }}
                    className="w-full py-3 border-b border-current/15 flex items-baseline justify-between gap-2 text-left cursor-pointer transition-opacity"
                    style={{ opacity: active ? 1 : 0.72 }}
                  >
                    <div className="space-y-0.5">
                      <div className="text-sm font-extrabold flex items-center gap-2">
                        <span>{item.label}</span>
                        {active && (
                          <span
                            className="px-1.5 py-0.5 font-mono text-[10px] font-bold"
                            style={{ background: 'var(--brand)', color: '#fff' }}
                          >
                            NOW
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] opacity-70">{item.en}</div>
                    </div>
                    <span className="font-mono text-xs font-bold">
                      {item.badge !== undefined && item.badge > 0 ? `(${item.badge})` : item.num}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setColophonOpen(false);
                  onOpenPortal();
                }}
                className="w-full py-3 border-b border-current/15 flex items-baseline justify-between gap-2 text-left cursor-pointer opacity-90 hover:opacity-100"
              >
                <div>
                  <div className="text-sm font-extrabold" style={{ color: 'var(--brand)' }}>
                    学生个人后台
                  </div>
                  <div className="font-mono text-[10px] opacity-70">STUDIO CONFIG & APPEARANCE</div>
                </div>
                <span className="font-mono text-xs font-bold">07</span>
              </button>
            </nav>
          </div>

          <div className="space-y-4 pt-4 border-t border-current/20">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar avatar={user.avatar} name={user.display_name} size="xs" />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{user.display_name}</div>
                  <div className="font-mono text-[10px] opacity-70 truncate">{user.student_code}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setColophonOpen(false);
                  onLogout();
                }}
                className="font-mono text-xs font-bold cursor-pointer hover:underline"
                style={{ color: 'var(--brand)' }}
              >
                EXIT ↗
              </button>
            </div>
            <div className="font-mono text-[10px] opacity-65 space-y-0.5 leading-relaxed">
              <div>COUNTDOWN: {user.exam_name || 'EXAM'} · {countdown.days} DAYS</div>
              <div>CURVE: DUAL-TRACK EBBINGHAUS · 11 BUNDLED FONTS</div>
              <div>EDITION: ASTRA BROADSIDE SYSTEM</div>
            </div>
          </div>
        </aside>
      </div>,
      document.body
    );

    return (
      <div className="relative z-10 min-h-screen lg:h-screen flex flex-col">
        {/* Top Bold Broadside Exhibition Bar */}
        <header
          className="px-5 sm:px-8 lg:px-10 py-3.5 border-b-[1.5px] flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--shell-bg)' }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className="px-2.5 py-1 font-mono text-xs font-black tracking-wider uppercase cursor-pointer"
              style={{ background: 'var(--brand)', color: '#ffffff' }}
            >
              LIVE POSTER
            </button>
            <span className="font-mono text-xs font-bold tracking-wider uppercase hidden sm:inline">
              ASTRA // {activeMeta.num} {activeMeta.en}
            </span>
          </div>

          {/* Fast Broadside Strip Shortcuts */}
          <nav className="hidden md:flex items-center gap-1.5 font-mono text-xs">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="px-2.5 py-1 font-bold cursor-pointer transition-colors"
                  style={{
                    background: active ? 'var(--dumbar-band-bg)' : 'transparent',
                    color: active ? 'var(--dumbar-band-fg)' : 'var(--text-secondary)',
                  }}
                >
                  {item.short}
                  {item.badge !== undefined && item.badge > 0 ? `(${item.badge})` : ''}
                </button>
              );
            })}
          </nav>

          {/* Right Colophon Drawer Trigger */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenPortal}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[11px] font-bold cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--surface-border)' }}
            >
              <span>{countdown.daysShort}D</span>
              <span style={{ color: 'var(--brand)' }}>· 后台</span>
            </button>
            <button
              type="button"
              onClick={() => setColophonOpen(true)}
              className="px-3.5 py-1.5 font-mono text-xs font-black tracking-wider uppercase inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
              style={{ background: 'var(--dumbar-band-bg)', color: 'var(--dumbar-band-fg)' }}
            >
              <Menu className="w-3.5 h-3.5" />
              <span>[COLOPHON 版记目录]</span>
            </button>
          </div>
        </header>

        {/* Full-Bleed Exhibition Stage */}
        <main key={activeTab} className="flex-1 min-h-0 min-w-0 px-5 sm:px-9 lg:px-12 py-6 sm:py-8 overflow-y-auto dm-page-enter">
          {children}
        </main>

        {colophonPortal}
      </div>
    );
  }

  // ==========================================================================
  // PARADIGM 10: CONTEMPORARY SONG CELADON (Open Moon-White Silk + Solitary Vermilion Dot)
  // ==========================================================================
  if (themeStyle === 'song-celadon') {
    return (
      <div className="relative z-10 min-h-screen lg:h-screen flex flex-col">
        {/* Serene Open Top Bar (1:1 Concept B: Wide-tracked A S T R A + single vermilion dot) */}
        <header className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 pt-6 pb-4 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="inline-flex items-start gap-1.5 cursor-pointer group"
          >
            <span className="font-display text-lg sm:text-xl font-medium tracking-[0.34em]">
              ASTRA
            </span>
            <span
              className="w-2 h-2 rounded-full mt-0.5 shrink-0"
              style={{ background: 'var(--coral)' }}
              aria-hidden="true"
            />
          </button>

          {/* Generously Spaced Open Navigation (Zero box clutter!) */}
          <nav className="flex flex-wrap items-center gap-6 sm:gap-9 text-xs sm:text-sm">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="cursor-pointer transition-colors inline-flex items-center gap-1.5 py-1 relative"
                  style={{
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-[11px] font-mono" style={{ color: 'var(--brand)' }}>
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                  {active && (
                    <span
                      className="absolute left-0 right-0 -bottom-0.5 h-[1.5px]"
                      style={{ background: 'var(--brand)' }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Soft Ru-Ware Celadon Floating Profile Capsule */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenPortal}
              className="px-4 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-all hover:opacity-85 border"
              style={{
                background: 'var(--brand-soft)',
                borderColor: 'var(--surface-border-strong)',
                color: 'var(--text-primary)',
              }}
              title="打开学生个人后台"
            >
              <span>{user.display_name}</span>
              <span className="opacity-50">·</span>
              <span className="font-mono text-[11px]">Day {Math.max(1, user.streak_days)}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="text-xs cursor-pointer hover:underline px-1.5"
              style={{ color: 'var(--text-muted)' }}
              title="切换 / 退出账号"
            >
              退出
            </button>
          </div>
        </header>

        {/* Breathing Moon-White Silk Main Canvas */}
        <main key={activeTab} className="flex-1 min-h-0 min-w-0 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-4 sm:py-6 overflow-y-auto celadon-enter">
          {children}
        </main>
      </div>
    );
  }

  // ==========================================================================
  // PARADIGM 11: A24 / MUBI CINEMA MONOGRAPH (2.39:1 Letterbox + 35mm Filmstrip)
  // ==========================================================================
  if (themeStyle === 'cinema-monograph') {
    const activeIndex = navItems.findIndex((n) => n.id === activeTab);
    return (
      <div className="relative z-10 min-h-screen lg:h-screen flex flex-col cinema-spotlight">
        {/* Top Anamorphic Cinema Header Bar */}
        <header
          className="px-5 sm:px-9 lg:px-12 py-3.5 border-b flex flex-wrap items-center justify-between gap-4 text-xs"
          style={{ borderColor: 'var(--surface-divider)' }}
        >
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="tracking-[0.22em] uppercase cursor-pointer inline-flex items-center gap-2"
          >
            <span className="font-bold">ASTRA</span>
            <span style={{ color: 'var(--text-muted)' }}>MONOGRAPH</span>
          </button>

          <nav className="flex flex-wrap items-center gap-5 sm:gap-8 tracking-[0.14em] uppercase">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="cursor-pointer transition-colors inline-flex items-center gap-1.5"
                  style={{
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="font-mono text-[11px] opacity-80">{item.badge}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Kodak Crimson REC Indicator + Portal Trigger */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onOpenPortal}
              className="inline-flex items-center gap-2 font-mono text-xs tracking-wider cursor-pointer hover:opacity-80"
              title="进入独立学生后台"
            >
              <span className="w-2.5 h-2.5 rounded-full cinema-rec-dot" style={{ background: 'var(--coral)' }} />
              <span style={{ color: 'var(--coral)' }} className="font-semibold">REC</span>
              <span style={{ color: 'var(--text-muted)' }}>· {user.student_code}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="font-mono text-[11px] tracking-widest uppercase cursor-pointer hover:underline"
              style={{ color: 'var(--text-muted)' }}
            >
              EXIT
            </button>
          </div>
        </header>

        {/* Cinema Projection Center Canvas */}
        <main key={activeTab} className="flex-1 min-h-0 min-w-0 w-full max-w-[1440px] mx-auto px-5 sm:px-9 lg:px-12 py-6 overflow-y-auto cinema-dissolve">
          {children}
        </main>

        {/* Bottom 35mm Filmstrip Tick Scrubber + Retention Sparkline */}
        <footer
          className="px-5 sm:px-9 lg:px-12 py-3 border-t flex items-center justify-between gap-6"
          style={{ borderColor: 'var(--surface-divider)' }}
        >
          <div className="flex-1 min-w-0 space-y-1">
            <div className="cinema-ticks w-full" style={{ color: 'var(--text-primary)' }} />
            <div className="flex items-center gap-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {navItems.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="cursor-pointer transition-colors"
                  style={{ color: idx === activeIndex ? 'var(--text-primary)' : 'var(--text-muted)', fontWeight: idx === activeIndex ? 700 : 400 }}
                >
                  {item.num}
                </button>
              ))}
              <span className="hidden sm:inline opacity-60">· {activeMeta.en}</span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-3 shrink-0">
            <svg viewBox="0 0 88 22" className="w-20 h-5">
              <path d="M 2 4 C 14 14, 34 18, 86 19" fill="none" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.4" />
            </svg>
            <span className="font-mono text-[11px] tracking-widest uppercase" style={{ color: 'var(--text-muted)' }}>
              EBBINGHAUS · {countdown.daysShort}D TO EXAM
            </span>
          </div>
        </footer>
      </div>
    );
  }

  // ==========================================================================
  // PARADIGM 12: NOTHING × DAYLIGHT LIVEPAPER (Monochrome Dot Rail + 5x7 Dot-Matrix)
  // ==========================================================================
  if (themeStyle === 'livepaper-dot') {
    const iconFor = (id: NavTab) => {
      if (id === 'dashboard') return <LayoutDashboard className="w-4 h-4" />;
      if (id === 'plan') return <CalendarCheck2 className="w-4 h-4" />;
      if (id === 'review') return <BrainCircuit className="w-4 h-4" />;
      if (id === 'wordbook') return <BookMarked className="w-4 h-4" />;
      if (id === 'game') return <Crosshair className="w-4 h-4" />;
      return <AlertTriangle className="w-4 h-4" />;
    };

    return (
      <div className="relative z-10 min-h-screen lg:h-screen flex flex-col lg:flex-row">
        {/* Left Nothing OS Circular Monochrome Dot-Indicator Rail */}
        <aside
          className="w-full lg:w-[82px] shrink-0 border-b lg:border-b-0 lg:border-r px-3 py-3 lg:py-6 flex lg:flex-col items-center justify-between gap-3"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--sidebar-bg)' }}
        >
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="w-11 h-11 rounded-full border flex items-center justify-center relative cursor-pointer shrink-0"
            style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--surface-bg)' }}
            title="Astra LivePaper"
          >
            <span className="font-mono text-sm font-black">A</span>
            <span className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5" style={{ background: 'var(--brand)' }} />
          </button>

          <nav className="flex lg:flex-col items-center gap-2.5 overflow-x-auto">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="w-11 h-11 rounded-full border flex items-center justify-center relative cursor-pointer transition-all shrink-0"
                  style={{
                    background: active ? 'var(--text-primary)' : 'var(--surface-bg)',
                    color: active ? 'var(--paradigm-canvas)' : 'var(--text-secondary)',
                    borderColor: active ? 'var(--text-primary)' : 'var(--surface-border)',
                  }}
                  title={item.label}
                >
                  {iconFor(item.id)}
                  {active && (
                    <span
                      className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5"
                      style={{ background: 'var(--brand)' }}
                    />
                  )}
                  {!active && item.badge !== undefined && item.badge > 0 && (
                    <span
                      className="min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono font-bold text-white absolute -top-1 -right-1 flex items-center justify-center"
                      style={{ background: 'var(--brand)' }}
                    >
                      {item.badge > 99 ? '99' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex lg:flex-col items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenPortal}
              className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
              title="学生个人后台"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer hover:opacity-80"
              style={{ color: 'var(--brand)' }}
              title="切换 / 退出账号"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* Right LivePaper Canvas + Authentic 5x7 Dot-Matrix Header */}
        <div className="flex-1 min-w-0 lg:h-full flex flex-col">
          <header
            className="px-5 sm:px-8 py-3.5 border-b flex flex-wrap items-center justify-between gap-4"
            style={{ borderColor: 'var(--surface-border)', background: 'var(--shell-bg)' }}
          >
            <div className="flex items-center gap-3.5">
              <DotMatrixText text="ASTRA" dotSize={2.4} gap={1.3} accentLast />
              <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                // LIVEPAPER · {activeMeta.label}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onOpenPortal}
                className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border cursor-pointer"
                style={{ borderColor: 'var(--surface-border)', background: 'var(--surface-bg)' }}
                title="考试倒计时 · 点击自定义"
              >
                <DotMatrixText text={`${countdown.daysShort}D`} dotSize={2.1} gap={1.1} accentLast />
                <span className="text-[11px] font-mono hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
                  {user.display_name}
                </span>
              </button>
            </div>
          </header>

          <main key={activeTab} className="flex-1 min-h-0 min-w-0 px-5 sm:px-8 lg:px-10 py-6 overflow-y-auto livepaper-settle">
            {children}
          </main>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // PARADIGM 13: ARKNIGHTS: ENDFIELD PROTOCOL (Clean-Room White × Graphite Monolith × #FFE600)
  // RADICALLY DISTINCT SHELL: NO centered top nav! Top-left jet-black Endfield plate,
  // right-edge 56px vertical CAD drafting ruler, bottom floating chamfered tactical dock,
  // & live slowly rotating orbital CAD blueprint backdrop.
  // ==========================================================================
  if (themeStyle === 'endfield-protocol') {
    return (
      <div className="relative z-10 min-h-screen lg:h-screen flex flex-col justify-between overflow-x-hidden lg:overflow-hidden">
        {/* Live Animated CAD Blueprint & Slowly Rotating Orbital Reticle Backdrop */}
        <svg
          className="fixed inset-0 w-full h-full pointer-events-none select-none z-0"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {/* Slowly rotating orbital CAD compass ring in upper-right clean-room air */}
          <g className="ef-orbital-spin" opacity="0.28">
            <circle cx="1220" cy="180" r="190" fill="none" stroke="var(--surface-border-strong)" strokeWidth="0.9" strokeDasharray="6 8" />
            <circle cx="1220" cy="180" r="142" fill="none" stroke="var(--surface-divider)" strokeWidth="0.8" />
            <line x1="1220" y1="-26" x2="1220" y2="386" stroke="var(--surface-divider)" strokeWidth="0.7" />
            <line x1="1014" y1="180" x2="1426" y2="180" stroke="var(--surface-divider)" strokeWidth="0.7" />
            <circle cx="1410" cy="180" r="4" fill="var(--ef-yellow)" />
          </g>
          {/* Drafting corner crosshairs */}
          <g stroke="var(--surface-border-strong)" strokeWidth="1" opacity="0.35">
            <path d="M26 78 h12 M32 72 v12" />
            <path d="M1344 78 h12 M1350 72 v12" />
            <path d="M26 798 h12 M32 792 v12" />
          </g>
          <text
            x="40"
            y="815"
            fontFamily="DIN Next LT Pro, Bahnschrift, sans-serif"
            fontSize="112"
            fontWeight="700"
            letterSpacing="14"
            fill="var(--ef-watermark)"
          >
            ENDFIELD // TALOS-II
          </text>
        </svg>

        {/* TOP HEADER STRIP: Left Jet-Black Endfield Monolith Plate + Right Minimal Telemetry (NO Center Nav!) */}
        <header
          className="relative z-10 flex items-stretch justify-between border-b shrink-0"
          style={{ borderColor: 'var(--surface-divider)', background: 'var(--surface-bg)' }}
        >
          <div className="flex items-stretch">
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className="px-5 sm:px-6 py-3 flex items-center gap-3 cursor-pointer"
              style={{ background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}
            >
              <span
                className="w-6 h-6 ef-cut flex items-center justify-center shrink-0"
                style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M4 18L12 4L20 18H15.8L12 11.2L8.2 18H4Z" fill="currentColor" />
                </svg>
              </span>
              <span className="font-display text-xs sm:text-sm font-bold tracking-[0.24em]">
                ENDFIELD // ASTRA
              </span>
            </button>
            <div className="hidden md:flex items-center gap-3 px-4 border-r font-mono text-[11px] tracking-[0.14em]" style={{ borderColor: 'var(--surface-divider)', color: 'var(--text-muted)' }}>
              <span className="w-2 h-2 ef-signal-blink" style={{ background: 'var(--ef-yellow)' }} />
              <ScrambleText text={`DIJIANG OS v5 · ${activeMeta.num} ${activeMeta.en}`} triggerKey={activeTab} />
            </div>
          </div>

          <div className="flex items-center gap-4 px-5 font-mono text-xs tracking-[0.12em]">
            <button
              type="button"
              onClick={onOpenPortal}
              className="cursor-pointer hover:opacity-80 inline-flex items-center gap-2"
              title="进入独立学生后台"
            >
              <span className="px-2 py-0.5 text-[11px] font-bold" style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}>
                T-{countdown.daysShort}D
              </span>
              <span className="hidden sm:inline font-medium">{user.display_name}</span>
              <span className="hidden md:inline" style={{ color: 'var(--text-muted)' }}>// {user.student_code}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-2.5 py-1 border font-bold cursor-pointer hover:opacity-75"
              style={{ borderColor: 'var(--surface-border-strong)', color: 'var(--text-primary)' }}
              title="切换 / 退出账号"
            >
              EXIT
            </button>
          </div>
        </header>

        {/* MIDDLE BODY: Left Pure Scrollable CAD Canvas + Right-Edge 54px Vertical Telemetry Ruler */}
        <div className="relative z-10 flex-1 min-h-0 flex overflow-x-hidden">
          <div className="relative flex-1 min-h-0 min-w-0 flex flex-col overflow-x-hidden">
            <div key={`scan-${activeTab}`} className="ef-scan-bar" />
            <main className="flex-1 min-h-0 min-w-0 px-5 sm:px-8 lg:px-10 py-6 overflow-y-auto">
              <div key={activeTab} className="ef-shutter">
                {children}
              </div>
            </main>
          </div>

          {/* Right-Edge Vertical CAD Coordinate & Axis Ruler (Desktop) */}
          <aside
            className="hidden lg:flex w-[52px] shrink-0 border-l py-5 flex-col items-center justify-between font-mono text-[10px]"
            style={{ borderColor: 'var(--surface-divider)', background: 'var(--sidebar-bg)', color: 'var(--text-muted)' }}
          >
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>+00</span>
            <div className="tdc-vertical tracking-[0.26em] uppercase opacity-75">
              TALOS-II · SECTOR 04 · PRTS
            </div>
            <button
              type="button"
              onClick={onOpenPortal}
              className="w-8 h-8 border flex items-center justify-center cursor-pointer ef-target-lock"
              style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--surface-card)', color: 'var(--text-primary)' }}
              title="系统设定 / 个人后台"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </aside>
        </div>

        {/* BOTTOM FLOATING CHAMFERED PROTOCOL COMMAND DOCK (Signature Endfield Bottom Tactical Bar!) */}
        <footer
          className="relative z-20 border-t px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--surface-bg-strong)' }}
        >
          <div className="hidden xl:flex items-center gap-3 font-mono text-[11px] tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>
            <span className="w-8 h-2.5 ef-hazard-stripe inline-block" />
            <span>COORD 00.00°T // TALOS-II</span>
          </div>

          {/* Beveled Industrial Module Dock Tabs */}
          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2 mx-auto xl:mx-0 font-mono text-xs tracking-[0.12em] uppercase">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`ef-target-lock ef-cut px-3.5 sm:px-4 py-2 font-bold cursor-pointer inline-flex items-center gap-1.5 border ${
                    active ? 'is-locked' : ''
                  }`}
                  style={
                    active
                      ? {
                          background: 'var(--ef-yellow)',
                          color: 'var(--ef-yellow-ink)',
                          borderColor: 'var(--ef-monolith)',
                        }
                      : {
                          background: 'var(--surface-card)',
                          color: 'var(--text-primary)',
                          borderColor: 'var(--surface-border)',
                        }
                  }
                >
                  <span className="opacity-65">{item.num}</span>
                  <span>{item.short}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className="px-1.5 py-0 text-[10px] font-bold"
                      style={{
                        background: active ? 'var(--ef-monolith)' : 'var(--coral)',
                        color: active ? 'var(--ef-yellow)' : '#ffffff',
                      }}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span>STREAK {user.streak_days}D</span>
            <span>·</span>
            <span>COINS {user.coins}</span>
          </div>
        </footer>
      </div>
    );
  }

  // ==========================================================================
  // CLASSIC 4 STYLES (Neumorphism, Liquid Glass, Flat, Geometric)
  // ==========================================================================
  return (
    <div className="relative z-10 min-h-screen lg:h-screen p-2.5 sm:p-5 lg:p-6 flex justify-center items-stretch">
      <div className="w-full max-w-[1440px] lg:h-full astra-shell astra-glass-shimmer rounded-[32px] overflow-hidden flex flex-col lg:flex-row">
        <Sidebar
          user={user}
          activeTab={activeTab}
          dueReviewCount={dueReviewCount}
          wrongbookCount={wrongbookCount}
          onSelectTab={onSelectTab}
          onOpenPortal={onOpenPortal}
          onLogout={onLogout}
        />
        <main key={activeTab} className="flex-1 min-h-0 min-w-0 p-5 sm:p-7 lg:p-8 overflow-y-auto astra-enter">
          {children}
        </main>
      </div>
    </div>
  );
};
