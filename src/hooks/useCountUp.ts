import { useEffect, useRef, useState } from 'react';

/**
 * Counts a number up to `target` when `run` flips true. Preserves the target's
 * decimal places so 0.322 and 132 both animate cleanly.
 */
export function useCountUp(target: number, run: boolean, ms = 1200): string {
  const [value, setValue] = useState(0);
  const started = useRef(false);
  const decimals = (String(target).split('.')[1] ?? '').length;

  useEffect(() => {
    if (!run || started.current) return;
    started.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(target * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else setValue(target);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, target, ms]);

  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
