import { useEffect, useRef, useState } from 'react';
import { useCountUp } from '../../hooks/useCountUp';

interface CountStatProps {
  value: number;
  label: string;
  suffix?: string;
}

/** A big chrome number that counts up when it scrolls into view. */
export function CountStat({ value, label, suffix = '' }: CountStatProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRun(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRun(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const shown = useCountUp(value, run);

  return (
    <div ref={ref} className="countstat">
      <span className="countstat-value chrome">
        {shown}
        {suffix}
      </span>
      <span className="countstat-label">{label}</span>
    </div>
  );
}
