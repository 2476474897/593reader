import { useEffect, useRef } from 'react';

/**
 * Global / Scoped iOS-style left-edge swipe-right back gesture.
 * Touch starting within `edgePx` (default 34px) from left edge and dragging right >= 68px triggers `onBack()`.
 */
export function useEdgeSwipeBack(enabled: boolean, onBack: () => void, edgePx = 34) {
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const callbackRef = useRef(onBack);
  callbackRef.current = onBack;

  useEffect(() => {
    if (!enabled) return;

    const handleTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      if (t.clientX <= edgePx) {
        startRef.current = { x: t.clientX, y: t.clientY };
      } else {
        startRef.current = null;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!startRef.current) return;
      const t = e.changedTouches[0];
      const start = startRef.current;
      startRef.current = null;
      if (!t) return;
      const dx = t.clientX - start.x;
      const dy = Math.abs(t.clientY - start.y);
      if (dx >= 68 && dy < 56) {
        callbackRef.current();
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [enabled, edgePx]);
}
