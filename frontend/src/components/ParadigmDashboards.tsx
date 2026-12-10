import React, { Suspense, lazy } from 'react';
import type { ParadigmDashboardProps } from '../paradigms/dashboard/types';

export type { DayActivityPoint, ParadigmDashboardProps } from '../paradigms/dashboard/types';

const LazySongCeladon = lazy(() => import('../paradigms/dashboard/SongCeladonDashboard'));
const LazyCinemaMonograph = lazy(() => import('../paradigms/dashboard/CinemaMonographDashboard'));
const LazyLivePaperDot = lazy(() => import('../paradigms/dashboard/LivePaperDotDashboard'));
const LazyEndfieldProtocol = lazy(() => import('../paradigms/dashboard/EndfieldProtocolDashboard'));

const DashFallback: React.FC = () => (
  <div className="max-w-4xl mx-auto astra-panel p-10 text-center text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
    正在加载专属工作台视图...
  </div>
);

export const SongCeladonDashboard: React.FC<ParadigmDashboardProps> = (props) => (
  <Suspense fallback={<DashFallback />}>
    <LazySongCeladon {...props} />
  </Suspense>
);

export const CinemaMonographDashboard: React.FC<ParadigmDashboardProps> = (props) => (
  <Suspense fallback={<DashFallback />}>
    <LazyCinemaMonograph {...props} />
  </Suspense>
);

export const LivePaperDotDashboard: React.FC<ParadigmDashboardProps> = (props) => (
  <Suspense fallback={<DashFallback />}>
    <LazyLivePaperDot {...props} />
  </Suspense>
);

export const EndfieldProtocolDashboard: React.FC<ParadigmDashboardProps> = (props) => (
  <Suspense fallback={<DashFallback />}>
    <LazyEndfieldProtocol {...props} />
  </Suspense>
);
