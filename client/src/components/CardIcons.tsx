import { Rank, Suit } from '@shared/types';

export const ODD_CARD_ART: Partial<Record<Rank, string>> = {
  1: '/art/swan.jpg',
  3: '/art/fox.jpg',
  5: '/art/woodcutter.jpg',
  7: '/art/treasure.jpg',
  9: '/art/witch.jpg',
  11: '/art/monarch.jpg',
};

export const SUIT_CARD_ART: Record<Suit, string> = {
  bells: '/art/suit-bells.jpg',
  keys: '/art/suit-keys.jpg',
  moons: '/art/suit-moons.jpg',
};

export const CARD_BACK_ART = '/art/card-back.jpg';

export function SuitIcon({ suit, size = 18 }: { suit: Suit; size?: number }) {
  if (suit === 'bells') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="12" cy="3.2" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 4.6a6 6 0 0 0-5.4 5.95c0 3.2-1.15 5.15-2.35 6.45a.9.9 0 0 0 .67 1.5h14.16a.9.9 0 0 0 .67-1.5c-1.2-1.3-2.35-3.25-2.35-6.45A6 6 0 0 0 12 4.6Z" />
        <path d="M9.6 19.3a2.4 2.4 0 0 0 4.8 0H9.6Z" />
      </svg>
    );
  }
  if (suit === 'keys') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M15.4 2.8a5.6 5.6 0 0 0-5.3 7.42l-7.1 7.1a1 1 0 0 0-.29.7V20.5a1 1 0 0 0 1 1h2.4a.9.9 0 0 0 .9-.9v-1.15h1.2a.9.9 0 0 0 .9-.9v-1.2h1.15l2.58-2.58a5.6 5.6 0 1 0 2.56-11.97Zm1.35 3.25a1.55 1.55 0 1 1-2.19 2.19 1.55 1.55 0 0 1 2.19-2.19Z"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.2 15.8A7.6 7.6 0 0 1 8.6 3.7a8.6 8.6 0 1 0 11.4 11.7 7.8 7.8 0 0 1-3.8.4Z" />
      <path d="M17.2 4.2l.65 1.75 1.75.65-1.75.65-.65 1.75-.65-1.75-1.75-.65 1.75-.65.65-1.75Z" />
    </svg>
  );
}

export function PowerIcon({ rank, size = 24 }: { rank: Rank; size?: number }) {
  switch (rank) {
    case 1: // Swan
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 17c2.5 2 5.5 2.5 9.5 1.8 3.2-.6 5.5-2.6 6.5-5.3-1.8-.3-3.2.2-4.6 1.2-1.8 1.2-3.7 1.3-5.2-.1-1.3-1.2-1.2-3.5.3-4.8 1.6-1.4 2.2-3.1 1.4-4.5-.8-1.4-3-1.4-3.7.2-.6 1.3.1 2.7 1 3.3" />
          <path d="M12.2 5.3L14.5 6" />
          <path d="M3 19.5c2 .8 4 .8 6 0 2 .8 4 .8 6 0 2 .8 4 .8 6 0" />
        </svg>
      );
    case 3: // Fox
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 5.5L9.5 9h5l5-3.5L18.5 14l-6.5 6-6.5-6-1-8.5Z" />
          <path d="M9.5 13.5h.01M14.5 13.5h.01" strokeWidth="2.4" />
          <path d="M11 16.5l1 1 1-1" />
        </svg>
      );
    case 5: // Woodcutter (Axe)
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 20L17.5 6.5" />
          <path d="M12 4.5c2.2 1.2 4.6 1.5 6.8.9-.6 2.8-1.8 5.2-3.8 7-1.6-1.4-3.2-2.9-4.5-4.7 0-1.1.6-2.3 1.5-3.2Z" />
        </svg>
      );
    case 7: // Treasure (Gem / Coin)
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6.5 5h11l3 4.5L12 20 3.5 9.5 6.5 5Z" />
          <path d="M3.5 9.5h17M12 20l-3-10.5L10.5 5M12 20l3-10.5L13.5 5" />
        </svg>
      );
    case 9: // Witch (Hat / Spark)
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 18.5c4.5 1.4 12.5 1.4 17 0-2.2-1.8-4.5-2.6-6-2.8L12.5 4.5c-1.8 2.2-3.6 3.5-5 4.2l1.2 1.2L8.2 15.7c-1.5.2-3 .9-4.7 2.8Z" />
          <path d="M17.5 5v3M16 6.5h3" />
        </svg>
      );
    case 11: // Monarch (Crown)
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 17.5L5 7.5l4.5 4L12 6l2.5 5.5 4.5-4 1.5 10H3.5Z" />
          <path d="M5 20h14" />
        </svg>
      );
    default:
      return null;
  }
}

export function CardBackArt({ mini = false }: { mini?: boolean }) {
  return (
    <img
      src={CARD_BACK_ART}
      alt=""
      draggable={false}
      className={`card-back-img ${mini ? 'mini' : ''}`}
    />
  );
}
