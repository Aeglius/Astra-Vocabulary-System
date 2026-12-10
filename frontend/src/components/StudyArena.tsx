import React, { Suspense, lazy } from 'react';
import { useStudyEngine, type StudyArenaProps } from '../hooks/useStudyEngine';
import { StudyStatusGate, buildStudySharedParts } from '../paradigms/study/StudySharedUI';

const StudyEditorialFamily = lazy(() => import('../paradigms/study/StudyEditorialFamily'));
const StudyCuratedFamily = lazy(() => import('../paradigms/study/StudyCuratedFamily'));
const StudyClassic = lazy(() => import('../paradigms/study/StudyClassic'));

const EDITORIAL_FAMILY = new Set(['editorial', 'arch-deck', 'tokyo-tdc', 'dumbar-poster']);
const CURATED_FAMILY = new Set(['song-celadon', 'cinema-monograph', 'livepaper-dot', 'endfield-protocol']);

const StageFallback: React.FC = () => (
  <div className="max-w-3xl mx-auto astra-panel rounded-3xl p-12 text-center">
    <div
      className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin mx-auto mb-3"
      style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}
    />
    <p className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
      正在切换专属学习舞台...
    </p>
  </div>
);

export const StudyArena: React.FC<StudyArenaProps> = (props) => {
  const engine = useStudyEngine(props);

  if (engine.loading || engine.initialTotal === 0 || engine.finished) {
    return <StudyStatusGate engine={engine} />;
  }

  if (!engine.currentWord) return null;

  const parts = buildStudySharedParts(engine);
  const style = props.themeStyle;

  return (
    <Suspense fallback={<StageFallback />}>
      {EDITORIAL_FAMILY.has(style) ? (
        <StudyEditorialFamily engine={engine} parts={parts} />
      ) : CURATED_FAMILY.has(style) ? (
        <StudyCuratedFamily engine={engine} parts={parts} />
      ) : (
        <StudyClassic engine={engine} parts={parts} />
      )}
    </Suspense>
  );
};
