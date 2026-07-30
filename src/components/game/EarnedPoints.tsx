import { useCountUp } from '../../hooks/useCountUp';

interface EarnedPointsProps {
  points: number;
}

/**
 * The points earned on a solve, counting up rather than just appearing.
 *
 * useCountUp only runs once per mount, so callers must give this a `key` that
 * changes per round — otherwise the second solve would render its total flat.
 */
export function EarnedPoints({ points }: EarnedPointsProps) {
  const value = useCountUp(points, true, 900);

  return <em className="game-earned"> +{value} pts</em>;
}
