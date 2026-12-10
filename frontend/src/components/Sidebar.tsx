import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  BrainCircuit,
  CalendarCheck2,
  Crosshair,
  LayoutDashboard,
  LogOut,
  SlidersHorizontal,
} from 'lucide-react';
import type { NavTab, User } from '../types';
import { UserAvatar } from './UserAvatar';

interface Props {
  user: User;
  activeTab: NavTab;
  dueReviewCount: number;
  wrongbookCount: number;
  onSelectTab: (tab: NavTab) => void;
  onOpenPortal: () => void;
  onLogout: () => void;
}

function computeCountdown(targetDateStr: string) {
  const target = new Date(`${targetDateStr || '2027-06-07'}T09:00:00`).getTime();
  const diff = Math.max(0, target - Date.now());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return {
    days: String(Math.min(999, days)).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
  };
}

export const Sidebar: React.FC<Props> = ({
  user,
  activeTab,
  dueReviewCount,
  wrongbookCount,
  onSelectTab,
  onOpenPortal,
  onLogout,
}) => {
  const [countdown, setCountdown] = useState(() => computeCountdown(user.exam_date));

  useEffect(() => {
    setCountdown(computeCountdown(user.exam_date));
    const t = setInterval(() => setCountdown(computeCountdown(user.exam_date)), 30000);
    return () => clearInterval(t);
  }, [user.exam_date]);

  const studyNav: { id: NavTab; label: string; icon: React.ReactNode; badge?: number; pillText?: string; badgeBg?: string }[] = [
    { id: 'dashboard', label: '学习概览', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'plan', label: '每日计划', icon: <CalendarCheck2 className="w-4 h-4" /> },
    {
      id: 'review',
      label: '智能复习',
      icon: <BrainCircuit className="w-4 h-4" />,
      badge: dueReviewCount,
      badgeBg: 'var(--brand)',
    },
    { id: 'wordbook', label: '词句本', icon: <BookMarked className="w-4 h-4" /> },
    {
      id: 'wrongbook',
      label: '错词本',
      icon: <AlertTriangle className="w-4 h-4" />,
      badge: wrongbookCount,
      badgeBg: 'var(--coral)',
    },
    {
      id: 'game',
      label: '词战略',
      icon: <Crosshair className="w-4 h-4" />,
      pillText: 'IS',
    },
  ];

  return (
    <aside className="astra-sidebar w-full lg:w-[244px] shrink-0 flex flex-col justify-between p-4 lg:p-5">
      <div>
        {/* Brand Header */}
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className="flex items-center gap-2.5 px-2 mb-5 cursor-pointer group"
        >
          <div
            className="astra-squircle w-9 h-9 text-white transition-transform group-hover:scale-105"
            style={{ background: 'linear-gradient(135deg, #ff8562, #6d55fa)' }}
          >
            <BookOpen className="w-4.5 h-4.5" />
          </div>
          <div className="text-left leading-tight">
            <div className="font-display text-lg font-extrabold tracking-tight">Astra</div>
            <div className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--text-muted)' }}>
              Vocabulary
            </div>
          </div>
        </button>

        {/* Primary Study Navigation */}
        <nav className="space-y-1">
          {studyNav.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-2xl text-sm font-semibold flex items-center justify-between transition-all cursor-pointer ${
                  active ? 'astra-nav-active' : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
                style={!active ? { color: 'var(--text-secondary)' } : undefined}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 ? (
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white leading-none"
                    style={{ background: item.badgeBg || 'var(--brand)' }}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : item.pillText ? (
                  <span
                    className="px-1.5 py-0.5 rounded font-mono text-[10px] font-black leading-none"
                    style={{ background: '#141518', color: '#ffe600' }}
                  >
                    {item.pillText}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Independent Student Backend Entry + Logout */}
        <div className="mt-4 pt-4 border-t space-y-1" style={{ borderColor: 'var(--surface-border)' }}>
          <button
            type="button"
            onClick={onOpenPortal}
            className="w-full px-3.5 py-2.5 rounded-2xl text-sm font-semibold flex items-center justify-between transition-all cursor-pointer hover:bg-black/5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span className="flex items-center gap-3">
              <SlidersHorizontal className="w-4 h-4" />
              <span>学生后台</span>
            </span>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}
            >
              独立中心
            </span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full px-3.5 py-2 rounded-2xl text-sm font-semibold flex items-center gap-3 transition-all cursor-pointer hover:bg-black/5"
            style={{ color: 'var(--coral)' }}
          >
            <LogOut className="w-4 h-4" />
            <span>切换 / 退出账号</span>
          </button>
        </div>
      </div>

      {/* Bottom: Signature Dark Flip-Clock Exam Countdown + Custom Student Profile Card */}
      <div className="mt-4 space-y-3">
        <button
          type="button"
          onClick={onOpenPortal}
          className="w-full astra-flip-widget rounded-2xl p-3.5 text-left cursor-pointer hover:scale-[1.01] transition-transform"
          title="点击在学生后台自定义考试倒计时"
        >
          <div className="text-[11px] font-medium text-white/75 text-center mb-2 truncate">
            {user.exam_name || '目标考试倒计时'}
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            {[
              { val: countdown.days, label: 'DAYS' },
              { val: countdown.hours, label: 'HOURS' },
              { val: countdown.mins, label: 'MIN' },
            ].map((cell) => (
              <div key={cell.label}>
                <div className="astra-flip-digit rounded-lg py-1 font-mono text-sm font-extrabold tracking-wider text-white">
                  {cell.val}
                </div>
                <div className="text-[9px] text-white/45 mt-1 font-semibold tracking-wider">
                  {cell.label}
                </div>
              </div>
            ))}
          </div>
        </button>

        {/* Student Profile Trigger -> opens Independent Student Backend */}
        <button
          type="button"
          onClick={onOpenPortal}
          className="w-full flex items-center gap-3 p-1.5 rounded-2xl hover:bg-black/5 transition-colors cursor-pointer text-left"
          title="进入独立学生后台（自定义头像 / ID / 弥散背景 / 词库管理）"
        >
          <UserAvatar avatar={user.avatar} name={user.display_name} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold truncate">{user.display_name}</div>
            <div className="text-[11px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
              {user.student_code}
            </div>
          </div>
        </button>
      </div>
    </aside>
  );
};
