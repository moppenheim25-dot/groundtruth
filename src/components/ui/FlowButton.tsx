import { ArrowRight } from 'lucide-react';
import './flow-button.css';

interface FlowButtonProps {
  text?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  className?: string;
}

/**
 * Animated CTA pill — bordered by default, morphs to a filled ink rounded-rect
 * on hover with sliding arrows and an expanding circle. Ported from a Tailwind
 * component to this project's token-based CSS (see flow-button.css).
 */
export function FlowButton({
  text = 'Modern Button',
  onClick,
  type = 'button',
  className = '',
}: FlowButtonProps) {
  return (
    <button type={type} onClick={onClick} className={`flow-button ${className}`.trim()}>
      <ArrowRight className="flow-button__arrow flow-button__arrow-left" size={16} aria-hidden="true" />
      <span className="flow-button__text">{text}</span>
      <span className="flow-button__circle" aria-hidden="true" />
      <ArrowRight className="flow-button__arrow flow-button__arrow-right" size={16} aria-hidden="true" />
    </button>
  );
}
