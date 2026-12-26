import {
  Card,
  ClientGameState,
  GameEvent,
  GameEventKind,
  ODD_CARD_POWERS,
  PendingAction,
  PlayerSeat,
  RANKS,
  RoundSummary,
  ServerGameState,
  Suit,
  SUIT_LABELS,
  SUITS,
  TargetScore,
  TrickCard,
  TrickResult,
  TrickTier,
} from './types';

let eventCounter = 0;

function makeEventId(): string {
  eventCounter += 1;
  return `evt-${Date.now()}-${eventCounter}`;
}

export function otherSeat(seat: PlayerSeat): PlayerSeat {
  return seat === 0 ? 1 : 0;
}

export function formatCardName(card: Card): string {
  const power = ODD_CARD_POWERS[card.rank];
  const base = `${card.rank} of ${SUIT_LABELS[card.suit]}`;
  return power ? `${base} (${power.name})` : base;
}

function createEvent(text: string, kind: GameEventKind = 'info'): GameEvent {
  return { id: makeEventId(), timestamp: Date.now(), text, kind };
}

function appendEvent(state: ServerGameState, text: string, kind: GameEventKind = 'info'): void {
  state.events = [...state.events, createEvent(text, kind)].slice(-100);
}

function playerLabel(state: ServerGameState, seat: PlayerSeat): string {
  return state.players[seat]?.name ?? `Player ${seat + 1}`;
}

function cloneState(state: ServerGameState): ServerGameState {
  return {
    ...state,
    players: [
      state.players[0] ? { ...state.players[0] } : null,
      state.players[1] ? { ...state.players[1] } : null,
    ],
    hands: [[...state.hands[0]], [...state.hands[1]]],
    deck: [...state.deck],
    decreeCard: state.decreeCard ? { ...state.decreeCard } : null,
    currentTrick: {
      lead: state.currentTrick.lead ? { ...state.currentTrick.lead, card: { ...state.currentTrick.lead.card } } : null,
      follow: state.currentTrick.follow
        ? { ...state.currentTrick.follow, card: { ...state.currentTrick.follow.card } }
        : null,
    },
    lastTrick: state.lastTrick ? { ...state.lastTrick } : null,
    tricksWon: [state.tricksWon[0], state.tricksWon[1]],
    roundTreasurePoints: [state.roundTreasurePoints[0], state.roundTreasurePoints[1]],
    scores: [state.scores[0], state.scores[1]],
    pendingAction: state.pendingAction ? { ...state.pendingAction } : null,
    roundHistory: [...state.roundHistory],
    readyForNextRound: [state.readyForNextRound[0], state.readyForNextRound[1]],
    events: [...state.events],
    chat: [...state.chat],
  };
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[], rng: () => number = Math.random): Card[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SUIT_ORDER: Record<Suit, number> = {
  bells: 0,
  keys: 1,
  moons: 2,
};

export function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => {
    const suitDiff = SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    if (suitDiff !== 0) return suitDiff;
    return a.rank - b.rank;
  });
}

export function getTrickScore(tricksWon: number): { points: number; tier: TrickTier } {
  if (tricksWon <= 3) return { points: 6, tier: 'humble' };
  if (tricksWon === 4) return { points: 1, tier: 'defeated' };
  if (tricksWon === 5) return { points: 2, tier: 'defeated' };
  if (tricksWon === 6) return { points: 3, tier: 'defeated' };
  if (tricksWon <= 9) return { points: 6, tier: 'victorious' };
  return { points: 0, tier: 'greedy' };
}

export function createInitialGameState(
  roomCode: string,
  targetScore: TargetScore = 21,
  isBotGame = false
): ServerGameState {
  return {
    roomCode,
    targetScore,
    isBotGame,
    phase: 'waiting',
    players: [null, null],
    hands: [[], []],
    deck: [],
    decreeCard: null,
    currentTrick: { lead: null, follow: null },
    lastTrick: null,
    trickNumber: 0,
    tricksWon: [0, 0],
    roundTreasurePoints: [0, 0],
    scores: [0, 0],
    roundNumber: 0,
    dealer: 1, // so first startNewRound alternates dealer to seat 0 and seat 1 leads
    leadPlayer: 0,
    activePlayer: 0,
    pendingAction: null,
    roundHistory: [],
    gameWinner: null,
    readyForNextRound: [false, false],
    events: [],
    chat: [],
  };
}

export function startNewRound(state: ServerGameState, rng: () => number = Math.random): ServerGameState {
  const next = cloneState(state);
  const deck = shuffleDeck(createDeck(), rng);

  const nextRoundNumber = next.roundNumber + 1;
  const nextDealer: PlayerSeat = nextRoundNumber === 1 ? 0 : otherSeat(next.dealer);
  const nextLead: PlayerSeat = otherSeat(nextDealer);

  next.hands = [sortHand(deck.slice(0, 13)), sortHand(deck.slice(13, 26))];
  next.decreeCard = deck[26];
  next.deck = deck.slice(27); // 6 cards face down
  next.currentTrick = { lead: null, follow: null };
  next.lastTrick = null;
  next.trickNumber = 1;
  next.tricksWon = [0, 0];
  next.roundTreasurePoints = [0, 0];
  next.roundNumber = nextRoundNumber;
  next.dealer = nextDealer;
  next.leadPlayer = nextLead;
  next.activePlayer = nextLead;
  next.pendingAction = null;
  next.phase = 'playing';
  next.readyForNextRound = [false, false];

  appendEvent(
    next,
    `Round ${nextRoundNumber} begins! Decree card is ${formatCardName(next.decreeCard)}. ${playerLabel(next, nextLead)} leads.`,
    'system'
  );

  return next;
}

export function resetForRematch(state: ServerGameState, rng: () => number = Math.random): ServerGameState {
  const next = createInitialGameState(state.roomCode, state.targetScore, state.isBotGame);
  next.players = [
    state.players[0] ? { ...state.players[0] } : null,
    state.players[1] ? { ...state.players[1] } : null,
  ];
  next.chat = [...state.chat];
  next.events = [createEvent('A new game has begun!', 'system')];
  return startNewRound(next, rng);
}

/**
 * Returns the IDs of cards in `hand` that may legally be played.
 *
 * Official rules:
 * - If leading (`leadCard === null`), any card may be played.
 * - Otherwise, must follow the printed suit of `leadCard` (even if `leadCard` is Witch 9).
 * - If void in the lead suit, any card may be played.
 * - If the lead card is Monarch (11) and the follower has cards of that suit,
 *   they must play either the 1 (Swan) of that suit or their highest-ranked card of that suit.
 */
export function getLegalCardIds(hand: Card[], leadCard: Card | null): string[] {
  if (!leadCard) {
    return hand.map((c) => c.id);
  }

  const sameSuit = hand.filter((c) => c.suit === leadCard.suit);
  if (sameSuit.length === 0) {
    return hand.map((c) => c.id);
  }

  if (leadCard.rank === 11) {
    const maxRank = Math.max(...sameSuit.map((c) => c.rank));
    return sameSuit.filter((c) => c.rank === 1 || c.rank === maxRank).map((c) => c.id);
  }

  return sameSuit.map((c) => c.id);
}

/**
 * Resolves a completed 2-card trick against the current trump suit.
 *
 * - Witch (9): if only ONE 9 is played in the trick, treat it as trump suit.
 *   If both players play a 9, neither is treated as trump.
 * - Treasure (7): winner immediately gains 1 point per 7 in the trick.
 * - Swan (1): if the LOSER played a 1, the loser leads the next trick.
 */
export function resolveTrick(
  lead: TrickCard,
  follow: TrickCard,
  trumpSuit: Suit,
  trickNumber = 1
): TrickResult {
  const leadIsNine = lead.card.rank === 9;
  const followIsNine = follow.card.rank === 9;
  const singleNine = leadIsNine !== followIsNine;

  const leadEffectiveSuit: Suit = singleNine && leadIsNine ? trumpSuit : lead.card.suit;
  const followEffectiveSuit: Suit = singleNine && followIsNine ? trumpSuit : follow.card.suit;

  let winner: PlayerSeat;
  if (followEffectiveSuit === leadEffectiveSuit) {
    winner = follow.card.rank > lead.card.rank ? follow.player : lead.player;
  } else if (followEffectiveSuit === trumpSuit) {
    winner = follow.player;
  } else {
    winner = lead.player;
  }

  const treasurePoints = (lead.card.rank === 7 ? 1 : 0) + (follow.card.rank === 7 ? 1 : 0);
  const loser = otherSeat(winner);
  const loserCard = winner === lead.player ? follow.card : lead.card;
  const swanTriggered = loserCard.rank === 1;
  const nextLeader = swanTriggered ? loser : winner;

  return {
    trickNumber,
    lead,
    follow,
    winner,
    treasurePoints,
    swanTriggered,
    witchTriggered: singleNine,
    nextLeader,
    decreeSuitAtResolution: trumpSuit,
  };
}

function completePlayStep(state: ServerGameState): void {
  if (!state.currentTrick.lead) {
    throw new Error('Cannot complete play step without a lead card.');
  }

  if (!state.currentTrick.follow) {
    state.activePlayer = otherSeat(state.currentTrick.lead.player);
    return;
  }

  if (!state.decreeCard) {
    throw new Error('Cannot resolve trick without a decree card.');
  }

  const result = resolveTrick(
    state.currentTrick.lead,
    state.currentTrick.follow,
    state.decreeCard.suit,
    state.trickNumber
  );

  state.tricksWon[result.winner] += 1;
  state.scores[result.winner] += result.treasurePoints;
  state.roundTreasurePoints[result.winner] += result.treasurePoints;
  state.lastTrick = result;
  state.pendingAction = {
    type: 'trick_pause',
    winner: result.winner,
    treasurePoints: result.treasurePoints,
    swanTriggered: result.swanTriggered,
    witchTriggered: result.witchTriggered,
    nextLeader: result.nextLeader,
  };

  const winnerName = playerLabel(state, result.winner);
  if (result.witchTriggered) {
    appendEvent(state, `Witch power! The lone 9 counts as ${SUIT_LABELS[result.decreeSuitAtResolution]} (trump).`, 'power');
  }
  appendEvent(state, `${winnerName} wins trick ${result.trickNumber}.`, 'info');
  if (result.treasurePoints > 0) {
    appendEvent(
      state,
      `${winnerName} claims +${result.treasurePoints} Treasure point${result.treasurePoints > 1 ? 's' : ''}!`,
      'score'
    );
  }
  if (result.swanTriggered) {
    appendEvent(
      state,
      `Swan power! ${playerLabel(state, result.nextLeader)} lost with a 1 and leads next.`,
      'power'
    );
  }
}

export function playCard(state: ServerGameState, player: PlayerSeat, cardId: string): ServerGameState {
  if (state.phase !== 'playing') {
    throw new Error('Cannot play a card right now.');
  }
  if (state.pendingAction !== null) {
    throw new Error('Wait for the current action to finish.');
  }
  if (state.activePlayer !== player) {
    throw new Error('It is not your turn.');
  }

  const hand = state.hands[player];
  const cardIndex = hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    throw new Error('That card is not in your hand.');
  }

  const leadCard = state.currentTrick.lead?.card ?? null;
  const legalIds = getLegalCardIds(hand, leadCard);
  if (!legalIds.includes(cardId)) {
    throw new Error(
      leadCard?.rank === 11
        ? 'Monarch requires playing the 1 (Swan) or your highest card of the led suit.'
        : `You must follow the led suit (${leadCard ? SUIT_LABELS[leadCard.suit] : ''}).`
    );
  }

  const next = cloneState(state);
  const [played] = next.hands[player].splice(cardIndex, 1);
  const isLead = next.currentTrick.lead === null;

  if (isLead) {
    next.currentTrick.lead = { player, card: played };
    appendEvent(next, `${playerLabel(next, player)} leads ${formatCardName(played)}.`, 'info');
    if (played.rank === 11) {
      appendEvent(
        next,
        `Monarch led! Opponent must play the 1 or highest ${SUIT_LABELS[played.suit]} if able.`,
        'power'
      );
    }
  } else {
    next.currentTrick.follow = { player, card: played };
    appendEvent(next, `${playerLabel(next, player)} plays ${formatCardName(played)}.`, 'info');
  }

  // Trigger immediate odd-card powers
  if (played.rank === 3) {
    if (next.hands[player].length > 0 && next.decreeCard) {
      next.pendingAction = { type: 'fox_exchange', player };
      appendEvent(next, `${playerLabel(next, player)} may swap the Decree card (Fox).`, 'power');
      return next;
    }
    // On trick 13 with empty hand, skip automatically
    appendEvent(next, `Fox played on the final trick — no cards left to exchange.`, 'info');
    completePlayStep(next);
    return next;
  }

  if (played.rank === 5) {
    if (next.deck.length > 0) {
      const drawn = next.deck.shift()!;
      next.hands[player] = sortHand([...next.hands[player], drawn]);
      next.pendingAction = { type: 'woodcutter_discard', player, drawnCardId: drawn.id };
      appendEvent(next, `${playerLabel(next, player)} draws a card (Woodcutter) and must tuck 1 card.`, 'power');
      return next;
    }
    appendEvent(next, `Woodcutter played, but the draw deck is empty.`, 'info');
    completePlayStep(next);
    return next;
  }

  completePlayStep(next);
  return next;
}

export function resolveFoxExchange(
  state: ServerGameState,
  player: PlayerSeat,
  handCardId: string | null
): ServerGameState {
  if (state.phase !== 'playing') {
    throw new Error('Cannot resolve Fox exchange outside active play.');
  }
  if (!state.pendingAction || state.pendingAction.type !== 'fox_exchange') {
    throw new Error('No Fox exchange is pending.');
  }
  if (state.pendingAction.player !== player) {
    throw new Error('Waiting for the other player to resolve Fox.');
  }

  const next = cloneState(state);

  if (handCardId !== null) {
    const idx = next.hands[player].findIndex((c) => c.id === handCardId);
    if (idx === -1) {
      throw new Error('Selected card is not in your hand.');
    }
    if (!next.decreeCard) {
      throw new Error('No Decree card to exchange.');
    }
    const previousDecree = next.decreeCard;
    const [given] = next.hands[player].splice(idx, 1);
    next.decreeCard = given;
    next.hands[player] = sortHand([...next.hands[player], previousDecree]);
    appendEvent(
      next,
      `${playerLabel(next, player)} swapped the Decree card — new Decree is ${formatCardName(given)}!`,
      'power'
    );
  } else {
    appendEvent(next, `${playerLabel(next, player)} kept the current Decree card.`, 'info');
  }

  next.pendingAction = null;
  completePlayStep(next);
  return next;
}

export function resolveWoodcutterDiscard(
  state: ServerGameState,
  player: PlayerSeat,
  handCardId: string
): ServerGameState {
  if (state.phase !== 'playing') {
    throw new Error('Cannot resolve Woodcutter outside active play.');
  }
  if (!state.pendingAction || state.pendingAction.type !== 'woodcutter_discard') {
    throw new Error('No Woodcutter discard is pending.');
  }
  if (state.pendingAction.player !== player) {
    throw new Error('Waiting for the other player to resolve Woodcutter.');
  }

  const idx = state.hands[player].findIndex((c) => c.id === handCardId);
  if (idx === -1) {
    throw new Error('Selected card is not in your hand.');
  }

  const next = cloneState(state);
  const [discarded] = next.hands[player].splice(idx, 1);
  next.deck.push(discarded);
  appendEvent(next, `${playerLabel(next, player)} tucked 1 card to the bottom of the deck.`, 'info');

  next.pendingAction = null;
  completePlayStep(next);
  return next;
}

export function advanceAfterTrickPause(state: ServerGameState): ServerGameState {
  if (state.phase !== 'playing' || !state.pendingAction || state.pendingAction.type !== 'trick_pause') {
    return state;
  }

  const next = cloneState(state);
  const { nextLeader } = state.pendingAction;
  next.currentTrick = { lead: null, follow: null };
  next.pendingAction = null;

  const totalTricks = next.tricksWon[0] + next.tricksWon[1];
  if (totalTricks >= 13) {
    const s0 = getTrickScore(next.tricksWon[0]);
    const s1 = getTrickScore(next.tricksWon[1]);

    next.scores[0] += s0.points;
    next.scores[1] += s1.points;

    const summary: RoundSummary = {
      roundNumber: next.roundNumber,
      tricksWon: [next.tricksWon[0], next.tricksWon[1]],
      trickPoints: [s0.points, s1.points],
      treasurePoints: [next.roundTreasurePoints[0], next.roundTreasurePoints[1]],
      roundTotal: [s0.points + next.roundTreasurePoints[0], s1.points + next.roundTreasurePoints[1]],
      cumulativeScores: [next.scores[0], next.scores[1]],
      tiers: [s0.tier, s1.tier],
    };
    next.roundHistory.push(summary);

    appendEvent(
      next,
      `Round ${next.roundNumber} complete! ${playerLabel(next, 0)}: +${summary.roundTotal[0]} (${summary.cumulativeScores[0]} total), ${playerLabel(next, 1)}: +${summary.roundTotal[1]} (${summary.cumulativeScores[1]} total).`,
      'score'
    );

    if (next.scores[0] >= next.targetScore || next.scores[1] >= next.targetScore) {
      if (next.scores[0] !== next.scores[1]) {
        next.gameWinner = next.scores[0] > next.scores[1] ? 0 : 1;
        next.phase = 'game_over';
        appendEvent(next, `${playerLabel(next, next.gameWinner)} wins the game!`, 'score');
      } else if (summary.roundTotal[0] !== summary.roundTotal[1]) {
        next.gameWinner = summary.roundTotal[0] > summary.roundTotal[1] ? 0 : 1;
        next.phase = 'game_over';
        appendEvent(
          next,
          `Tie at ${next.scores[0]} points! ${playerLabel(next, next.gameWinner)} wins the tie-breaker with more points this round.`,
          'score'
        );
      } else {
        // Still completely tied even after tie-breaker; play another round
        next.phase = 'round_end';
        next.readyForNextRound = [false, false];
        appendEvent(
          next,
          `Dead heat! Scores and last-round totals are tied at ${next.scores[0]}. Play another round!`,
          'system'
        );
      }
    } else {
      next.phase = 'round_end';
      next.readyForNextRound = [false, false];
    }
    return next;
  }

  next.trickNumber += 1;
  next.leadPlayer = nextLeader;
  next.activePlayer = nextLeader;
  return next;
}

/**
 * Produces a player-specific view that strictly hides opponent hand contents,
 * draw deck card identities, and any Woodcutter drawn card ID belonging to the opponent.
 */
export function sanitizeStateForPlayer(state: ServerGameState, seat: PlayerSeat): ClientGameState {
  const oppSeat = otherSeat(seat);
  const myHand = state.hands[seat].map((c) => ({ ...c }));

  let sanitizedPending: PendingAction = null;
  if (state.pendingAction) {
    if (state.pendingAction.type === 'woodcutter_discard') {
      sanitizedPending =
        state.pendingAction.player === seat
          ? { ...state.pendingAction }
          : { type: 'woodcutter_discard', player: state.pendingAction.player };
    } else {
      sanitizedPending = { ...state.pendingAction };
    }
  }

  const canAct =
    state.phase === 'playing' &&
    state.pendingAction === null &&
    state.activePlayer === seat;

  const legalCardIds = canAct
    ? getLegalCardIds(myHand, state.currentTrick.lead?.card ?? null)
    : [];

  return {
    roomCode: state.roomCode,
    targetScore: state.targetScore,
    isBotGame: state.isBotGame,
    phase: state.phase,
    mySeat: seat,
    players: [
      state.players[0] ? { ...state.players[0] } : null,
      state.players[1] ? { ...state.players[1] } : null,
    ],
    myHand,
    opponentHandCount: state.hands[oppSeat].length,
    deckCount: state.deck.length,
    decreeCard: state.decreeCard ? { ...state.decreeCard } : null,
    currentTrick: {
      lead: state.currentTrick.lead
        ? { player: state.currentTrick.lead.player, card: { ...state.currentTrick.lead.card } }
        : null,
      follow: state.currentTrick.follow
        ? { player: state.currentTrick.follow.player, card: { ...state.currentTrick.follow.card } }
        : null,
    },
    lastTrick: state.lastTrick ? { ...state.lastTrick } : null,
    trickNumber: state.trickNumber,
    tricksWon: [state.tricksWon[0], state.tricksWon[1]],
    roundTreasurePoints: [state.roundTreasurePoints[0], state.roundTreasurePoints[1]],
    scores: [state.scores[0], state.scores[1]],
    roundNumber: state.roundNumber,
    dealer: state.dealer,
    leadPlayer: state.leadPlayer,
    activePlayer: state.activePlayer,
    pendingAction: sanitizedPending,
    legalCardIds,
    roundHistory: [...state.roundHistory],
    gameWinner: state.gameWinner,
    readyForNextRound: [state.readyForNextRound[0], state.readyForNextRound[1]],
    events: [...state.events],
    chat: [...state.chat],
  };
}
