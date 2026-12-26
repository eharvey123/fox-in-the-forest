export type Suit = 'bells' | 'keys' | 'moons';
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export const SUITS: readonly Suit[] = ['bells', 'keys', 'moons'] as const;
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

export const SUIT_LABELS: Record<Suit, string> = {
  bells: 'Bells',
  keys: 'Keys',
  moons: 'Moons',
};

export interface CardPowerMeta {
  name: string;
  shortAbility: string;
  fullAbility: string;
}

export const ODD_CARD_POWERS: Partial<Record<Rank, CardPowerMeta>> = {
  1: {
    name: 'Swan',
    shortAbility: 'If lost, lead next',
    fullAbility: 'If you play this card and lose the trick, you lead the next trick.',
  },
  3: {
    name: 'Fox',
    shortAbility: 'May swap Decree',
    fullAbility:
      'When you play this card, you may immediately exchange the Decree card (trump) with a card from your hand.',
  },
  5: {
    name: 'Woodcutter',
    shortAbility: 'Draw 1, tuck 1',
    fullAbility:
      'When you play this card, draw 1 card from the deck, then choose any 1 card from your hand to place face down on the bottom of the deck.',
  },
  7: {
    name: 'Treasure',
    shortAbility: '+1 pt to winner',
    fullAbility: 'The winner of the trick immediately gains 1 point for each Treasure (7) in the trick.',
  },
  9: {
    name: 'Witch',
    shortAbility: 'Solo 9 is trump',
    fullAbility:
      'When determining the winner of a trick with only one 9, treat it as if it belongs to the trump suit. (Does not change suit to follow.)',
  },
  11: {
    name: 'Monarch',
    shortAbility: 'Lead: 1 or highest',
    fullAbility:
      'When you lead this card, if your opponent has cards of this suit, they must play either the 1 (Swan) or their highest-ranked card of this suit.',
  },
};

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type PlayerSeat = 0 | 1;
export type TargetScore = 16 | 21 | 35;
export type TrickTier = 'humble' | 'defeated' | 'victorious' | 'greedy';
export type GamePhase = 'waiting' | 'playing' | 'round_end' | 'game_over';

export interface TrickCard {
  player: PlayerSeat;
  card: Card;
}

export interface CurrentTrick {
  lead: TrickCard | null;
  follow: TrickCard | null;
}

export type PendingAction =
  | null
  | { type: 'fox_exchange'; player: PlayerSeat }
  | { type: 'woodcutter_discard'; player: PlayerSeat; drawnCardId?: string }
  | {
      type: 'trick_pause';
      winner: PlayerSeat;
      treasurePoints: number;
      swanTriggered: boolean;
      witchTriggered: boolean;
      nextLeader: PlayerSeat;
    };

export interface TrickResult {
  trickNumber: number;
  lead: TrickCard;
  follow: TrickCard;
  winner: PlayerSeat;
  treasurePoints: number;
  swanTriggered: boolean;
  witchTriggered: boolean;
  nextLeader: PlayerSeat;
  decreeSuitAtResolution: Suit;
}

export interface RoundSummary {
  roundNumber: number;
  tricksWon: [number, number];
  trickPoints: [number, number];
  treasurePoints: [number, number];
  roundTotal: [number, number];
  cumulativeScores: [number, number];
  tiers: [TrickTier, TrickTier];
}

export type GameEventKind = 'info' | 'power' | 'score' | 'system';

export interface GameEvent {
  id: string;
  timestamp: number;
  text: string;
  kind: GameEventKind;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  seat: PlayerSeat;
  text: string;
  timestamp: number;
}

export interface PlayerInfo {
  seat: PlayerSeat;
  name: string;
  connected: boolean;
  isBot: boolean;
}

export interface ServerGameState {
  roomCode: string;
  targetScore: TargetScore;
  isBotGame: boolean;
  phase: GamePhase;
  players: [PlayerInfo | null, PlayerInfo | null];
  hands: [Card[], Card[]];
  deck: Card[];
  decreeCard: Card | null;
  currentTrick: CurrentTrick;
  lastTrick: TrickResult | null;
  trickNumber: number;
  tricksWon: [number, number];
  roundTreasurePoints: [number, number];
  scores: [number, number];
  roundNumber: number;
  dealer: PlayerSeat;
  leadPlayer: PlayerSeat;
  activePlayer: PlayerSeat;
  pendingAction: PendingAction;
  roundHistory: RoundSummary[];
  gameWinner: PlayerSeat | null;
  readyForNextRound: [boolean, boolean];
  events: GameEvent[];
  chat: ChatMessage[];
}

export interface ClientGameState {
  roomCode: string;
  targetScore: TargetScore;
  isBotGame: boolean;
  phase: GamePhase;
  mySeat: PlayerSeat;
  players: [PlayerInfo | null, PlayerInfo | null];
  myHand: Card[];
  opponentHandCount: number;
  deckCount: number;
  decreeCard: Card | null;
  currentTrick: CurrentTrick;
  lastTrick: TrickResult | null;
  trickNumber: number;
  tricksWon: [number, number];
  roundTreasurePoints: [number, number];
  scores: [number, number];
  roundNumber: number;
  dealer: PlayerSeat;
  leadPlayer: PlayerSeat;
  activePlayer: PlayerSeat;
  pendingAction: PendingAction;
  legalCardIds: string[];
  roundHistory: RoundSummary[];
  gameWinner: PlayerSeat | null;
  readyForNextRound: [boolean, boolean];
  events: GameEvent[];
  chat: ChatMessage[];
}

export interface AckOk<T = Record<string, never>> {
  ok: true;
  data: T;
}

export interface AckError {
  ok: false;
  error: string;
}

export type AckResponse<T = Record<string, never>> = AckOk<T> | AckError;

export interface SessionJoinData {
  roomCode: string;
  playerToken: string;
  seat: PlayerSeat;
  playerName: string;
}

export interface CreateRoomPayload {
  playerName: string;
  targetScore: TargetScore;
  vsBot?: boolean;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
}

export interface RejoinRoomPayload {
  roomCode: string;
  playerToken: string;
}

export interface PlayCardPayload {
  cardId: string;
}

export interface FoxExchangePayload {
  handCardId: string | null;
}

export interface WoodcutterDiscardPayload {
  handCardId: string;
}

export interface ChatSendPayload {
  text: string;
}

export interface ClientToServerEvents {
  'room:create': (payload: CreateRoomPayload, cb: (res: AckResponse<SessionJoinData>) => void) => void;
  'room:join': (payload: JoinRoomPayload, cb: (res: AckResponse<SessionJoinData>) => void) => void;
  'room:rejoin': (payload: RejoinRoomPayload, cb: (res: AckResponse<SessionJoinData>) => void) => void;
  'room:addBot': (cb: (res: AckResponse) => void) => void;
  'room:leave': (cb?: (res: AckResponse) => void) => void;
  'game:playCard': (payload: PlayCardPayload, cb: (res: AckResponse) => void) => void;
  'game:foxExchange': (payload: FoxExchangePayload, cb: (res: AckResponse) => void) => void;
  'game:woodcutterDiscard': (payload: WoodcutterDiscardPayload, cb: (res: AckResponse) => void) => void;
  'game:readyNextRound': (cb: (res: AckResponse) => void) => void;
  'game:rematch': (cb: (res: AckResponse) => void) => void;
  'chat:send': (payload: ChatSendPayload, cb: (res: AckResponse) => void) => void;
}

export interface ServerToClientEvents {
  'game:state': (state: ClientGameState) => void;
  'room:notice': (notice: { message: string; kind: 'info' | 'warning' | 'error' }) => void;
}
