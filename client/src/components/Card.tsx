import { Card as CardType, ODD_CARD_POWERS, SUIT_LABELS } from '@shared/types';
import { CardBackArt, ODD_CARD_ART, SUIT_CARD_ART, SuitIcon } from './CardIcons';

interface CardProps {
  card: CardType;
  playable?: boolean;
  disabled?: boolean;
  selectedTarget?: boolean;
  selected?: boolean;
  isTrump?: boolean;
  compact?: boolean;
  isNew?: boolean;
  disabledReason?: string;
  onClick?: () => void;
}

export function Card({
  card,
  playable = false,
  disabled = false,
  selectedTarget = false,
  selected = false,
  isTrump = false,
  compact = false,
  isNew = false,
  disabledReason,
  onClick,
}: CardProps) {
  const power = ODD_CARD_POWERS[card.rank];
  const artSrc = ODD_CARD_ART[card.rank] ?? SUIT_CARD_ART[card.suit];
  const interactive = Boolean(onClick);

  const title = disabled && disabledReason
    ? disabledReason
    : power
      ? `${card.rank} of ${SUIT_LABELS[card.suit]} — ${power.name}: ${power.fullAbility}`
      : `${card.rank} of ${SUIT_LABELS[card.suit]}`;

  const classes = [
    'playing-card',
    `suit-${card.suit}`,
    power ? 'card-character' : 'card-suit-only',
    compact ? 'compact' : '',
    interactive ? 'interactive' : '',
    playable ? 'playable' : '',
    selectedTarget ? 'selected-target' : '',
    selected ? 'mobile-selected' : '',
    disabled ? 'disabled' : '',
    isTrump ? 'is-trump' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={interactive ? onClick : undefined}
      title={title}
      aria-label={title}
      aria-disabled={disabled && !onClick}
    >
      {isNew && <span className="card-new-badge">NEW</span>}

      <div className="card-art-window">
        <img className="card-art-img" src={artSrc} alt="" draggable={false} />
        <div className="card-art-vignette" />
        <div className="card-inner-frame" />

        {/* Top-left ornamental suit-colored index badge */}
        <div className="card-index-badge top-left">
          <span className="card-rank">{card.rank}</span>
          <SuitIcon suit={card.suit} size={compact ? 10 : 12} />
        </div>

        {/* Even cards get a mirrored bottom-right badge + subtle suit ribbon */}
        {!power && (
          <>
            <div className="card-index-badge bottom-right">
              <span className="card-rank">{card.rank}</span>
              <SuitIcon suit={card.suit} size={compact ? 10 : 12} />
            </div>
            <div className="card-suit-ribbon">
              <span>{SUIT_LABELS[card.suit]}</span>
            </div>
          </>
        )}

        {/* Odd character cards get a dark storybook nameplate across the bottom */}
        {power && (
          <div className="card-nameplate">
            <span className="card-power-name">{power.name}</span>
            {!compact && <span className="card-power-short">{power.shortAbility}</span>}
          </div>
        )}
      </div>
    </button>
  );
}

export function CardBack({ mini = false }: { mini?: boolean }) {
  return (
    <div className={`card-back ${mini ? 'mini' : ''}`} aria-hidden="true">
      <CardBackArt mini={mini} />
      <div className="card-back-frame" />
    </div>
  );
}
