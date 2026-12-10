import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Camera,
  CheckCircle2,
  Database,
  Download,
  Gauge,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Palette,
  Save,
  Shield,
  Trash2,
  Type,
  UserCircle2,
  Zap,
} from 'lucide-react';
import { api } from '../lib/api';
import { AVATAR_PRESETS, FONT_OPTIONS, GRADIENT_PRESETS, STYLE_OPTIONS, compressImageToDataUrl } from '../lib/presets';
import type { AccentType, AnimIntensity, DiagnosticsResponse, PortalSection, ReportResponse, ThemeMode, ThemeStyle, User } from '../types';
import { AdminWordbookView } from './AdminWordbookView';
import { DotMatrixRing, DotMatrixText } from './DotMatrixDisplay';
import { LearningDiagnosticsPanel } from './LearningDiagnosticsPanel';
import { UserAvatar } from './UserAvatar';

interface Props {
  user: User;
  initialSection?: PortalSection;
  onSectionChange?: (section: PortalSection) => void;
  onUserUpdated: (user: User) => void;
  onWordbooksChanged: () => void;
  onBackToStudy: () => void;
  onLogout: () => void;
}

export const StudentBackendView: React.FC<Props> = ({
  user,
  initialSection = 'profile',
  onSectionChange,
  onUserUpdated,
  onWordbooksChanged,
  onBackToStudy,
  onLogout,
}) => {
  const [section, setSection] = useState<PortalSection>(initialSection);

  const selectSection = (next: PortalSection) => {
    setSection(next);
    onSectionChange?.(next);
  };

  const draftKey = `astra_profile_draft_${user.id}`;
  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(draftKey);
      return raw ? (JSON.parse(raw) as Partial<User>) : null;
    } catch {
      return null;
    }
  };
  const initialDraft = loadDraft();

  // Profile fields (restores unsaved draft automatically if page refreshed mid-edit)
  const [displayName, setDisplayName] = useState(initialDraft?.display_name ?? user.display_name);
  const [studentCode, setStudentCode] = useState(initialDraft?.student_code ?? user.student_code);
  const [bio, setBio] = useState(initialDraft?.bio ?? user.bio);
  const [avatar, setAvatar] = useState(user.avatar);
  const [dailyGoal, setDailyGoal] = useState(initialDraft?.daily_goal ?? user.daily_goal);
  const [accent, setAccent] = useState<AccentType>((initialDraft?.accent as AccentType) ?? user.accent);
  const [examName, setExamName] = useState(initialDraft?.exam_name ?? user.exam_name);
  const [examDate, setExamDate] = useState(initialDraft?.exam_date ?? user.exam_date);

  // Appearance & Animation fields
  const [themeStyle, setThemeStyle] = useState<ThemeStyle>(user.theme_style);
  const [themeMode, setThemeMode] = useState<ThemeMode>(user.theme_mode);
  const [gradientPreset, setGradientPreset] = useState(user.gradient_preset);
  const [customBg, setCustomBg] = useState(user.custom_bg);
  const [bgBlur, setBgBlur] = useState(user.bg_blur);
  const [animSpeed, setAnimSpeed] = useState(user.anim_speed ?? 1.0);
  const [animIntensity, setAnimIntensity] = useState<AnimIntensity>(user.anim_intensity || 'subtle');
  const [animSpecular, setAnimSpecular] = useState(user.anim_specular ?? true);
  const [animAmbient, setAnimAmbient] = useState(user.anim_ambient ?? true);
  const [fontFamily, setFontFamily] = useState(user.font_family || 'plus-jakarta-sans');
  const [fontFilter, setFontFilter] = useState<'all' | 'sans' | 'serif'>('all');
  const [motionDemoKey, setMotionDemoKey] = useState(0);

  // Security fields
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');

  // Analytics report & behavior diagnostics
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsResponse | null>(null);
  const [reportSubTab, setReportSubTab] = useState<'diagnostics' | 'overview'>('diagnostics');

  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const draft = loadDraft();
    setDisplayName(draft?.display_name ?? user.display_name);
    setStudentCode(draft?.student_code ?? user.student_code);
    setBio(draft?.bio ?? user.bio);
    setAvatar(user.avatar);
    setDailyGoal(draft?.daily_goal ?? user.daily_goal);
    setAccent((draft?.accent as AccentType) ?? user.accent);
    setExamName(draft?.exam_name ?? user.exam_name);
    setExamDate(draft?.exam_date ?? user.exam_date);
    setThemeStyle(user.theme_style);
    setThemeMode(user.theme_mode);
    setGradientPreset(user.gradient_preset);
    setCustomBg(user.custom_bg);
    setBgBlur(user.bg_blur);
    setAnimSpeed(user.anim_speed ?? 1.0);
    setAnimIntensity(user.anim_intensity || 'subtle');
    setAnimSpecular(user.anim_specular ?? true);
    setAnimAmbient(user.anim_ambient ?? true);
    setFontFamily(user.font_family || 'plus-jakarta-sans');
  }, [user]);

  // Auto-save unsaved profile edits locally so accidental refresh never causes lost form edits
  useEffect(() => {
    const isDirty =
      displayName !== user.display_name ||
      studentCode !== user.student_code ||
      bio !== user.bio ||
      dailyGoal !== user.daily_goal ||
      accent !== user.accent ||
      examName !== user.exam_name ||
      examDate !== user.exam_date;
    try {
      if (isDirty) {
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            display_name: displayName,
            student_code: studentCode,
            bio,
            daily_goal: dailyGoal,
            accent,
            exam_name: examName,
            exam_date: examDate,
          })
        );
      } else {
        localStorage.removeItem(draftKey);
      }
    } catch {
      // ignore storage errors
    }
  }, [draftKey, displayName, studentCode, bio, dailyGoal, accent, examName, examDate, user]);

  useEffect(() => {
    if (section === 'report' || section === 'profile') {
      api.getReport()
        .then((res) => setReport(res))
        .catch(() => {});
    }
    if (section === 'report') {
      api.getDiagnostics()
        .then((res) => setDiagnostics(res))
        .catch(() => {});
    }
  }, [section, user.share_lexeme_memory]);

  const showToast = (msg: string, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 2800);
  };

  const persistPatch = async (patch: Parameters<typeof api.updatePreferences>[0], successText?: string) => {
    setSaving(true);
    try {
      const res = await api.updatePreferences(patch);
      onUserUpdated(res.user);
      if (successText) showToast(successText);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '保存失败', true);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 256, 256, 0.86);
      setAvatar(dataUrl);
      await persistPatch({ avatar: dataUrl }, '自定义头像已上传并保存！');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '头像处理失败', true);
    }
  };

  const handleWallpaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1600, 1000, 0.82);
      setCustomBg(dataUrl);
      await persistPatch({ custom_bg: dataUrl }, '自定义壁纸已应用！推荐搭配「液态玻璃」风格效果最佳');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '壁纸处理失败', true);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    await persistPatch(
      {
        display_name: displayName,
        student_code: studentCode,
        bio,
        avatar,
        daily_goal: dailyGoal,
        accent,
        exam_name: examName,
        exam_date: examDate,
      },
      '学生个人档案、自定义 ID 与考试倒计时已更新！'
    );
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.changePassword(oldPwd, newPwd);
      setOldPwd('');
      setNewPwd('');
      showToast('账号密码修改成功！');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '密码修改失败', true);
    }
  };

  const portalNav: { id: PortalSection; label: string; desc: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: '身份档案 & 头像', desc: '头像 / ID / 考试倒计时', icon: <UserCircle2 className="w-4 h-4" /> },
    { id: 'appearance', label: '风格、字体与动效', desc: '12大风格 / 英文字体 / 动效', icon: <Palette className="w-4 h-4" /> },
    { id: 'report', label: '学情与行为诊断', desc: '认拼落差 / 错拼模式 / 90日预测', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'wordbooks', label: '词库导入与挂载', desc: '本地词本 / CSV / Excel', icon: <Database className="w-4 h-4" /> },
    { id: 'security', label: '账号安全与备份', desc: '修改密码 / 数据导出', icon: <Shield className="w-4 h-4" /> },
  ];

  const maxLog = Math.max(1, ...(report?.daily_logs || []).map((l) => l.new_words + l.reviewed_words));

  return (
    <div className="relative z-10 min-h-screen lg:h-screen p-3 sm:p-6 flex items-stretch justify-center">
      <div className="w-full max-w-[1380px] lg:h-full astra-shell astra-glass-shimmer rounded-[32px] overflow-hidden flex flex-col">
        {/* Independent Portal Top Header */}
        <header
          className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b"
          style={{ borderColor: 'var(--surface-border)', background: 'var(--sidebar-bg)' }}
        >
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToStudy}
              className="astra-btn astra-btn-secondary px-4 py-2 text-xs sm:text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>返回学习空间</span>
            </button>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--brand)' }}>
                ASTRA STUDENT PORTAL · 独立学生后台
              </div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
                个人中心与工作台定制
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {toast && (
              <div
                className="px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5"
                style={{
                  background: toast.err ? 'var(--danger-soft)' : 'var(--success-soft)',
                  color: toast.err ? 'var(--danger)' : 'var(--success)',
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{toast.msg}</span>
              </div>
            )}
            <div className="flex items-center gap-2.5 astra-card rounded-full pl-1.5 pr-4 py-1">
              <UserAvatar avatar={avatar} name={displayName} size="xs" />
              <span className="text-xs font-bold">{displayName}</span>
              <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                {studentCode}
              </span>
            </div>
          </div>
        </header>

        {/* Independent Portal Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Left Sub-Navigation */}
          <aside className="astra-sidebar w-full lg:w-[250px] shrink-0 p-5 flex flex-col justify-between">
            <nav className="space-y-1.5">
              {portalNav.map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSection(item.id)}
                    className={`w-full px-3.5 py-3 rounded-2xl text-left flex items-center gap-3 transition-all cursor-pointer ${
                      active ? 'astra-nav-active' : 'hover:bg-black/5'
                    }`}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold leading-tight">{item.label}</div>
                      <div className="text-[11px] opacity-70 truncate mt-0.5">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="mt-6 pt-4 border-t text-xs space-y-2" style={{ borderColor: 'var(--surface-border)', color: 'var(--text-muted)' }}>
              <div>登录用户名：@{user.username}</div>
              <div>账户金币：{user.coins} · 连续 {user.streak_days} 天</div>
              <button
                type="button"
                onClick={onLogout}
                className="text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--coral)' }}
              >
                切换其他本地账号 →
              </button>
            </div>
          </aside>

          {/* Right Main Portal Workspace */}
          <div className="flex-1 p-6 sm:p-8 overflow-y-auto">
            {/* ==================== SECTION 1: PROFILE, AVATAR & CUSTOM ID ==================== */}
            {section === 'profile' && (
              <div className="max-w-3xl space-y-6">
                <div>
                  <h2 className="text-xl font-extrabold">个人身份档案 · 头像与专属 ID</h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    高度自定义你的学生头像、显示昵称、学生 ID 编号、签名与侧边栏翻页倒计时目标
                  </p>
                </div>

                {/* Avatar Upload + Preset Picker */}
                <div className="astra-panel rounded-3xl p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <div className="relative group w-fit">
                      <UserAvatar avatar={avatar} name={displayName} size="xl" />
                      <label className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full astra-btn-primary flex items-center justify-center cursor-pointer shadow-md">
                        <Camera className="w-4 h-4" />
                        <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                      </label>
                    </div>

                    <div className="space-y-2 flex-1">
                      <div className="text-base font-extrabold">{displayName}</div>
                      <div className="text-xs font-mono" style={{ color: 'var(--brand)' }}>
                        ID: {studentCode} · @{user.username}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <label className="astra-btn astra-btn-primary px-4 py-2 text-xs cursor-pointer">
                          <Camera className="w-3.5 h-3.5" />
                          <span>上传本地图片作为头像</span>
                          <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold mb-2.5" style={{ color: 'var(--text-secondary)' }}>
                      或选择精选弥散艺术头像：
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {AVATAR_PRESETS.map((p) => {
                        const selected = avatar === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setAvatar(p.id);
                              void persistPatch({ avatar: p.id }, `已切换头像为「${p.label}」`);
                            }}
                            className="flex flex-col items-center gap-1 cursor-pointer"
                            title={p.label}
                          >
                            <div
                              className="w-11 h-11 rounded-full flex items-center justify-center text-white text-lg font-bold transition-transform hover:scale-105"
                              style={{
                                background: p.bg,
                                boxShadow: selected ? '0 0 0 3px var(--brand)' : 'none',
                              }}
                            >
                              {p.emoji}
                            </div>
                            <span className="text-[10px]" style={{ color: selected ? 'var(--brand)' : 'var(--text-muted)' }}>
                              {p.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Identity & Exam Countdown Form */}
                <form onSubmit={handleSaveProfile} className="astra-panel rounded-3xl p-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        学生昵称
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full astra-inset rounded-xl px-4 py-2.5 text-sm outline-none"
                        style={{ color: 'var(--text-primary)' }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        自定义学生 ID（展示在侧栏与报告）
                      </label>
                      <input
                        type="text"
                        required
                        value={studentCode}
                        onChange={(e) => setStudentCode(e.target.value)}
                        placeholder="例如：ASTRA-2027"
                        className="w-full astra-inset rounded-xl px-4 py-2.5 text-sm font-mono outline-none"
                        style={{ color: 'var(--text-primary)' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                      个性签名 / 备考宣言
                    </label>
                    <input
                      type="text"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="例如：2027 高考英语 145+ 冲刺"
                      className="w-full astra-inset rounded-xl px-4 py-2.5 text-sm outline-none"
                      style={{ color: 'var(--text-primary)' }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        侧栏翻页时钟 · 考试倒计时标题
                      </label>
                      <input
                        type="text"
                        value={examName}
                        onChange={(e) => setExamName(e.target.value)}
                        placeholder="例如：高考英语倒计时 / 雅思考试"
                        className="w-full astra-inset rounded-xl px-4 py-2.5 text-sm outline-none"
                        style={{ color: 'var(--text-primary)' }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        目标考试日期
                      </label>
                      <input
                        type="date"
                        value={examDate}
                        onChange={(e) => setExamDate(e.target.value)}
                        className="w-full astra-inset rounded-xl px-4 py-2.5 text-sm outline-none"
                        style={{ color: 'var(--text-primary)' }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        每日学习目标（词数）
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={200}
                        value={dailyGoal}
                        onChange={(e) => setDailyGoal(Number(e.target.value))}
                        className="w-full astra-inset rounded-xl px-4 py-2.5 text-sm outline-none"
                        style={{ color: 'var(--text-primary)' }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        默认单词发音
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['us', 'uk'] as AccentType[]).map((a) => (
                          <button
                            key={a}
                            type="button"
                            onClick={() => setAccent(a)}
                            className={`py-2.5 rounded-xl text-xs font-bold cursor-pointer ${accent === a ? 'astra-btn-primary' : 'astra-btn-secondary'}`}
                          >
                            {a === 'us' ? '美音 US (推荐)' : '英音 UK'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Cross-Book Global Lexeme Memory Sharing Switch */}
                  <div
                    className="astra-inset rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border"
                    style={{ borderColor: 'var(--surface-border)' }}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-extrabold">
                          跨词库记忆共享（Global Lexeme）
                        </span>
                        <span
                          className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            background: user.share_lexeme_memory !== false ? 'var(--success-soft)' : 'var(--surface-border)',
                            color: user.share_lexeme_memory !== false ? 'var(--success)' : 'var(--text-muted)',
                          }}
                        >
                          {user.share_lexeme_memory !== false ? '已开启 · 全局同步' : '已关闭 · 分词书独立'}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        开启后，高考 / 四六级 / 雅思 / 托福 / GRE 间的相同单词共享基础艾宾浩斯记忆与错词状态，切换词书无需重复背诵已掌握基础词，同时仍保留各考纲独立释义与例句。
                      </p>
                      {report?.overview?.unique_lexemes_learned !== undefined && (
                        <div className="font-mono text-[11px] pt-0.5" style={{ color: 'var(--brand)' }}>
                          当前全局去重已学 {report.overview.unique_lexemes_learned} 词 · 自动跨词书映射 {report.overview.cross_book_mapped_entries ?? report.overview.unique_lexemes_learned} 条考纲词条
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        const next = user.share_lexeme_memory === false;
                        await persistPatch(
                          { share_lexeme_memory: next },
                          next ? '已开启跨词库记忆共享（Global Lexeme）' : '已切换为各词书独立记录进度'
                        );
                        onWordbooksChanged();
                      }}
                      className={`shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                        user.share_lexeme_memory !== false ? 'astra-btn-primary' : 'astra-btn-secondary'
                      }`}
                    >
                      {user.share_lexeme_memory !== false ? '切换为分词书独立' : '开启跨词库共享'}
                    </button>
                  </div>

                  <div className="pt-2">
                    <button type="submit" disabled={saving} className="astra-btn astra-btn-primary px-6 py-3 text-sm">
                      <Save className="w-4 h-4" />
                      <span>保存身份与学习偏好</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ==================== SECTION 2: 12 STYLES (8 PARADIGMS + 4 CLASSIC), ANIMATION PARAMS, FONTS & WALLPAPER ==================== */}
            {section === 'appearance' && (
              <div className="max-w-4xl space-y-6 astra-enter">
                <div>
                  <h2 className="font-display text-xl font-extrabold">视觉美学与动效工坊 · 12 大风格 / 动画参数 / 11 套英文字体 / 壁纸</h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    包含 8 套重构导航、首页与背词舞台的策展建筑范式 + 4 套经典材质体系，动效与字体实时生效并独立持久化到当前账号
                  </p>
                </div>

                {/* 12 Visual Design Systems: 8 Architectural Paradigms + 4 Classic Material Systems */}
                <div className="astra-panel rounded-3xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold flex items-center gap-2">
                        <Layers className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                        策展与建筑级范式 · 8 套（重构空间骨架 + 专属首页 + 背词舞台 + 专属动效）
                      </div>
                      <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        切换后将彻底重构全局导航位置、页面排印与 StudyArena 交互物理（均支持明暗双色）
                      </p>
                    </div>
                    <div className="astra-inset rounded-full p-1 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setThemeMode('light');
                          void persistPatch({ theme_mode: 'light' }, '已切换为浅色模式');
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${themeMode === 'light' ? 'astra-nav-active' : ''}`}
                        style={themeMode !== 'light' ? { color: 'var(--text-secondary)' } : undefined}
                      >
                        浅色 Light
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setThemeMode('dark');
                          void persistPatch({ theme_mode: 'dark' }, '已切换为深色模式');
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${themeMode === 'dark' ? 'astra-nav-active' : ''}`}
                        style={themeMode !== 'dark' ? { color: 'var(--text-secondary)' } : undefined}
                      >
                        深色 Dark
                      </button>
                    </div>
                  </div>

                  {/* Group 1: 7 Breakthrough Architectural Paradigms */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {STYLE_OPTIONS.filter((s) => s.group === 'paradigm').map((opt) => {
                      const active = themeStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setThemeStyle(opt.id);
                            const nextFont = opt.recommendedFont || fontFamily;
                            if (opt.recommendedFont) setFontFamily(opt.recommendedFont);
                            if (opt.id === 'cinema-monograph') {
                              setThemeMode('dark');
                              void persistPatch(
                                { theme_style: opt.id, theme_mode: 'dark', font_family: nextFont },
                                `已切换至「${opt.name}」（暗夜银幕 + Newsreader 排印）`
                              );
                            } else if (opt.id === 'endfield-protocol') {
                              setThemeMode('light');
                              void persistPatch(
                                { theme_style: opt.id, theme_mode: 'light', font_family: nextFont },
                                `已切换至「${opt.name}」（默认帝江号洁净白 × 石墨黑块 × 警示黄 #FFE600，支持切深色）`
                              );
                            } else if (opt.id === 'song-celadon' || opt.id === 'livepaper-dot') {
                              setThemeMode('light');
                              void persistPatch(
                                { theme_style: opt.id, theme_mode: 'light', font_family: nextFont },
                                `已切换至「${opt.name}」（已自动匹配专属排印字体，支持自由微调）`
                              );
                            } else {
                              void persistPatch(
                                { theme_style: opt.id, ...(opt.recommendedFont ? { font_family: nextFont } : {}) },
                                `已切换至策展范式「${opt.name}」`
                              );
                            }
                          }}
                          className="astra-card astra-card-interactive p-4 rounded-2xl text-left cursor-pointer transition-all space-y-3"
                          style={{
                            color: 'var(--text-primary)',
                            borderColor: active ? 'var(--brand)' : undefined,
                            boxShadow: active ? '0 0 0 2px var(--brand)' : undefined,
                          }}
                        >
                          {/* Bespoke Mini Architectural Wireframe Preview */}
                          {opt.id === 'editorial' && (
                            <div
                              className="h-16 w-full p-2.5 flex flex-col justify-between"
                              style={{ background: '#f5efe6', color: '#171412', border: '1px solid rgba(23,20,18,0.28)' }}
                            >
                              <div className="flex items-center justify-between border-b pb-1" style={{ borderColor: 'rgba(23,20,18,0.35)' }}>
                                <span className="font-serif text-[10px] font-bold">THE ASTRA LEXICON</span>
                                <span className="font-mono text-[9px]" style={{ color: '#c04322' }}>VOL. IV</span>
                              </div>
                              <div className="grid grid-cols-12 gap-2 items-end">
                                <div className="col-span-7 font-serif text-base font-bold leading-none italic">re·sil·ient</div>
                                <div className="col-span-5 border-l pl-2 space-y-1" style={{ borderColor: 'rgba(23,20,18,0.22)' }}>
                                  <div className="h-1 w-full bg-[#171412]/30" />
                                  <div className="h-1 w-3/4 bg-[#c04322]" />
                                </div>
                              </div>
                            </div>
                          )}

                          {opt.id === 'arch-deck' && (
                            <div
                              className="h-16 w-full grid grid-cols-12 overflow-hidden"
                              style={{ background: '#f3f1eb', color: '#111214', border: '1.5px solid #141518' }}
                            >
                              <div className="col-span-4 border-r-[1.5px] border-[#141518] flex flex-col justify-between p-1.5">
                                <span className="font-black text-sm leading-none">A<span style={{ color: '#1b4dff' }}>.</span></span>
                                <div className="h-2.5 w-full bg-[#141518]" />
                              </div>
                              <div className="col-span-8 p-2 relative flex items-center justify-center">
                                <div className="w-24 h-9 bg-[#fcfbf8] border border-[#141518] -rotate-2 absolute opacity-60" />
                                <div className="w-24 h-9 bg-[#fcfbf8] border-[1.5px] border-[#141518] relative z-10 px-2 py-1 flex flex-col justify-between">
                                  <div className="h-0.5 w-full bg-[#d92b2b]" />
                                  <div className="font-mono text-[9px] font-bold">DECK #01</div>
                                </div>
                              </div>
                            </div>
                          )}

                          {opt.id === 'tokyo-tdc' && (
                            <div
                              className="h-16 w-full flex overflow-hidden"
                              style={{
                                backgroundColor: '#f6f4ee',
                                backgroundImage: 'linear-gradient(to right, rgba(27,26,24,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(27,26,24,0.08) 1px, transparent 1px)',
                                backgroundSize: '12px 12px',
                                color: '#1b1a18',
                                border: '1px solid rgba(27,26,24,0.28)',
                              }}
                            >
                              <div className="w-5 border-r border-black/15 flex items-center justify-center font-mono text-[8px] opacity-60">01</div>
                              <div className="flex-1 p-2 flex items-center justify-between">
                                <span className="font-serif text-sm font-bold">词章 · Ma</span>
                                <span className="px-1 py-0.5 text-[9px] font-bold border" style={{ borderColor: '#c43728', color: '#c43728' }}>熟印</span>
                              </div>
                              <div className="w-7 border-l border-black/15 bg-[#fbf9f4] flex items-center justify-center text-[9px] font-bold tdc-vertical">
                                竖排脊
                              </div>
                            </div>
                          )}

                          {opt.id === 'dumbar-poster' && (
                            <div
                              className="h-16 w-full p-2 flex flex-col justify-center gap-1"
                              style={{ background: '#efece6', color: '#141413', border: '1.5px solid #141413' }}
                            >
                              <div className="w-4/5 px-2 py-0.5 text-[10px] font-black tracking-tight" style={{ background: '#141413', color: '#f5f2eb' }}>RE</div>
                              <div className="w-4/5 ml-auto px-2 py-0.5 text-[10px] font-black tracking-tight flex justify-between" style={{ background: '#e54819', color: '#ffffff' }}>
                                <span>SIL</span>
                                <span className="font-mono text-[8px]">COLOPHON</span>
                              </div>
                              <div className="w-3/4 mx-auto px-2 py-0.5 text-[10px] font-black tracking-tight" style={{ background: '#141413', color: '#f5f2eb' }}>IENT</div>
                            </div>
                          )}

                          {opt.id === 'song-celadon' && (
                            <div
                              className="h-16 w-full p-2.5 flex flex-col justify-between overflow-hidden rounded-lg"
                              style={{
                                background:
                                  'radial-gradient(ellipse 65% 65% at 28% 55%, rgba(176, 206, 209, 0.48), transparent 72%), #f5f4ef',
                                color: '#1e2324',
                                border: '1px solid rgba(95, 132, 137, 0.25)',
                              }}
                            >
                              <div className="flex items-center justify-between text-[9px]">
                                <span className="tracking-[0.34em] font-semibold inline-flex items-center gap-1">
                                  ASTRA
                                  <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: '#c43d2c' }} />
                                </span>
                                <span className="px-1.5 py-0.5 rounded-full text-[8px]" style={{ background: 'rgba(176,206,209,0.42)', color: '#46686c' }}>
                                  天青素瓷
                                </span>
                              </div>
                              <div className="grid grid-cols-12 gap-2 items-center">
                                <div className="col-span-7 space-y-1">
                                  <div className="font-serif text-sm font-medium leading-none tracking-tight">ephemeral</div>
                                  <div
                                    className="h-2 w-11/12 rounded-sm"
                                    style={{ background: 'linear-gradient(90deg, rgba(176,206,209,0.7), transparent)' }}
                                  />
                                </div>
                                <div
                                  className="col-span-5 rounded-md bg-white/90 px-2 py-1 border flex flex-col justify-between"
                                  style={{ borderColor: 'rgba(30,35,36,0.08)', boxShadow: '0 6px 14px -8px rgba(40,62,66,0.22)' }}
                                >
                                  <svg viewBox="0 0 40 12" className="w-full h-3">
                                    <path d="M1 10 C 12 8, 22 4, 39 2" fill="none" stroke="#46686c" strokeWidth="1.6" strokeLinecap="round" />
                                  </svg>
                                  <div className="text-[7px] font-mono text-right opacity-65">142 DAYS</div>
                                </div>
                              </div>
                            </div>
                          )}

                          {opt.id === 'cinema-monograph' && (
                            <div
                              className="h-16 w-full p-2 flex flex-col justify-between overflow-hidden rounded-sm relative"
                              style={{
                                background:
                                  'radial-gradient(ellipse 52% 85% at 50% 0%, rgba(255,255,255,0.16), transparent 72%), #09090b',
                                color: '#f4f3ef',
                                border: '1px solid rgba(255,255,255,0.16)',
                              }}
                            >
                              <div className="flex items-center justify-between text-[8px] font-mono tracking-widest">
                                <span className="opacity-75">ASTRA MONOGRAPH</span>
                                <span className="inline-flex items-center gap-1" style={{ color: '#e0382f' }}>
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#e0382f]" />
                                  REC
                                </span>
                              </div>
                              <div className="text-center font-serif text-sm tracking-wide leading-none">
                                re·sil·ient
                              </div>
                              <div className="space-y-0.5">
                                <div className="h-[1px] w-full bg-white/15" />
                                <div
                                  className="h-2 w-full opacity-55"
                                  style={{
                                    backgroundImage: 'repeating-linear-gradient(90deg, #fff 0 1px, transparent 1px 7px)',
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          {opt.id === 'livepaper-dot' && (
                            <div
                              className="h-16 w-full flex overflow-hidden rounded-xl"
                              style={{
                                backgroundColor: '#f1f0ea',
                                backgroundImage: 'radial-gradient(rgba(20,20,20,0.15) 0.8px, transparent 0.8px)',
                                backgroundSize: '8px 8px',
                                color: '#141414',
                                border: '1px solid rgba(20,20,20,0.18)',
                              }}
                            >
                              <div className="w-7 border-r border-black/10 bg-[#eae8e0] flex flex-col items-center justify-center gap-1.5">
                                <span className="w-3.5 h-3.5 rounded-full bg-[#141414] flex items-center justify-center">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#d71921]" />
                                </span>
                                <span className="w-3 h-3 rounded-full border border-black/25" />
                                <span className="w-3 h-3 rounded-full border border-black/25" />
                              </div>
                              <div className="flex-1 px-2.5 py-2 flex items-center justify-between">
                                <div className="space-y-1">
                                  <DotMatrixText text="ASTRA" dotSize={1.6} gap={0.8} color="#141414" accentLast accentColor="#d71921" />
                                  <div className="text-[10px] font-bold tracking-tight leading-none">resilient</div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="w-5 h-5 rounded-full bg-[#d71921] inline-block" />
                                  <DotMatrixRing percent={96} size={34} dots={14} />
                                </div>
                              </div>
                            </div>
                          )}

                          {opt.id === 'endfield-protocol' && (
                            <div
                              className="h-16 w-full grid grid-cols-12 overflow-hidden relative"
                              style={{
                                backgroundColor: '#f1f2f4',
                                backgroundImage:
                                  'linear-gradient(to right, rgba(20,21,24,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,21,24,0.06) 1px, transparent 1px)',
                                backgroundSize: '12px 12px',
                                color: '#141518',
                                border: '1.5px solid #141518',
                              }}
                            >
                              <div className="col-span-5 bg-[#141518] text-[#f4f5f7] p-2 flex flex-col justify-between">
                                <span className="font-mono text-[8px] tracking-widest" style={{ color: '#ffe600' }}>ENDFIELD</span>
                                <span className="px-1.5 py-0.5 text-[8px] font-mono font-bold text-center" style={{ background: '#ffe600', color: '#141518' }}>
                                  DEPLOY →
                                </span>
                              </div>
                              <div className="col-span-7 p-2 flex flex-col justify-between bg-white/85">
                                <div className="flex items-center justify-between text-[8px] font-mono">
                                  <span className="font-bold">CAD-01</span>
                                  <span className="w-5 h-1.5 ef-hazard-stripe inline-block" />
                                </div>
                                <div className="flex items-center gap-1">
                                  <span className="h-3 flex-1 bg-[#ffe600] border border-[#141518]" />
                                  <span className="h-3 flex-1 bg-[#141518]" />
                                  <span className="h-3 flex-1 bg-white border border-[#141518]/40" />
                                  <span className="h-3 flex-1 bg-white border border-[#141518]/40" />
                                </div>
                              </div>
                            </div>
                          )}

                          <div className="space-y-1">
                            <div className="font-display text-sm font-extrabold flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="font-mono text-[10px] px-1.5 py-0.5 border"
                                  style={{ borderColor: 'var(--surface-border)', color: 'var(--brand)' }}
                                >
                                  {opt.code}
                                </span>
                                <span>{opt.name}</span>
                              </span>
                              {active && (
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 shrink-0"
                                  style={{ background: 'var(--cta-bg)', color: 'var(--cta-fg)' }}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  当前使用
                                </span>
                              )}
                            </div>
                            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{opt.tagline}</div>
                            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{opt.archSummary}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Group 2: 4 Classic Material Systems */}
                  <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--surface-border)' }}>
                    <div className="text-xs font-extrabold" style={{ color: 'var(--text-secondary)' }}>
                      经典现代材质体系（保留悬浮圆角侧栏）
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {STYLE_OPTIONS.filter((s) => s.group === 'classic').map((opt) => {
                        const active = themeStyle === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setThemeStyle(opt.id);
                              void persistPatch({ theme_style: opt.id }, `已切换为「${opt.name}」`);
                            }}
                            className="astra-card astra-card-interactive astra-specular p-3.5 rounded-2xl text-left cursor-pointer transition-all space-y-2.5"
                            style={{
                              color: 'var(--text-primary)',
                              borderColor: active ? 'var(--brand)' : undefined,
                              boxShadow: active ? '0 0 0 2px var(--brand)' : undefined,
                            }}
                          >
                            <div
                              className="h-12 rounded-xl w-full flex items-center justify-between px-3"
                              style={{
                                background: opt.previewBg,
                                border: opt.id === 'geometric' ? '1.5px solid #121316' : opt.id === 'flat' ? '1px solid #cbd5e1' : '1px solid rgba(255,255,255,0.75)',
                                borderRadius: opt.id === 'geometric' ? '4px' : '12px',
                                boxShadow: opt.id === 'geometric' ? '3px 3px 0 #1d4ed8' : 'none',
                              }}
                            >
                              <span
                                className="w-5 h-5 rounded-md"
                                style={{
                                  background: opt.id === 'geometric' ? '#121316' : opt.id === 'flat' ? '#4f46e5' : 'rgba(255,255,255,0.85)',
                                  borderRadius: opt.id === 'geometric' ? '2px' : '7px',
                                }}
                              />
                              <span
                                className="w-9 h-2 rounded-full"
                                style={{ background: opt.id === 'geometric' ? '#e13726' : 'rgba(109,85,250,0.45)' }}
                              />
                            </div>
                            <div>
                              <div className="font-display text-xs font-extrabold flex items-center justify-between">
                                <span>{opt.name}</span>
                                {active && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand)' }} />}
                              </div>
                              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>{opt.tagline}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Tunable Animation Parameters Studio */}
                <div className="astra-panel rounded-3xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold flex items-center gap-2">
                        <Gauge className="w-4 h-4" style={{ color: 'var(--coral)' }} />
                        可调整动画与微交互参数
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        自由调控动效速度倍率、物理回弹强度、鼠标流光与背景颗粒感
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[
                        { label: '灵动弹性', speed: 1.0, intensity: 'rich' as AnimIntensity, spec: true, amb: true },
                        { label: '柔和标准', speed: 1.0, intensity: 'subtle' as AnimIntensity, spec: true, amb: true },
                        { label: '零动效极速', speed: 0, intensity: 'off' as AnimIntensity, spec: false, amb: false },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setAnimSpeed(p.speed);
                            setAnimIntensity(p.intensity);
                            setAnimSpecular(p.spec);
                            setAnimAmbient(p.amb);
                            setMotionDemoKey((k) => k + 1);
                            void persistPatch(
                              {
                                anim_speed: p.speed,
                                anim_intensity: p.intensity,
                                anim_specular: p.spec,
                                anim_ambient: p.amb,
                              },
                              `已应用「${p.label}」动效预设`
                            );
                          }}
                          className="astra-btn astra-btn-secondary px-3 py-1.5 text-[11px]"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                    <div className="md:col-span-7 space-y-4">
                      {/* Speed Slider */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>全局动画速度倍率</span>
                          <span className="font-mono font-bold" style={{ color: 'var(--brand)' }}>
                            {animSpeed === 0 ? '已关闭 (0x)' : `${animSpeed.toFixed(1)}x`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={2.0}
                          step={0.1}
                          value={animSpeed}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setAnimSpeed(v);
                            if (v > 0 && animIntensity === 'off') setAnimIntensity('subtle');
                          }}
                          onMouseUp={() =>
                            void persistPatch({
                              anim_speed: animSpeed,
                              anim_intensity: animSpeed === 0 ? 'off' : animIntensity === 'off' ? 'subtle' : animIntensity,
                            })
                          }
                          onTouchEnd={() =>
                            void persistPatch({
                              anim_speed: animSpeed,
                              anim_intensity: animSpeed === 0 ? 'off' : animIntensity === 'off' ? 'subtle' : animIntensity,
                            })
                          }
                          className="w-full cursor-pointer"
                          style={{ accentColor: 'var(--brand)' }}
                        />
                        <div className="flex justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          <span>0x 无动效</span>
                          <span>0.5x 舒缓</span>
                          <span>1.0x 标准</span>
                          <span>2.0x 疾速</span>
                        </div>
                      </div>

                      {/* Intensity Segmented Control */}
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold">交互弹性与浮起强度</div>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'off', label: '关闭 Off' },
                              { id: 'subtle', label: '柔和 Subtle' },
                              { id: 'rich', label: '弹性 Rich' },
                            ] as const
                          ).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                const nextSpeed = item.id === 'off' ? 0 : animSpeed === 0 ? 1.0 : animSpeed;
                                setAnimIntensity(item.id);
                                setAnimSpeed(nextSpeed);
                                setMotionDemoKey((k) => k + 1);
                                void persistPatch({ anim_intensity: item.id, anim_speed: nextSpeed });
                              }}
                              className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                                animIntensity === item.id ? 'astra-btn-primary' : 'astra-btn-secondary'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Specular & Ambient Toggles */}
                      <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={animSpecular}
                            onChange={(e) => {
                              setAnimSpecular(e.target.checked);
                              void persistPatch({ anim_specular: e.target.checked });
                            }}
                          />
                          <span>鼠标流光折射高光 (Liquid Glass)</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={animAmbient}
                            onChange={(e) => {
                              setAnimAmbient(e.target.checked);
                              void persistPatch({ anim_ambient: e.target.checked });
                            }}
                          />
                          <span>细微胶片质感颗粒层</span>
                        </label>
                      </div>
                    </div>

                    {/* Live Interactive Motion Playground (Paradigm-Aware!) */}
                    <div className="md:col-span-5 astra-inset rounded-2xl p-4 space-y-3 text-center">
                      <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                        LIVE MOTION PREVIEW · 当前范式手感试演
                      </div>
                      {themeStyle === 'endfield-protocol' ? (
                        <div
                          key={motionDemoKey}
                          className="ef-target-lock is-locked ef-shutter relative overflow-hidden border p-4 cursor-pointer space-y-3 text-left"
                          style={{ borderColor: 'var(--surface-border-strong)', background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)' }}
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="ef-radar-beam" />
                          <div className="relative z-10 flex items-center justify-between font-mono text-[10px] tracking-[0.16em]">
                            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--ef-yellow)' }}>
                              <span className="w-1.5 h-1.5 ef-signal-blink" style={{ background: 'var(--ef-yellow)' }} />
                              <span>RADAR + RETICLE · {animSpeed.toFixed(1)}X</span>
                            </span>
                            <span className="opacity-65">REPLAY</span>
                          </div>
                          <div className="relative z-10 ef-conveyor-track w-full" />
                          <div className="relative z-10 flex items-center justify-between text-xs font-mono">
                            <span>悬停锁定准星 · 雷达扫掠</span>
                            <span className="px-2 py-0.5 font-bold" style={{ background: 'var(--ef-yellow)', color: 'var(--ef-yellow-ink)' }}>
                              LOCK →
                            </span>
                          </div>
                        </div>
                      ) : themeStyle === 'song-celadon' ? (
                        <div
                          key={motionDemoKey}
                          className="celadon-porcelain-card p-4 cursor-pointer celadon-enter space-y-2 text-left"
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-serif text-base font-medium">ephemeral</span>
                            <span className="w-2 h-2 rounded-full" style={{ background: 'var(--coral)' }} />
                          </div>
                          <div className="celadon-choice is-mist py-1.5 px-2 text-[11px] flex items-center justify-between">
                            <span>悬停感受天青雾晕浮现</span>
                            <span className="font-mono opacity-65">{animSpeed.toFixed(1)}x</span>
                          </div>
                        </div>
                      ) : themeStyle === 'cinema-monograph' ? (
                        <div
                          key={motionDemoKey}
                          className="cinema-spotlight astra-card p-4 cursor-pointer cinema-dissolve space-y-2"
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono">
                            <span className="opacity-65">REEL // 35MM</span>
                            <span className="inline-flex items-center gap-1" style={{ color: 'var(--coral)' }}>
                              <span className="w-1.5 h-1.5 rounded-full cinema-rec-dot" style={{ background: 'var(--coral)' }} />
                              REC
                            </span>
                          </div>
                          <div className="font-serif text-base tracking-wide">re·sil·ient</div>
                          <div className="cinema-ticks w-full" />
                        </div>
                      ) : themeStyle === 'livepaper-dot' ? (
                        <div
                          key={motionDemoKey}
                          className="astra-card p-3.5 cursor-pointer livepaper-settle flex items-center justify-between gap-3 text-left"
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="space-y-1.5">
                            <DotMatrixText text={`${animSpeed.toFixed(1)}X`} dotSize={2.4} gap={1.2} color="var(--text-primary)" accentLast accentColor="var(--brand)" />
                            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              点击重播 E-Ink 墨水沉降
                            </div>
                          </div>
                          <DotMatrixRing percent={96} size={46} dots={16} />
                        </div>
                      ) : themeStyle === 'dumbar-poster' ? (
                        <div
                          key={motionDemoKey}
                          className="dm-poster space-y-1.5 cursor-pointer py-1 astra-enter"
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="dm-syllable-band dm-band-even mr-5 px-3 py-1 text-left font-display text-sm font-black" style={{ background: 'var(--dumbar-band-bg)', color: 'var(--dumbar-band-fg)' }}>
                            RE · 悬停律动
                          </div>
                          <div className="dm-syllable-band dm-band-odd ml-5 px-3 py-1 text-right font-display text-sm font-black" style={{ background: 'var(--brand)', color: '#fff' }}>
                            SIL · {animSpeed.toFixed(1)}x
                          </div>
                        </div>
                      ) : themeStyle === 'tokyo-tdc' ? (
                        <div
                          key={motionDemoKey}
                          className="tdc-crop astra-card p-4 cursor-pointer astra-enter space-y-1.5"
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-sm font-bold">词章落印试演</span>
                            <span className="tdc-stamp is-jade px-1.5 py-0.5 text-[10px] font-bold">熟词印</span>
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            点击重播印章动效 · {animIntensity} · {animSpeed.toFixed(1)}x
                          </div>
                        </div>
                      ) : themeStyle === 'arch-deck' ? (
                        <div
                          key={motionDemoKey}
                          className="relative py-2 px-3 cursor-pointer astra-enter"
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="ar-stack-card ar-stack-back-1 absolute inset-x-4 top-3 bottom-1 opacity-60 pointer-events-none" />
                          <div className="ar-stack-card relative z-10 p-3 text-left space-y-1">
                            <div className="h-0.5 w-full" style={{ background: 'var(--coral)' }} />
                            <div className="font-mono text-xs font-bold">CARD DECK · {animIntensity}</div>
                            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              点击重播卡堆入场 · {animSpeed.toFixed(1)}x
                            </div>
                          </div>
                        </div>
                      ) : themeStyle === 'editorial' ? (
                        <div
                          key={motionDemoKey}
                          className="astra-card p-4 cursor-pointer astra-enter space-y-1.5 text-left"
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="font-display ed-kinetic-word text-lg font-bold">re·sil·ient</div>
                          <div className="ed-choice-row py-1.5 text-[11px] flex items-center justify-between">
                            <span>悬停感受刊物排印滑移</span>
                            <span className="ed-arrow opacity-50 font-mono">→</span>
                          </div>
                        </div>
                      ) : (
                        <div
                          key={motionDemoKey}
                          className="astra-card astra-card-interactive astra-specular astra-enter rounded-2xl p-4 cursor-pointer"
                          onClick={() => setMotionDemoKey((k) => k + 1)}
                        >
                          <div className="flex items-center justify-center gap-2 font-display font-extrabold text-sm">
                            <Zap className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                            <span>悬停 / 点击感受回弹与流光</span>
                          </div>
                          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                            当前：{animIntensity} · {animSpeed.toFixed(1)}x
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* English Typography Font Studio (6 Free Sans-Serif + 5 Free Serif — 100% Offline Local .woff2!) */}
                <div className="astra-panel rounded-3xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold flex items-center gap-2">
                        <Type className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                        英文字体工坊（11 套免费开源字体 · 本地离线内置）
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        含 6 套高清晰非衬线体与 5 套外刊/牛津词典衬线体，实时预览并全局应用于单词卡、学习台与例句
                      </p>
                    </div>
                    <div className="astra-inset rounded-full p-1 flex items-center gap-1 text-xs">
                      {(
                        [
                          { id: 'all', label: `全部 (${FONT_OPTIONS.length})` },
                          { id: 'sans', label: '非衬线 Sans (6)' },
                          { id: 'serif', label: '衬线 Serif (5)' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setFontFilter(t.id)}
                          className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${
                            fontFilter === t.id ? 'astra-nav-active' : ''
                          }`}
                          style={fontFilter !== t.id ? { color: 'var(--text-secondary)' } : undefined}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {FONT_OPTIONS.filter((f) => fontFilter === 'all' || f.category === fontFilter).map((f) => {
                      const active = fontFamily === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setFontFamily(f.id);
                            void persistPatch({ font_family: f.id }, `已切换全局英文字体为「${f.name}」`);
                          }}
                          className="astra-card astra-card-interactive astra-specular p-4 rounded-2xl text-left cursor-pointer transition-all space-y-2"
                          style={{
                            color: 'var(--text-primary)',
                            borderColor: active ? 'var(--brand)' : undefined,
                            boxShadow: active ? '0 0 0 2px var(--brand)' : undefined,
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                              style={{
                                background: f.category === 'serif' ? 'var(--coral-soft)' : 'var(--brand-soft)',
                                color: f.category === 'serif' ? 'var(--coral)' : 'var(--brand)',
                              }}
                            >
                              {f.category === 'serif' ? '衬线 Serif' : '非衬线 Sans'}
                            </span>
                            {active && <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--brand)' }} />}
                          </div>

                          <div
                            className="text-lg font-bold tracking-tight truncate"
                            style={{ fontFamily: f.cssFamily }}
                          >
                            {f.name}
                          </div>

                          <div
                            className="text-xs opacity-90 truncate"
                            style={{ fontFamily: f.cssFamily }}
                          >
                            {f.sample}
                          </div>

                          <div className="text-[11px] opacity-75 leading-snug pt-0.5">
                            {f.labelCn} · {f.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 6 Selectable Diffused Gradient Presets */}
                <div className="astra-panel rounded-3xl p-6 space-y-4">
                  <div>
                    <div className="text-sm font-extrabold">可选择弥散渐变背景（6 套艺术调色）</div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      选择任意弥散渐变后将自动清掉自定义壁纸并呈现柔和光影弥散
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {GRADIENT_PRESETS.map((g) => {
                      const active = !customBg && gradientPreset === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setGradientPreset(g.id);
                            setCustomBg('');
                            setThemeMode(g.recommendedMode);
                            void persistPatch(
                              { gradient_preset: g.id, custom_bg: '', theme_mode: g.recommendedMode },
                              `已应用「${g.name}」弥散渐变`
                            );
                          }}
                          className="astra-card astra-card-interactive rounded-2xl p-3 text-left cursor-pointer space-y-2.5"
                          style={active ? { borderColor: 'var(--brand)', boxShadow: '0 0 0 2px var(--brand)' } : undefined}
                        >
                          <div className="h-20 rounded-xl w-full shadow-inner" style={{ background: g.swatch }} />
                          <div>
                            <div className="text-xs font-extrabold flex items-center justify-between">
                              <span>{g.name}</span>
                              {active && <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />}
                            </div>
                            <div className="text-[11px] mt-0.5 line-clamp-1" style={{ color: 'var(--text-muted)' }}>
                              {g.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Wallpaper Upload + Blur Slider */}
                <div className="astra-panel rounded-3xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-extrabold flex items-center gap-2">
                        <ImageIcon className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                        自定义本地背景壁纸
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        上传你喜欢的动漫、风景或纯色高清图作为整个界面的动态背景（搭配 Liquid Glass 效果极佳）
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="astra-btn astra-btn-primary px-4 py-2 text-xs cursor-pointer">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>上传自定义壁纸</span>
                        <input type="file" accept="image/*" onChange={handleWallpaperUpload} className="hidden" />
                      </label>
                      {customBg && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomBg('');
                            void persistPatch({ custom_bg: '' }, '已清除自定义壁纸，恢复弥散渐变');
                          }}
                          className="astra-btn astra-btn-secondary px-3.5 py-2 text-xs"
                          style={{ color: 'var(--danger)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          恢复弥散
                        </button>
                      )}
                    </div>
                  </div>

                  {customBg && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-2">
                      <div className="sm:col-span-5 h-28 rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--surface-border)' }}>
                        <img
                          src={customBg}
                          alt="自定义壁纸预览"
                          className="w-full h-full object-cover"
                          style={{ filter: `blur(${Math.round(bgBlur / 3)}px)` }}
                        />
                      </div>
                      <div className="sm:col-span-7 space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>背景弥散模糊度</span>
                          <span className="font-mono" style={{ color: 'var(--brand)' }}>{bgBlur}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={40}
                          value={bgBlur}
                          onChange={(e) => setBgBlur(Number(e.target.value))}
                          onMouseUp={() => void persistPatch({ bg_blur: bgBlur })}
                          onTouchEnd={() => void persistPatch({ bg_blur: bgBlur })}
                          className="w-full cursor-pointer"
                          style={{ accentColor: 'var(--brand)' }}
                        />
                        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          拖动调节壁纸的磨砂弥散程度，0px 为原图高清，20px+ 为柔和氛围光感
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== SECTION 3: LEARNING ANALYTICS & BEHAVIOR DIAGNOSTICS ==================== */}
            {section === 'report' && (
              <div className="max-w-4xl space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold">学情数据与学习行为深度诊断</h2>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      仅统计当前账号（{displayName} · {studentCode}）的独立学习数据与精细作答遥测
                    </p>
                  </div>
                  <div className="astra-inset rounded-full p-1 flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setReportSubTab('diagnostics')}
                      className={`px-3.5 py-1.5 rounded-full font-bold cursor-pointer transition-colors ${
                        reportSubTab === 'diagnostics' ? 'astra-btn-primary' : ''
                      }`}
                      style={reportSubTab !== 'diagnostics' ? { color: 'var(--text-secondary)' } : undefined}
                    >
                      行为深度诊断 & 90日预测
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportSubTab('overview')}
                      className={`px-3.5 py-1.5 rounded-full font-bold cursor-pointer transition-colors ${
                        reportSubTab === 'overview' ? 'astra-btn-primary' : ''
                      }`}
                      style={reportSubTab !== 'overview' ? { color: 'var(--text-secondary)' } : undefined}
                    >
                      30日曲线 & 词书进度
                    </button>
                  </div>
                </div>

                {!report ? (
                  <div className="astra-panel rounded-3xl p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    正在汇总学习报告...
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        { label: '累计已学词汇', val: report.overview.total_learned, sub: `掌握 ${report.overview.mastered} 词`, color: 'var(--brand)' },
                        { label: '综合正确率', val: `${report.overview.accuracy}%`, sub: `作答 ${report.overview.total_answers} 次`, color: 'var(--success)' },
                        { label: '专注学习时长', val: `${report.overview.total_study_minutes}m`, sub: `通关步骤 ${report.overview.passed_steps} 项`, color: 'var(--coral)' },
                        { label: '待攻克错词', val: report.overview.wrongbook, sub: `连胜 ${user.streak_days} 天`, color: 'var(--warning)' },
                      ].map((k) => (
                        <div key={k.label} className="astra-panel rounded-2xl p-5">
                          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{k.label}</div>
                          <div className="text-2xl font-black mt-1.5" style={{ color: k.color }}>{k.val}</div>
                          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>{k.sub}</div>
                        </div>
                      ))}
                    </div>

                    {reportSubTab === 'diagnostics' ? (
                      diagnostics ? (
                        <LearningDiagnosticsPanel
                          diagnostics={diagnostics}
                          accent={accent}
                          themeStyle={themeStyle}
                        />
                      ) : (
                        <div className="astra-panel rounded-3xl p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                          正在分析你的认拼落差、错拼模式与 90 日复习负载...
                        </div>
                      )
                    ) : (
                      <>
                        <div className="astra-panel rounded-3xl p-6 space-y-4">
                          <h3 className="text-sm font-extrabold">近 30 日学习活跃曲线</h3>
                          {report.daily_logs.length === 0 ? (
                            <div className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                              完成今日第一组词后即可解锁 30 天成长曲线
                            </div>
                          ) : (
                            <div className="flex items-end gap-2 h-40 pt-3 overflow-x-auto">
                              {report.daily_logs.map((l) => {
                                const tot = l.new_words + l.reviewed_words;
                                const h = Math.max(8, Math.round((tot / maxLog) * 100));
                                return (
                                  <div key={l.study_date} className="flex-1 min-w-[32px] flex flex-col items-center gap-1 h-full justify-end">
                                    <span className="text-[10px] font-bold" style={{ color: 'var(--brand)' }}>{tot}</span>
                                    <div className="w-full flex-1 flex items-end">
                                      <div
                                        className="w-full rounded-t-lg"
                                        style={{ height: `${h}%`, background: 'linear-gradient(180deg, #8b68ff, #ff7043)' }}
                                      />
                                    </div>
                                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{l.study_date.slice(5)}</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="astra-panel rounded-3xl p-6 space-y-3">
                          <h3 className="text-sm font-extrabold">词书掌握进度</h3>
                          {report.books.map((b) => {
                            const pct = b.total_words > 0 ? Math.round((b.learned * 100) / b.total_words) : 0;
                            return (
                              <div key={b.id} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="font-bold">{b.name}</span>
                                  <span style={{ color: 'var(--text-secondary)' }}>
                                    {b.learned} / {b.total_words} ({pct}%) · 错词 {b.wrong}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full astra-inset overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${b.learned > 0 ? Math.max(2, pct) : 0}%`, background: 'linear-gradient(90deg, #7c5dfa, #10b981)' }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ==================== SECTION 4: WORDBOOK ADMIN & MOUNTING ==================== */}
            {section === 'wordbooks' && (
              <AdminWordbookView onWordbooksChanged={onWordbooksChanged} />
            )}

            {/* ==================== SECTION 5: SECURITY & DATA BACKUP ==================== */}
            {section === 'security' && (
              <div className="max-w-2xl space-y-6">
                <div>
                  <h2 className="text-xl font-extrabold">账号安全与个人学习数据备份</h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    修改当前账号密码或一键导出个人艾宾浩斯进度与错词本备份
                  </p>
                </div>

                <form onSubmit={handlePasswordSubmit} className="astra-panel rounded-3xl p-6 space-y-4">
                  <div className="text-sm font-extrabold flex items-center gap-2">
                    <KeyRound className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                    修改登录密码
                  </div>
                  <input
                    type="password"
                    required
                    value={oldPwd}
                    onChange={(e) => setOldPwd(e.target.value)}
                    placeholder="输入当前密码"
                    className="w-full astra-inset rounded-xl px-4 py-2.5 text-sm outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  />
                  <input
                    type="password"
                    required
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="输入新密码（至少 4 位）"
                    className="w-full astra-inset rounded-xl px-4 py-2.5 text-sm outline-none"
                    style={{ color: 'var(--text-primary)' }}
                  />
                  <button type="submit" className="astra-btn astra-btn-primary px-5 py-2.5 text-xs sm:text-sm">
                    更新账号密码
                  </button>
                </form>

                <div className="astra-panel rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-extrabold">导出个人学习档案 JSON 备份</div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      包含全部艾宾浩斯复习排期、专属错词本、个人笔记与打卡日志
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.downloadPersonalData(user.username);
                        showToast('个人学习档案 JSON 备份已开始下载！');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : '导出失败', true);
                      }
                    }}
                    className="astra-btn astra-btn-secondary px-4 py-2.5 text-xs font-bold"
                  >
                    <Download className="w-4 h-4" style={{ color: 'var(--brand)' }} />
                    下载 JSON 备份
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
