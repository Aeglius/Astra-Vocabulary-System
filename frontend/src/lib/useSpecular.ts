import { useEffect } from 'react';

/**
 * Lightweight mouse-tracking specular reflection engine for Liquid Glass surfaces.
 * Updates --mx / --my on hovered `.astra-specular` elements with zero React re-renders.
 */
export function useSpecularPointer(): void {
  useEffect(() => {
    let rafId = 0;
    const onMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const target = (e.target as HTMLElement | null)?.closest?.('.astra-specular') as HTMLElement | null;
        if (!target) return;
        const rect = target.getBoundingClientRect();
        target.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
        target.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);
}
