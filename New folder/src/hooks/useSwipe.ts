import {useEffect, useRef, type RefObject} from 'react';

type SwipeHandlers = {
  onSwipeLeft?: (velocity: number) => void;
  onSwipeRight?: (velocity: number) => void;
  onTap?: (x: number, y: number) => void;
  minDistance?: number;
  tapDistance?: number;
};

export function useSwipe(
  target: RefObject<HTMLElement>,
  {onSwipeLeft, onSwipeRight, onTap, minDistance = 60, tapDistance = 12}: SwipeHandlers
) {
  const startRef = useRef<{x: number; y: number; time: number} | null>(null);

  useEffect(() => {
    const element = target.current;
    if (!element) return;

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      if (event.button !== 0) return;
      const targetEl = event.target as HTMLElement | null;
      if (targetEl?.closest('[data-swipe-ignore="true"]')) return;
      startRef.current = {
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
      };
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!startRef.current) return;
      const dx = event.clientX - startRef.current.x;
      const dy = event.clientY - startRef.current.y;
      const dt = Math.max(1, performance.now() - startRef.current.time);
      startRef.current = null;

      if (Math.abs(dx) <= tapDistance && Math.abs(dy) <= tapDistance) {
        onTap?.(event.clientX, event.clientY);
        return;
      }

      if (Math.abs(dx) < minDistance) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) return;

      const velocity = Math.abs(dx) / dt;

      if (dx < 0) {
        onSwipeLeft?.(velocity);
      } else {
        onSwipeRight?.(velocity);
      }
    };

    const onPointerCancel = () => {
      startRef.current = null;
    };

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointerup', onPointerUp);
    element.addEventListener('pointercancel', onPointerCancel);

    return () => {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [minDistance, onSwipeLeft, onSwipeRight, onTap, tapDistance, target]);
}
