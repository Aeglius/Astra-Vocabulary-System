/**
 * Astra Vocabulary System - 12-Paradigm Semantic UI Primitives
 * Guarantees that every newly built view (Knowledge Graph, Behavior Diagnostics,
 * Cross-Book Hub, Review/Wrongbook upgrades) automatically adopts the active
 * paradigm's geometry, surface rules, typography, and motion without duplicating
 * 12 separate copies of business code.
 */

import React from 'react';
import type { ThemeStyle } from '../../types';

const SHARP_PARADIGMS = new Set<ThemeStyle>([
  'editorial',
  'arch-deck',
  'tokyo-tdc',
  'dumbar-poster',
  'cinema-monograph',
  'endfield-protocol',
]);

export function getParadigmRadius(themeStyle: ThemeStyle, size: 'card' | 'panel' | 'pill' = 'panel'): string {
  if (SHARP_PARADIGMS.has(themeStyle)) {
    if (themeStyle === 'cinema-monograph') return 'rounded-[4px]';
    return 'rounded-none';
  }
  if (themeStyle === 'song-celadon') {
    return size === 'pill' ? 'rounded-full' : 'rounded-2xl';
  }
  if (themeStyle === 'livepaper-dot') {
    return size === 'pill' ? 'rounded-full' : 'rounded-[18px]';
  }
  if (themeStyle === 'geometric') {
    return size === 'pill' ? 'rounded-md' : 'rounded-lg';
  }
  return size === 'pill' ? 'rounded-full' : size === 'card' ? 'rounded-2xl' : 'rounded-[28px]';
}

export function getParadigmEnterClass(themeStyle: ThemeStyle): string {
  switch (themeStyle) {
    case 'song-celadon':
      return 'celadon-enter';
    case 'cinema-monograph':
      return 'cinema-dissolve';
    case 'livepaper-dot':
      return 'livepaper-settle';
    case 'endfield-protocol':
      return 'ef-shutter';
    default:
      return 'astra-enter';
  }
}

interface AstraSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  themeStyle: ThemeStyle;
  variant?: 'panel' | 'card' | 'inset' | 'monolith';
  chamfer?: boolean;
}

export const AstraSurface: React.FC<AstraSurfaceProps> = ({
  themeStyle,
  variant = 'panel',
  chamfer = false,
  className = '',
  style,
  children,
  ...rest
}) => {
  const radius = getParadigmRadius(themeStyle, variant === 'card' ? 'card' : 'panel');
  const baseClass =
    variant === 'inset'
      ? 'astra-inset'
      : variant === 'card'
        ? 'astra-card'
        : variant === 'monolith' && themeStyle === 'endfield-protocol'
          ? 'border'
          : 'astra-panel';
  const chamferCls = chamfer && themeStyle === 'endfield-protocol' ? 'ef-cut' : '';
  const mergedStyle: React.CSSProperties =
    variant === 'monolith' && themeStyle === 'endfield-protocol'
      ? { background: 'var(--ef-monolith)', color: 'var(--ef-monolith-fg)', borderColor: 'var(--surface-border-strong)', ...style }
      : style || {};

  return (
    <div className={`${baseClass} ${radius} ${chamferCls} ${className}`} style={mergedStyle} {...rest}>
      {children}
    </div>
  );
};

interface AstraPageHeaderProps {
  themeStyle: ThemeStyle;
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const AstraPageHeader: React.FC<AstraPageHeaderProps> = ({
  themeStyle,
  eyebrow,
  title,
  subtitle,
  rightSlot,
}) => {
  const isEndfield = themeStyle === 'endfield-protocol';
  const isEditorial = themeStyle === 'editorial';
  const isCeladon = themeStyle === 'song-celadon';

  return (
    <header
      className={`flex flex-wrap items-end justify-between gap-4 pb-4 ${
        isEditorial ? 'border-b-2' : 'border-b'
      }`}
      style={{ borderColor: isEndfield ? 'var(--surface-border-strong)' : 'var(--surface-divider, var(--surface-border))' }}
    >
      <div className="space-y-1.5 min-w-0">
        <div
          className="font-mono text-[11px] uppercase tracking-[0.2em] font-bold"
          style={{ color: isEndfield ? 'var(--ef-yellow-text)' : 'var(--brand)' }}
        >
          {isEndfield ? `// ${eyebrow}` : eyebrow}
        </div>
        <h1 className={`font-display text-2xl sm:text-3xl tracking-tight ${isCeladon ? 'font-normal' : 'font-bold'}`}>
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            {subtitle}
          </p>
        )}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </header>
  );
};

interface AstraMetricTileProps {
  themeStyle: ThemeStyle;
  label: string;
  value: React.ReactNode;
  hint?: string;
  accentColor?: string;
}

export const AstraMetricTile: React.FC<AstraMetricTileProps> = ({
  themeStyle,
  label,
  value,
  hint,
  accentColor,
}) => {
  const radius = getParadigmRadius(themeStyle, 'card');
  return (
    <div
      className={`astra-card ${radius} p-4 sm:p-5 space-y-1.5`}
      style={themeStyle === 'endfield-protocol' ? { borderColor: 'var(--surface-border-strong)' } : undefined}
    >
      <div className="font-mono text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>
        {label}
      </div>
      <div
        className="font-display text-2xl sm:text-3xl font-bold tabular-nums leading-none"
        style={accentColor ? { color: accentColor } : undefined}
      >
        {value}
      </div>
      {hint && (
        <div className="text-xs pt-0.5" style={{ color: 'var(--text-secondary)' }}>
          {hint}
        </div>
      )}
    </div>
  );
};
