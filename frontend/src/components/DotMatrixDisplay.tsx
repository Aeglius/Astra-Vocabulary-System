import React from 'react';

/**
 * Authentic Nothing OS / NDot 5x7 dot-matrix SVG glyph renderer
 * Pure inline SVG (zero external font dependencies) for crisp numeric telemetry,
 * countdowns, percentages, and LivePaper headers.
 */
const GLYPHS: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00100', '00100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
};

interface DotTextProps {
  text: string;
  dotSize?: number;
  gap?: number;
  color?: string;
  accentLast?: boolean;
  accentColor?: string;
  className?: string;
}

export const DotMatrixText: React.FC<DotTextProps> = ({
  text,
  dotSize = 3,
  gap = 1.6,
  color = 'currentColor',
  accentLast = false,
  accentColor = 'var(--brand)',
  className = '',
}) => {
  const chars = text.toUpperCase().split('');
  const step = dotSize + gap;
  const charGap = step * 1.4;
  const circles: React.ReactNode[] = [];
  let cursorX = 0;

  chars.forEach((ch, ci) => {
    const grid = GLYPHS[ch] || GLYPHS[' '];
    const cols = grid[0].length;
    const fill = accentLast && ci === chars.length - 1 ? accentColor : color;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === '1') {
          circles.push(
            <circle
              key={`${ci}-${r}-${c}`}
              cx={cursorX + c * step + dotSize / 2}
              cy={r * step + dotSize / 2}
              r={dotSize / 2}
              fill={fill}
            />
          );
        }
      }
    }
    cursorX += cols * step + charGap;
  });

  const width = Math.max(1, cursorX - charGap);
  const height = 7 * step - gap;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-label={text}
      role="img"
    >
      {circles}
    </svg>
  );
};

interface DotRingProps {
  percent: number;
  size?: number;
  dots?: number;
}

export const DotMatrixRing: React.FC<DotRingProps> = ({ percent, size = 128, dots = 24 }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const activeCount = Math.round((clamped / 100) * dots);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.4;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {Array.from({ length: dots }).map((_, i) => {
          const angle = ((i / dots) * 360 - 90) * (Math.PI / 180);
          const x = cx + Math.cos(angle) * radius;
          const y = cy + Math.sin(angle) * radius;
          const isLit = i < activeCount;
          const isHead = isLit && i === activeCount - 1;
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={isHead ? 3.8 : 2.7}
              fill={isHead ? 'var(--brand)' : isLit ? 'var(--text-primary)' : 'var(--surface-border)'}
              className={isHead ? 'livepaper-ring-dot livepaper-led-pulse' : 'livepaper-ring-dot'}
              style={{ animationDelay: `${i * 18}ms` }}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
        <DotMatrixText text={`${clamped}%`} dotSize={2.6} gap={1.2} accentLast />
      </div>
    </div>
  );
};
