import { useEffect } from 'react';
import type { BadgeDef } from '../../lib/profile';

const DISMISS_MS = 4200;

function Toast({ badge, onDismiss }: { badge: BadgeDef; onDismiss: (id: string) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(badge.id), DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [badge.id, onDismiss]);

  return (
    <button className="toast" onClick={() => onDismiss(badge.id)}>
      <span className="toast-icon">{badge.icon}</span>
      <span className="toast-body">
        <span className="toast-title">Achievement unlocked</span>
        <span className="toast-name">{badge.name}</span>
        <span className="toast-desc">{badge.desc}</span>
      </span>
    </button>
  );
}

interface BadgeToastProps {
  badges: BadgeDef[];
  onDismiss: (id: string) => void;
}

export function BadgeToast({ badges, onDismiss }: BadgeToastProps) {
  if (badges.length === 0) return null;
  return (
    <div className="toast-stack" aria-live="polite">
      {badges.map((b) => (
        <Toast key={b.id} badge={b} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
