import { getTrickScore } from '@shared/engine';

const TIER_LABELS = {
  humble: 'Humble',
  defeated: 'Defeated',
  victorious: 'Victorious',
  greedy: 'Greedy',
} as const;

function segmentClass(n: number): string {
  if (n <= 3) return 'seg-humble';
  if (n <= 6) return 'seg-defeated';
  if (n <= 9) return 'seg-victorious';
  return 'seg-greedy';
}

export function TrickMeter({ tricksWon }: { tricksWon: number }) {
  const { points, tier } = getTrickScore(tricksWon);

  return (
    <div className="trick-meter" title="Tricks won this round and projected end-of-round points">
      <div className="trick-meter-top">
        <span className="trick-meter-count">
          {tricksWon} {tricksWon === 1 ? 'trick' : 'tricks'}
        </span>
        <span className={`trick-meter-tier tier-${tier}`}>
          {TIER_LABELS[tier]} · {points} pt{points === 1 ? '' : 's'}
        </span>
      </div>
      <div className="trick-meter-bar" role="meter" aria-valuenow={tricksWon} aria-valuemin={0} aria-valuemax={13}>
        {Array.from({ length: 14 }, (_, n) => (
          <div
            key={n}
            className={`meter-cell ${segmentClass(n)} ${n <= tricksWon ? 'filled' : ''} ${n === tricksWon ? 'current' : ''}`}
            title={`${n} tricks → ${getTrickScore(n).points} pts (${TIER_LABELS[getTrickScore(n).tier]})`}
          />
        ))}
      </div>
      <div className="trick-meter-legend">
        <span>0–3: 6</span>
        <span>4–6: 1–3</span>
        <span>7–9: 6</span>
        <span>10+: 0</span>
      </div>
    </div>
  );
}
