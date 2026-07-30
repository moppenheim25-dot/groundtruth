import { ArrowRight } from 'lucide-react';
import './flow-button.css';

interface FlowButtonProps {
  text?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  className?: string;
  /**
   * 'outline' (default) is the original: transparent until the ink circle
   * blooms on hover. 'filled' starts already inked — used for the hero CTA,
   * which sits beside three glass-pill chips and would otherwise read as a
   * fourth chip rather than the primary action.
   */
  variant?: 'outline' | 'filled';
}

/**
 * Animated CTA pill — sliding arrows and an expanding ink circle on hover.
 * Ported from a Tailwind component to this project's token-based CSS
 * (see flow-button.css); no Tailwind or shadcn is installed.
 */
export function FlowButton({
  text = 'Modern Button',
  onClick,
  type = 'button',
  className = '',
  variant = 'outline',
}: FlowButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`flow-button flow-button--${variant} ${className}`.trim()}
    >
      <ArrowRight className="flow-button__arrow flow-button__arrow-left" size={16} aria-hidden="true" />
      <span className="flow-button__text">{text}</span>
      <span className="flow-button__circle" aria-hidden="true" />
      <ArrowRight className="flow-button__arrow flow-button__arrow-right" size={16} aria-hidden="true" />
    </button>
  );
}
