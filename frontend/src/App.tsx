import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { DesktopTitleBar } from './components/DesktopTitleBar';
import { ParadigmShell } from './components/ParadigmShell';
import {
  desktopAppReady,
  desktopSyncWindowTheme,
  initDesktopCssVars,
} from './lib/desktopBridge';

const DailyPlanView = lazy(() => import('./components/DailyPlanView').then((m) => ({ default: m.DailyPlanView })));
const EndfieldGameView = lazy(() => import('./game/EndfieldGameView').then((m) => ({ default: m.EndfieldGameView })));
const ReviewCenterView = lazy(() => import('./components/ReviewCenterView').then((m) => ({ default: m.ReviewCenterView })));
const StudentBackendView = lazy(() => import('./components/StudentBackendView').then((m) => ({ default: m.StudentBackendView })));
const StudyArena = lazy(() => import('./components/StudyArena').then((m) => ({ default: m.StudyArena })));
const WordbookBrowser = lazy(() => import('./components/WordbookBrowser').then((m) => ({ default: m.WordbookBrowser })));
const WrongbookView = lazy(() => import('./components/WrongbookView').then((m) => ({ default: m.WrongbookView })));

const ViewFallback = () => (
  <div className="max-w-3xl mx-auto astra-panel rounded-3xl p-10 text-center text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
    正在加载视图模块...
  </div>
);
import { api, detectBackendMode, getStoredToken } from './lib/api';
import { getFontCssFamily, getGradientCss, nextThemeStyle } from './lib/presets';
import { useSpecularPointer } from './lib/useSpecular';
import type {
  AnimIntensity,
  DailyPlanResponse,
  NavTab,
  PortalSection,
  StudyMode,
  ThemeMode,
  ThemeStyle,
  User,
  WordbookInfo,
} from './types';

interface ActiveSession {
  mode: StudyMode;
  bookId: string;
  unitName?: string;
}

const UI_STATE_PREFIX = 'astra_ui_state_v5_';

interface PersistedUiState {
  activeTab?: NavTab;
  portalSection?: PortalSection;
  selectedUnit?: string;
}

function loadUiState(userId: number): PersistedUiState {
  try {
    const raw = localStorage.getItem(`${UI_STATE_PREFIX}${userId}`);
    if (!raw) return {};
    return JSON.parse(raw) as PersistedUiState;
  } catch {
    return {};
  }
}

function saveUiState(userId: number, state: PersistedUiState) {
  try {
    localStorage.setItem(`${UI_STATE_PREFIX}${userId}`, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function App() {
  useSpecularPointer();
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  // Visual theme state (synced to logged-in user, also live-previewable on Auth screen)
  const [themeStyle, setThemeStyle] = useState<ThemeStyle>('neumorphism');
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [gradientPreset, setGradientPreset] = useState<string>('peach-lavender');
  const [customBg, setCustomBg] = useState<string>('');
  const [bgBlur, setBgBlur] = useState<number>(18);
  const [animSpeed, setAnimSpeed] = useState<number>(1.0);
  const [animIntensity, setAnimIntensity] = useState<AnimIntensity>('subtle');
  const [animSpecular, setAnimSpecular] = useState<boolean>(true);
  const [animAmbient, setAnimAmbient] = useState<boolean>(true);
  const [fontFamily, setFontFamily] = useState<string>('plus-jakarta-sans');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [lastMainTab, setLastMainTab] = useState<NavTab>('dashboard');
  const [gameDarkMode, setGameDarkMode] = useState<boolean>(false);
  const [portalSection, setPortalSection] = useState<PortalSection>('profile');
  const [wordbooks, setWordbooks] = useState<WordbookInfo[]>([]);
  const [plan, setPlan] = useState<DailyPlanResponse | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<string | undefined>(undefined);
  const [browserUnit, setBrowserUnit] = useState<string | undefined>(undefined);
  const [browserSearch, setBrowserSearch] = useState<string | undefined>(undefined);
  const [browserOpenPlayer, setBrowserOpenPlayer] = useState(false);
  const [studySession, setStudySession] = useState<ActiveSession | null>(null);

  const syncUserTheme = (u: User) => {
    setThemeStyle(u.theme_style || 'neumorphism');
    setThemeMode(u.theme_mode || 'light');
    setGradientPreset(u.gradient_preset || 'peach-lavender');
    setCustomBg(u.custom_bg || '');
    setBgBlur(u.bg_blur ?? 18);
    setAnimSpeed(u.anim_speed ?? 1.0);
    setAnimIntensity(u.anim_intensity || 'subtle');
    setAnimSpecular(u.anim_specular ?? true);
    setAnimAmbient(u.anim_ambient ?? true);
    setFontFamily(u.font_family || 'plus-jakarta-sans');
  };

  // Apply 12-paradigm theme, typography, native OS DWM window chrome & live animation parameters
  useEffect(() => {
    initDesktopCssVars();
    const root = document.documentElement;
    root.setAttribute('data-style', themeStyle);
    root.setAttribute('data-mode', themeMode);
    root.setAttribute('data-anim', animSpeed <= 0 ? 'off' : animIntensity);
    root.setAttribute('data-specular', animSpecular ? 'on' : 'off');
    root.setAttribute('data-ambient', animAmbient ? 'on' : 'off');
    root.style.setProperty('--anim-speed', String(Math.max(0.25, animSpeed || 1)));
    const cssFont = getFontCssFamily(fontFamily);
    root.style.setProperty('--font-sans', cssFont);
    root.style.setProperty('--font-display', cssFont);
    if (activeTab === 'game') {
      void desktopSyncWindowTheme('endfield-protocol', gameDarkMode ? 'dark' : 'light');
    } else {
      void desktopSyncWindowTheme(themeStyle, themeMode);
    }
  }, [themeStyle, themeMode, animSpeed, animIntensity, animSpecular, animAmbient, fontFamily, activeTab, gameDarkMode]);

  // Zero-flash desktop reveal: show native Tauri window right after first React paint
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      void desktopAppReady();
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Reset scroll to top cleanly when switching pages or entering Student Portal / Study Arena
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab, studySession]);

  // Boot: detect server vs GitHub Pages standalone mode & restore session
  useEffect(() => {
    (async () => {
      await detectBackendMode();
      if (getStoredToken()) {
        try {
          const res = await api.me();
          setUser(res.user);
          syncUserTheme(res.user);
          const saved = loadUiState(res.user.id);
          if (saved.activeTab) setActiveTab(saved.activeTab);
          if (saved.portalSection) setPortalSection(saved.portalSection);
          if (saved.selectedUnit) setSelectedUnit(saved.selectedUnit);
        } catch {
          // expired token
        }
      }
      setBooting(false);
    })();
  }, []);

  const refreshWorkspace = useCallback(
    async (bookOverride?: string, unitOverride?: string) => {
      try {
        const [wbRes, planRes] = await Promise.all([
          api.getWordbooks(false),
          api.getTodayPlan(bookOverride, unitOverride),
        ]);
        setWordbooks(wbRes.wordbooks || []);
        setPlan(planRes);
        if (planRes.unit?.unit_name && (!unitOverride || planRes.unit.unit_name !== unitOverride)) {
          setSelectedUnit(planRes.unit.unit_name);
        }
      } catch {
        // ignore
      }
    },
    []
  );

  useEffect(() => {
    if (user) {
      const saved = loadUiState(user.id);
      void refreshWorkspace(user.active_book_id, selectedUnit || saved.selectedUnit);
    }
  }, [user?.id]);

  // Continuously persist active navigation tab, portal section & unit so refreshes never lose progress
  useEffect(() => {
    if (!user) return;
    saveUiState(user.id, { activeTab, portalSection, selectedUnit });
  }, [user?.id, activeTab, portalSection, selectedUnit]);

  const handleAuthenticated = (u: User) => {
    setUser(u);
    syncUserTheme(u);
    setSelectedUnit(undefined);
    setActiveTab('dashboard');
    void refreshWorkspace(u.active_book_id, undefined);
  };

  const handleThemeChange = async (
    nextStyle: ThemeStyle,
    nextMode: ThemeMode,
    nextGradient?: string
  ) => {
    setThemeStyle(nextStyle);
    setThemeMode(nextMode);
    if (nextGradient) setGradientPreset(nextGradient);
    if (user) {
      try {
        const res = await api.updatePreferences({
          theme_style: nextStyle,
          theme_mode: nextMode,
          ...(nextGradient ? { gradient_preset: nextGradient } : {}),
        });
        setUser(res.user);
      } catch {
        // ignore
      }
    }
  };

  const handleToggleAccent = async () => {
    if (!user) return;
    const next = user.accent === 'us' ? 'uk' : 'us';
    try {
      const res = await api.updatePreferences({ accent: next });
      setUser(res.user);
    } catch {
      setUser({ ...user, accent: next });
    }
  };

  const handleChangeBook = async (bookId: string) => {
    if (!user) return;
    setSelectedUnit(undefined);
    try {
      const res = await api.updatePreferences({ active_book_id: bookId });
      setUser(res.user);
    } catch {
      // ignore
    }
    await refreshWorkspace(bookId, undefined);
  };

  const handleChangeUnit = async (unitName: string) => {
    setSelectedUnit(unitName);
    await refreshWorkspace(plan?.book?.id || user?.active_book_id, unitName);
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setPlan(null);
    setStudySession(null);
    setActiveTab('dashboard');
  };

  const gradientCss = getGradientCss(gradientPreset, themeMode);

  // Global Backdrop Layer: Diffused Gradient OR Custom Uploaded Wallpaper + Tactile Film Grain
  const backdrop = (
    <>
      <div className="astra-backdrop-layer" style={{ background: gradientCss }}>
        {customBg && (
          <>
            <img
              src={customBg}
              alt=""
              className="w-full h-full object-cover scale-105 transition-all duration-300"
              style={{ filter: `blur(${bgBlur}px)` }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  themeMode === 'dark'
                    ? 'rgba(8, 12, 24, 0.44)'
                    : 'rgba(255, 255, 255, 0.18)',
              }}
            />
          </>
        )}
      </div>
      <div className="astra-grain-overlay" />
    </>
  );

  const activeSectionLabel = studySession
    ? '沉浸背词舱'
    : activeTab === 'game'
      ? '集成词战略 · PROTOCOL RUN'
      : activeTab === 'student-portal'
        ? '学生后台与诊断'
        : activeTab === 'dashboard'
          ? '学习概览'
          : activeTab === 'plan'
            ? '每日计划'
            : activeTab === 'review'
              ? '智能复习'
              : activeTab === 'wordbook'
                ? '词句本 · 知识图谱'
                : '个人错词本';

  const isGameActive = Boolean(user && activeTab === 'game');
  const desktopBar = (
    <DesktopTitleBar
      themeStyle={isGameActive ? 'endfield-protocol' : themeStyle}
      themeMode={isGameActive ? (gameDarkMode ? 'dark' : 'light') : themeMode}
      activeLabel={user ? activeSectionLabel : '账号登录'}
      onQuickToggleStyle={
        isGameActive
          ? undefined
          : user
            ? () => void handleThemeChange(nextThemeStyle(themeStyle), themeMode)
            : () => setThemeStyle((s) => nextThemeStyle(s))
      }
      onQuickToggleMode={
        isGameActive
          ? () => setGameDarkMode((d) => !d)
          : user
            ? () => void handleThemeChange(themeStyle, themeMode === 'dark' ? 'light' : 'dark')
            : () => setThemeMode((m) => (m === 'dark' ? 'light' : 'dark'))
      }
    />
  );

  if (booting) {
    return (
      <div className="astra-app-root min-h-screen flex items-center justify-center relative">
        {desktopBar}
        {backdrop}
        <div className="relative z-10 astra-panel astra-view-stage rounded-3xl px-8 py-6 flex items-center gap-3.5 text-sm font-semibold">
          <span
            className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin shrink-0"
            style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }}
          />
          <span>正在唤醒 Astra 本地词库与知识图谱引擎...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="astra-app-root min-h-screen relative">
      {desktopBar}
      {backdrop}

      {!user ? (
        <AuthView
          themeStyle={themeStyle}
          themeMode={themeMode}
          gradientPreset={gradientPreset}
          onChangeTheme={handleThemeChange}
          onAuthenticated={handleAuthenticated}
        />
      ) : activeTab === 'game' ? (
        /* Standalone Full-Screen Endfield Roguelike Game Console (Unified Endfield Clean-Room Light) */
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><ViewFallback /></div>}>
          <EndfieldGameView
            user={user}
            darkMode={gameDarkMode}
            onToggleDarkMode={() => setGameDarkMode((d) => !d)}
            onCoinsUpdate={(coins) => setUser((u) => (u ? { ...u, coins } : u))}
            onExit={() => {
              setActiveTab(lastMainTab === 'game' || lastMainTab === 'student-portal' ? 'dashboard' : lastMainTab);
              void refreshWorkspace(plan?.book?.id || user.active_book_id, selectedUnit);
            }}
          />
        </Suspense>
      ) : activeTab === 'student-portal' ? (
        /* Dedicated Independent Student Backend Portal (Separate Full-Screen Console!) */
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><ViewFallback /></div>}>
          <StudentBackendView
            user={user}
            initialSection={portalSection}
            onSectionChange={setPortalSection}
            onUserUpdated={(u) => {
              setUser(u);
              syncUserTheme(u);
            }}
            onWordbooksChanged={() =>
              void refreshWorkspace(plan?.book?.id || user.active_book_id, selectedUnit)
            }
            onBackToStudy={() => {
              setActiveTab('dashboard');
              void refreshWorkspace(plan?.book?.id || user.active_book_id, selectedUnit);
            }}
            onLogout={() => void handleLogout()}
          />
        </Suspense>
      ) : studySession ? (
        /* Focused Distraction-Free Study Arena (Paradigm-Aware!) */
        <div className="relative z-10 min-h-screen px-4 sm:px-8 py-6">
          <Suspense fallback={<ViewFallback />}>
            <StudyArena
              mode={studySession.mode}
              bookId={studySession.bookId}
              unitName={studySession.unitName}
              accent={user.accent}
              themeStyle={themeStyle}
              examDate={user.exam_date}
              examName={user.exam_name}
              onCoinsUpdate={(coins) => setUser((u) => (u ? { ...u, coins } : u))}
              onExit={() => {
                setStudySession(null);
                void refreshWorkspace(plan?.book?.id || user.active_book_id, selectedUnit);
              }}
              onNextStep={(nextMode, bId, uName) => {
                setStudySession({ mode: nextMode, bookId: bId, unitName: uName });
              }}
            />
          </Suspense>
        </div>
      ) : (
        /* Paradigm-Aware Workspace Shell (Switches True Layout Architecture per Style!) */
        <ParadigmShell
          themeStyle={themeStyle}
          user={user}
          activeTab={activeTab}
          dueReviewCount={plan?.due_review_count || 0}
          wrongbookCount={plan?.wrongbook_count || 0}
          onSelectTab={(tab) => {
            if (tab !== 'game' && tab !== 'student-portal') {
              setLastMainTab(tab);
            }
            setActiveTab(tab);
            if (tab === 'dashboard' || tab === 'plan') {
              void refreshWorkspace(plan?.book?.id || user.active_book_id, selectedUnit);
            }
          }}
          onOpenPortal={() => {
            setPortalSection('profile');
            setActiveTab('student-portal');
          }}
          onLogout={() => void handleLogout()}
        >
          <div key={activeTab} className="astra-view-stage">
          {activeTab === 'dashboard' && (
            <DashboardView
              user={user}
              plan={plan}
              wordbooks={wordbooks}
              onStartStudy={(mode, bId, uName) =>
                setStudySession({ mode, bookId: bId, unitName: uName })
              }
              onChangeBook={(bid) => void handleChangeBook(bid)}
              onOpenWordbookSearch={(q) => {
                setBrowserSearch(q);
                setBrowserUnit('ALL');
                setBrowserOpenPlayer(false);
                setActiveTab('wordbook');
              }}
              onOpenTab={(t) => setActiveTab(t)}
              onOpenPortal={() => {
                setPortalSection('report');
                setActiveTab('student-portal');
              }}
              onQuickToggleStyle={() =>
                void handleThemeChange(nextThemeStyle(themeStyle), themeMode)
              }
              onQuickToggleMode={() =>
                void handleThemeChange(themeStyle, themeMode === 'dark' ? 'light' : 'dark')
              }
              onQuickToggleAccent={() => void handleToggleAccent()}
            />
          )}

          {activeTab === 'plan' && (
            <Suspense fallback={<ViewFallback />}>
              <DailyPlanView
                user={user}
                plan={plan}
                wordbooks={wordbooks}
                selectedUnit={selectedUnit}
                onChangeBook={(bid) => void handleChangeBook(bid)}
                onChangeUnit={(u) => void handleChangeUnit(u)}
                onStartStudy={(mode, bId, uName) =>
                  setStudySession({ mode, bookId: bId, unitName: uName })
                }
                onOpenWordbook={(uName, openPlayer) => {
                  setBrowserUnit(uName || 'ALL');
                  setBrowserSearch('');
                  setBrowserOpenPlayer(Boolean(openPlayer));
                  setActiveTab('wordbook');
                }}
                onOpenReview={() => setActiveTab('review')}
                onOpenWrongbook={() => setActiveTab('wrongbook')}
              />
            </Suspense>
          )}

          {activeTab === 'review' && (
            <Suspense fallback={<ViewFallback />}>
              <ReviewCenterView
                activeBookId={plan?.book?.id || user.active_book_id}
                themeStyle={themeStyle}
                onStartReview={() =>
                  setStudySession({
                    mode: 'ebbinghaus_review',
                    bookId: plan?.book?.id || user.active_book_id,
                  })
                }
                onStartWrongbook={() =>
                  setStudySession({
                    mode: 'wrongbook_drill',
                    bookId: 'ALL',
                  })
                }
                onOpenDiagnostics={() => {
                  setPortalSection('report');
                  setActiveTab('student-portal');
                }}
              />
            </Suspense>
          )}

          {activeTab === 'wordbook' && (
            <Suspense fallback={<ViewFallback />}>
              <WordbookBrowser
                wordbooks={wordbooks}
                initialBookId={plan?.book?.id || user.active_book_id}
                initialUnit={browserUnit}
                initialSearch={browserSearch}
                initialOpenPlayer={browserOpenPlayer}
                accent={user.accent}
                themeStyle={themeStyle}
                onWrongbookChanged={() =>
                  void refreshWorkspace(plan?.book?.id || user.active_book_id, selectedUnit)
                }
              />
            </Suspense>
          )}

          {activeTab === 'wrongbook' && (
            <Suspense fallback={<ViewFallback />}>
              <WrongbookView
                wordbooks={wordbooks}
                accent={user.accent}
                onStartWrongbookDrill={(bId) =>
                  setStudySession({ mode: 'wrongbook_drill', bookId: bId })
                }
                onWrongbookChanged={() =>
                  void refreshWorkspace(plan?.book?.id || user.active_book_id, selectedUnit)
                }
              />
            </Suspense>
          )}
          </div>
        </ParadigmShell>
      )}
    </div>
  );
}

export default App;
