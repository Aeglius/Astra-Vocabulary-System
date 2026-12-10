/**
 * Endfield Clean-Room CAD Blueprint Branching Route Map (TacticalMap.tsx)
 * Displays the current sector's 4-column branching node network with animated conduits.
 */

import React from 'react';
import { Check, Crosshair, Radio, ShieldAlert, ShoppingBag, Skull, Swords } from 'lucide-react';
import type { GameMapNode, GameSector } from '../types';

interface Props {
  sector: GameSector;
  totalSectors: number;
  completedIds: string[];
  availableIds: string[];
  currentNodeId: string | null;
  darkMode: boolean;
  onSelectNode: (node: GameMapNode) => void;
}

const COL_X = [130, 390, 650, 910];

function getNodePos(node: GameMapNode, sectorNodes: GameMapNode[]): { x: number; y: number } {
  const colNodes = sectorNodes.filter((n) => n.col === node.col).sort((a, b) => a.row - b.row);
  const idx = colNodes.findIndex((n) => n.id === node.id);
  const count = colNodes.length;
  const H = 370;
  const y = count === 1 ? H / 2 : 76 + (idx * (H - 152)) / (count - 1);
  return { x: COL_X[node.col] ?? 130, y };
}

function getNodeVisual(type: GameMapNode['type']) {
  switch (type) {
    case 'elite':
      return { tag: 'ELITE', color: '#e03c28', bg: 'rgba(224,60,40,0.10)', icon: <ShieldAlert className="w-4 h-4" /> };
    case 'event':
      return { tag: 'SIGNAL', color: '#0082d6', bg: 'rgba(0,130,214,0.10)', icon: <Radio className="w-4 h-4" /> };
    case 'supply':
      return { tag: 'SUPPLY', color: '#0d8a61', bg: 'rgba(13,138,97,0.10)', icon: <ShoppingBag className="w-4 h-4" /> };
    case 'boss':
      return { tag: 'BOSS', color: '#141518', bg: '#ffe600', icon: <Skull className="w-4 h-4" /> };
    default:
      return { tag: 'COMBAT', color: '#141518', bg: 'rgba(20,21,24,0.06)', icon: <Swords className="w-4 h-4" /> };
  }
}

export const TacticalMap: React.FC<Props> = ({
  sector,
  totalSectors,
  completedIds,
  availableIds,
  currentNodeId,
  darkMode,
  onSelectNode,
}) => {
  const completedSet = new Set(completedIds);
  const availableSet = new Set(availableIds);
  const posMap = new Map<string, { x: number; y: number }>();
  sector.nodes.forEach((n) => posMap.set(n.id, getNodePos(n, sector.nodes)));

  const lineBase = darkMode ? 'rgba(241,243,246,0.18)' : 'rgba(20,21,24,0.22)';
  const lineActive = darkMode ? '#ffe600' : '#141518';

  return (
    <div className="space-y-4">
      {/* Sector Header Strip */}
      <div
        className="border p-4 flex flex-wrap items-center justify-between gap-3"
        style={{
          background: darkMode ? '#14161c' : '#ffffff',
          borderColor: darkMode ? 'rgba(255,255,255,0.16)' : '#141518',
        }}
      >
        <div>
          <div className="font-mono text-[11px] font-bold tracking-[0.22em] uppercase" style={{ color: darkMode ? '#ffe600' : '#857000' }}>
            // {sector.code}
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold mt-0.5">{sector.name}</h2>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          {Array.from({ length: totalSectors }, (_, i) => {
            const sNum = i + 1;
            const active = sNum === sector.sector;
            const cleared = sNum < sector.sector;
            return (
              <div
                key={sNum}
                className="px-3 py-1.5 border font-bold"
                style={{
                  borderColor: active ? '#ffe600' : darkMode ? 'rgba(255,255,255,0.16)' : 'rgba(20,21,24,0.2)',
                  background: active ? '#141518' : cleared ? 'rgba(13,138,97,0.12)' : 'transparent',
                  color: active ? '#ffe600' : cleared ? '#0d8a61' : darkMode ? '#8b93a0' : '#656c78',
                }}
              >
                SEC-0{sNum} {cleared ? '✓' : active ? '●' : ''}
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive CAD Blueprint Map Canvas */}
      <div
        className="relative border overflow-x-auto"
        style={{
          borderColor: darkMode ? 'rgba(255,255,255,0.18)' : '#141518',
          background: darkMode
            ? 'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px), #0e1015'
            : 'linear-gradient(to right, rgba(20,21,24,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,21,24,0.05) 1px, transparent 1px), #f8f9fa',
          backgroundSize: '32px 32px',
        }}
      >
        <div className="relative min-w-[980px] h-[390px]">
          {/* Column Labels */}
          <div className="absolute top-2.5 inset-x-0 flex pointer-events-none font-mono text-[10px] tracking-[0.2em] uppercase opacity-55">
            {['COL 01 // ENTRY', 'COL 02 // BRANCH', 'COL 03 // PREPARE', 'COL 04 // TERMINUS'].map((lbl, idx) => (
              <div key={lbl} style={{ position: 'absolute', left: COL_X[idx] - 72, width: 170 }} className="text-center">
                {lbl}
              </div>
            ))}
          </div>

          {/* SVG Branching Conduits */}
          <svg viewBox="0 0 1060 390" className="absolute inset-0 w-full h-full pointer-events-none">
            {sector.nodes.map((node) => {
              const p1 = posMap.get(node.id)!;
              const isFromDone = completedSet.has(node.id);
              const isFromCurrent = currentNodeId === node.id;
              return node.next_ids.map((nid) => {
                const p2 = posMap.get(nid);
                if (!p2) return null;
                const isNextAvail = availableSet.has(nid) && (isFromCurrent || (currentNodeId === null && node.col === 0));
                const isDoneEdge = isFromDone && completedSet.has(nid);
                const midX = (p1.x + p2.x) / 2;
                const d = `M ${p1.x + 86} ${p1.y + 12} C ${midX} ${p1.y + 12}, ${midX} ${p2.y + 12}, ${p2.x - 86} ${p2.y + 12}`;
                return (
                  <path
                    key={`${node.id}->${nid}`}
                    d={d}
                    fill="none"
                    stroke={isDoneEdge ? '#0d8a61' : isNextAvail ? lineActive : lineBase}
                    strokeWidth={isNextAvail ? 2.4 : isDoneEdge ? 2 : 1.3}
                    strokeDasharray={isNextAvail ? '7 4' : isDoneEdge ? undefined : '3 5'}
                  />
                );
              });
            })}
          </svg>

          {/* Interactive Tactical Node Cards */}
          {sector.nodes.map((node) => {
            const pos = posMap.get(node.id)!;
            const done = completedSet.has(node.id);
            const avail = availableSet.has(node.id);
            const vis = getNodeVisual(node.type);
            const isBoss = node.type === 'boss';

            return (
              <button
                key={node.id}
                type="button"
                disabled={!avail}
                onClick={() => avail && onSelectNode(node)}
                style={{
                  position: 'absolute',
                  left: pos.x - 92,
                  top: pos.y - 34,
                  width: 184,
                  borderColor: avail
                    ? isBoss
                      ? '#e03c28'
                      : '#141518'
                    : done
                      ? '#0d8a61'
                      : darkMode
                        ? 'rgba(255,255,255,0.14)'
                        : 'rgba(20,21,24,0.2)',
                  background: avail
                    ? isBoss
                      ? '#141518'
                      : darkMode
                        ? '#1c202a'
                        : '#ffffff'
                    : done
                      ? darkMode
                        ? 'rgba(13,138,97,0.16)'
                        : 'rgba(13,138,97,0.08)'
                      : darkMode
                        ? 'rgba(20,22,28,0.72)'
                        : 'rgba(255,255,255,0.68)',
                  color: avail && isBoss ? '#f4f5f7' : darkMode ? '#f1f3f6' : '#141518',
                  opacity: !avail && !done ? 0.56 : 1,
                }}
                className={`text-left border p-2.5 transition-all ef-cut ${
                  avail ? 'cursor-pointer ef-target-lock hover:-translate-y-0.5 shadow-sm' : 'cursor-default'
                }`}
              >
                {/* Top indicator bar */}
                {avail && (
                  <div
                    className={`h-1 w-full mb-2 ${isBoss ? 'ef-hazard-stripe' : ''}`}
                    style={!isBoss ? { background: '#ffe600' } : undefined}
                  />
                )}
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[9.5px] font-bold"
                    style={{
                      background: isBoss ? '#ffe600' : vis.bg,
                      color: isBoss ? '#141518' : darkMode && vis.color === '#141518' ? '#f1f3f6' : vis.color,
                    }}
                  >
                    {vis.icon}
                    {vis.tag}
                  </span>
                  <span className="font-mono text-[9.5px] opacity-65">
                    {done ? (
                      <span className="inline-flex items-center gap-0.5 font-bold" style={{ color: '#0d8a61' }}>
                        <Check className="w-3 h-3" /> CLEAR
                      </span>
                    ) : avail ? (
                      <span className="inline-flex items-center gap-0.5 font-bold" style={{ color: isBoss ? '#ffe600' : '#e03c28' }}>
                        <Crosshair className="w-3 h-3" /> DEPLOY
                      </span>
                    ) : (
                      node.code
                    )}
                  </span>
                </div>

                <div className="font-display font-extrabold text-xs mt-1.5 truncate">{node.title}</div>
                <div className="text-[10.5px] truncate mt-0.5 opacity-70">{node.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tactical Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono opacity-75">
        <div className="flex flex-wrap items-center gap-4">
          <span>[COMBAT] 常规接敌</span>
          <span style={{ color: '#e03c28' }}>[ELITE] 知识图谱形近精英</span>
          <span style={{ color: '#0082d6' }}>[SIGNAL] 失联终端奇遇</span>
          <span style={{ color: '#0d8a61' }}>[SUPPLY] 帝江号补给站</span>
          <span style={{ color: darkMode ? '#ffe600' : '#141518' }}>[BOSS] 扇区终局构筑体</span>
        </div>
        <span>点击高亮黄色节点部署出击 →</span>
      </div>
    </div>
  );
};
