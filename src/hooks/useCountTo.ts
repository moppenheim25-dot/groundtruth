import { useEffect, useRef, useState } from 'react';

/**
 * Animates toward `target` every time it changes — including the first render,
 * which counts up from zero.
 *
 * Distinct from useCountUp, which is deliberately mount-only for the
 * scroll-triggered stat band. This one tracks a value that keeps moving (live
 * XP), resuming mid-flight if the target changes again.
 */
export function useCountTo(target: number, ms = 900): number {
  const [display, setDisplay] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    const from = currentRef.current;
    if (from === target) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    let raf = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = from + (target - from) * eased;

      currentRef.current = value;
      setDisplay(value);

      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    raf = requestAnimationFrame(tick);
    // currentRef holds the last painted frame, so a re-target resumes from there.
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);

  return Math.round(display);
}
