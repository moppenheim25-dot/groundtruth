import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Key, ReactNode } from 'react';
import './dynamic-button.css';

/** How long the label/icon crossfade runs — must match dyn-swap-* in the CSS. */
const SWAP_MS = 180;

type DynamicButtonVariant = 'primary' | 'secondary';

type SwapContent = {
  text: string;
  icon: ReactNode;
};

interface DynamicButtonProps {
  text?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  className?: string;
  /** primary = filled ink (destinations), secondary = glass outline (repeat actions). */
  variant?: DynamicButtonVariant;
  icon?: ReactNode;
  /** Changing this (or `text`) crossfades the content and re-measures the width. */
  stateKey?: Key;
  width?: 'content' | 'full';
}

/**
 * Animated action button — smoothly resizes to fit new content and crossfades
 * its label/icon whenever the action or its state changes.
 *
 * Ported from the 21st.dev component "Dynamic Button" by @dqnamo
 * (https://21st.dev/@dqnamo/components/dynamic-button). The original is
 * Tailwind + motion/react; this port drops both — utilities become token CSS in
 * dynamic-button.css, and the spring width / AnimatePresence crossfade become a
 * CSS width transition plus keyframes driven by the swap state below.
 */
export function DynamicButton({
  text = 'Continue',
  onClick,
  type = 'button',
  className = '',
  variant = 'primary',
  icon,
  stateKey,
  width = 'content',
}: DynamicButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);

  const contentKey = String(stateKey ?? text);
  const shouldMeasure = width === 'content';

  // Content as it was last painted — the snapshot that animates out on a swap.
  const committedRef = useRef<SwapContent>({ text, icon });
  const [swap, setSwap] = useState<{ key: string; outgoing: SwapContent | null }>({
    key: contentKey,
    outgoing: null,
  });

  // Adjusting state during render (rather than in an effect) keeps the outgoing
  // and incoming content in the same commit, so the crossfade has no dropped frame.
  if (swap.key !== contentKey) {
    setSwap({ key: contentKey, outgoing: committedRef.current });
  }

  useEffect(() => {
    committedRef.current = { text, icon };
  });

  useEffect(() => {
    if (!swap.outgoing) return;
    const id = window.setTimeout(() => setSwap((s) => ({ ...s, outgoing: null })), SWAP_MS);
    return () => window.clearTimeout(id);
  }, [swap]);

  const syncWidth = useCallback(() => {
    const button = buttonRef.current;
    const measure = measureRef.current;
    if (!button || !measure) return;

    const styles = window.getComputedStyle(button);
    const horizontal =
      Number.parseFloat(styles.paddingLeft) +
      Number.parseFloat(styles.paddingRight) +
      Number.parseFloat(styles.borderLeftWidth) +
      Number.parseFloat(styles.borderRightWidth);

    const next = Math.ceil(measure.scrollWidth + horizontal);
    setMeasuredWidth((current) => (current === next ? current : next));
  }, []);

  useLayoutEffect(() => {
    if (!shouldMeasure) {
      setMeasuredWidth(null);
      return;
    }

    syncWidth();

    const measure = measureRef.current;
    if (!measure) return;

    // Observing the hidden twin covers content swaps and font loading alike.
    const observer = new ResizeObserver(syncWidth);
    observer.observe(measure);
    window.addEventListener('resize', syncWidth);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncWidth);
    };
  }, [shouldMeasure, syncWidth]);

  const isSwapping = swap.outgoing !== null;
  const slotClass = `dyn-button__slot${isSwapping ? ' dyn-button__slot--in' : ''}`;

  return (
    <button
      ref={buttonRef}
      type={type}
      onClick={onClick}
      style={shouldMeasure && measuredWidth !== null ? { width: `${measuredWidth}px` } : undefined}
      className={`dyn-button dyn-button--${variant}${width === 'full' ? ' dyn-button--full' : ''} ${className}`.trim()}
    >
      <span className="dyn-button__content">
        {icon && (
          <span className="dyn-button__stack dyn-button__stack--icon">
            {swap.outgoing?.icon && (
              <span key={`${swap.outgoing.text}-out`} className="dyn-button__slot dyn-button__slot--out">
                {swap.outgoing.icon}
              </span>
            )}
            <span key={contentKey} className={slotClass}>
              {icon}
            </span>
          </span>
        )}
        <span className="dyn-button__stack">
          {swap.outgoing && (
            <span key={`${swap.outgoing.text}-out`} className="dyn-button__slot dyn-button__slot--out">
              {swap.outgoing.text}
            </span>
          )}
          <span key={contentKey} className={slotClass}>
            {text}
          </span>
        </span>
      </span>

      {/* Hidden twin at natural width — the target the button animates toward. */}
      <span ref={measureRef} className="dyn-button__measure" aria-hidden="true">
        {icon && <span className="dyn-button__measure-icon">{icon}</span>}
        <span>{text}</span>
      </span>
    </button>
  );
}
