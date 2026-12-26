import { getLegalCardIds, otherSeat, resolveTrick } from '../shared/engine';
import { Card, PlayerSeat, ServerGameState, Suit } from '../shared/types';

export type AiDecision =
  | { type: 'play_card'; cardId: string }
  | { type: 'fox_exchange'; handCardId: string | null }
  | { type: 'woodcutter_discard'; handCardId: string };

function evaluateHandStrength(hand: Card[], trumpSuit: Suit): number {
  let score = 0;
  for (const card of hand) {
    if (card.suit === trumpSuit) score += 2.2;
    if (card.rank >= 9) score += 1.8;
    else if (card.rank >= 7) score += 0.9;
    else if (card.rank === 1) score += 0.4;
    if (card.rank === 9) score += 1.0; // Witch power
  }
  return score;
}

function shouldAimToWin(state: ServerGameState, aiSeat: PlayerSeat): boolean {
  const myTricks = state.tricksWon[aiSeat];
  const oppTricks = state.tricksWon[otherSeat(aiSeat)];
  const remaining = Math.max(0, 13 - (myTricks + oppTricks));
  const trumpSuit = state.decreeCard?.suit ?? 'bells';
  const handStrength = evaluateHandStrength(state.hands[aiSeat], trumpSuit);

  // Already in Victorious range — avoid Greedy (10+ = 0 pts)!
  if (myTricks >= 9) return false;
  if (myTricks === 8 && remaining >= 2) return false;

  // Already past Humble (0-3), push toward Victorious (7-9)
  if (myTricks >= 4) return true;

  // If impossible to reach 7 tricks, definitely aim Humble (0-3)
  if (myTricks + remaining < 7) return false;

  // Early round heuristic based on hand strength
  const avgStrengthPerCard = handStrength / Math.max(1, state.hands[aiSeat].length);
  return avgStrengthPerCard >= 1.85;
}

function cardUtility(card: Card, trumpSuit: Suit, wantWin: boolean): number {
  const isTrump = card.suit === trumpSuit;
  let value = card.rank;
  if (isTrump) value += 10;
  if (card.rank === 9) value += 6; // Witch acts like trump
  if (card.rank === 11) value += 3;
  if (card.rank === 7) value += wantWin ? 2.5 : -2.5;
  if (card.rank === 3) value += 2;
  if (card.rank === 5) value += 1.5;
  return value;
}

export function chooseAiAction(state: ServerGameState, aiSeat: PlayerSeat): AiDecision | null {
  if (state.phase !== 'playing') return null;

  const trumpSuit = state.decreeCard?.suit ?? 'bells';
  const wantWin = shouldAimToWin(state, aiSeat);
  const hand = state.hands[aiSeat];

  // Handle Fox exchange
  if (state.pendingAction?.type === 'fox_exchange' && state.pendingAction.player === aiSeat) {
    if (hand.length === 0 || !state.decreeCard) {
      return { type: 'fox_exchange', handCardId: null };
    }

    const suitCounts: Record<Suit, number> = { bells: 0, keys: 0, moons: 0 };
    for (const c of hand) suitCounts[c.suit] += 1;

    const currentDecree = state.decreeCard;
    let bestCard: Card | null = null;
    let bestGain = 0;

    for (const c of hand) {
      // Score swapping c into the Decree position
      let gain = 0;
      if (wantWin) {
        // Favor making a suit trump if we have many cards of it, and grab a high Decree card
        gain += (suitCounts[c.suit] - suitCounts[currentDecree.suit]) * 2.5;
        gain += (currentDecree.rank - c.rank) * 0.9;
        if (currentDecree.rank === 7) gain += 3;
      } else {
        // Avoid having lots of trumps; dump high cards into Decree
        gain += (suitCounts[currentDecree.suit] - suitCounts[c.suit]) * 2.0;
        gain += (c.rank - currentDecree.rank) * 0.9;
      }

      if (c.rank === 11 && !wantWin) gain += 2;
      if (c.rank === 1 && !wantWin) gain -= 4;

      if (gain > bestGain + 1.5) {
        bestGain = gain;
        bestCard = c;
      }
    }

    return { type: 'fox_exchange', handCardId: bestCard ? bestCard.id : null };
  }

  // Handle Woodcutter discard
  if (state.pendingAction?.type === 'woodcutter_discard' && state.pendingAction.player === aiSeat) {
    if (hand.length === 0) return null;
    const sorted = [...hand].sort((a, b) => {
      const ua = cardUtility(a, trumpSuit, wantWin);
      const ub = cardUtility(b, trumpSuit, wantWin);
      return wantWin ? ua - ub : ub - ua;
    });
    return { type: 'woodcutter_discard', handCardId: sorted[0].id };
  }

  // Normal card play
  if (state.pendingAction !== null || state.activePlayer !== aiSeat) return null;

  const leadCard = state.currentTrick.lead?.card ?? null;
  const legalIds = getLegalCardIds(hand, leadCard);
  const legalCards = hand.filter((c) => legalIds.includes(c.id));
  if (legalCards.length === 0) return null;
  if (legalCards.length === 1) return { type: 'play_card', cardId: legalCards[0].id };

  // Following a lead
  if (leadCard && state.currentTrick.lead) {
    const scored = legalCards.map((card) => {
      const res = resolveTrick(
        state.currentTrick.lead!,
        { player: aiSeat, card },
        trumpSuit,
        state.trickNumber
      );
      const iWin = res.winner === aiSeat;
      let score = 0;

      if (wantWin) {
        score += iWin ? 20 : -10;
        if (iWin && res.treasurePoints > 0) score += res.treasurePoints * 8;
        if (!iWin && res.treasurePoints > 0) score -= res.treasurePoints * 6;
        // Preserve stronger cards when possible
        score -= cardUtility(card, trumpSuit, true) * 0.65;
        if (!iWin && card.rank === 1) score += 5; // Swan regains lead
      } else {
        score += iWin ? -20 : 12;
        if (iWin && res.treasurePoints > 0) score += res.treasurePoints * 5;
        // Dump dangerous high/trump cards safely when losing
        if (!iWin) score += cardUtility(card, trumpSuit, true) * 0.75;
        else score -= cardUtility(card, trumpSuit, true) * 0.4;
      }

      return { card, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return { type: 'play_card', cardId: scored[0].card.id };
  }

  // Leading a trick
  const leadScored = legalCards.map((card) => {
    let score = 0;
    const isTrump = card.suit === trumpSuit;

    if (wantWin) {
      score += card.rank * 0.9;
      if (isTrump) score += 2.5;
      if (card.rank === 11) score += 4; // Monarch pressures opponent
      if (card.rank === 7) score -= 2; // Don't donate Treasure easily
      if (card.rank === 3) score += 2;
      if (card.rank === 5) score += 2;
      if (card.rank === 1) score -= 3;
    } else {
      // Aim Humble: shed medium/high non-trump safely or low trump
      score += (12 - card.rank) * 0.7;
      if (card.rank === 1) score += 1.5;
      if (card.rank === 11) score -= 2;
      if (isTrump) score -= 2.5;
      if (card.rank === 7) score += 1;
      if (card.rank === 9) score -= 3;
    }

    return { card, score };
  });

  leadScored.sort((a, b) => b.score - a.score);
  return { type: 'play_card', cardId: leadScored[0].card.id };
}
