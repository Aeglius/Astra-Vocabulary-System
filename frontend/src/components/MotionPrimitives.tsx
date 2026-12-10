import React, { useEffect, useRef, useState } from 'react';

function readAnimSpeed(): number {
  if (typeof document === 'undefined') return 1;
  const root = document.documentElement;
  if (root.getAttribute('data-anim') === 'off') return 0;
  const raw = parseFloat(getComputedStyle(root).getPropertyValue('--anim-speed') || '1');
  return Number.isFinite(raw) ? raw : 1;
}

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  durationMs?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Smooth GPU-friendly tabular number counter roll-up (ease-out quart).
 * Respects global data-anim="off" and --anim-speed instantaneously.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  durationMs = 560,
  suffix = '',
  prefix = '',
  className = '',
  style,
}) => {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(0);

  useEffect(() => {
    const speed = readAnimSpeed();
    const target = Number.isFinite(value) ? value : 0;
    if (speed <= 0 || durationMs <= 0) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const from = prevRef.current;
    const dur = Math.max(120, Math.min(900, durationMs / speed));
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 4);
      const next = from + (target - from) * eased;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <span className={`tabular-nums ${className}`} style={style}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface ScrambleTextProps {
  text: string;
  triggerKey?: string | number;
  durationMs?: number;
  className?: string;
  style?: React.CSSProperties;
}

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#-_';

/**
 * Hypergryph / Endfield-grade tactical glyph decode animation.
 * Rapidly resolves Latin/digit characters from technical glyphs left-to-right
 * while keeping CJK characters clean and legible; respects data-anim="off".
 */
export const ScrambleText: React.FC<ScrambleTextProps> = ({
  text,
  triggerKey,
  durationMs = 280,
  className = '',
  style,
}) => {
  const [output, setOutput] = useState(text);

  useEffect(() => {
    const speed = readAnimSpeed();
    if (speed <= 0 || !text) {
      setOutput(text);
      return;
    }

    const dur = Math.max(120, Math.min(520, durationMs / speed));
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const progress = Math.min(1, (now - start) / dur);
      const lockedCount = Math.floor(progress * text.length);
      let next = '';

      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (i < lockedCount || ch === ' ' || !/[A-Za-z0-9]/.test(ch)) {
          next += ch;
        } else {
          const idx = Math.floor((now / 26 + i * 7) % SCRAMBLE_GLYPHS.length);
          next += SCRAMBLE_GLYPHS[idx];
        }
      }

      setOutput(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        setOutput(text);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [text, triggerKey, durationMs]);

  return (
    <span className={className} style={style}>
      {output}
    </span>
  );
};
