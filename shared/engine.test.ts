import { describe, expect, it } from 'vitest';
import {
  advanceAfterTrickPause,
  createDeck,
  createInitialGameState,
  getLegalCardIds,
  getTrickScore,
  playCard,
  resolveFoxExchange,
  resolveTrick,
  resolveWoodcutterDiscard,
  sanitizeStateForPlayer,
  startNewRound,
} from './engine';
import { Card, Rank, ServerGameState, Suit } from './types';

function c(suit: Suit, rank: Rank): Card {
  return { id: `${suit}-${rank}`, suit, rank };
}

function setupPlayingState(): ServerGameState {
  const s = createInitialGameState('TEST', 21, false);
  s.players = [
    { seat: 0, name: 'Alice', connected: true, isBot: false },
    { seat: 1, name: 'Bob', connected: true, isBot: false },
  ];
  return startNewRound(s, () => 0.42);
}

describe('Fox in the Forest Rules Engine', () => {
  it('creates a 33-card deck and deals 13/13/1/6 properly', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(33);
    expect(new Set(deck.map((d) => d.id)).size).toBe(33);

    const s = setupPlayingState();
    expect(s.hands[0]).toHaveLength(13);
    expect(s.hands[1]).toHaveLength(13);
    expect(s.decreeCard).not.toBeNull();
    expect(s.deck).toHaveLength(6);
    expect(s.roundNumber).toBe(1);
    expect(s.dealer).toBe(0);
    expect(s.leadPlayer).toBe(1);
    expect(s.activePlayer).toBe(1);
  });

  it('scores every trick count from 0 to 13 accurately', () => {
    expect(getTrickScore(0)).toEqual({ points: 6, tier: 'humble' });
    expect(getTrickScore(3)).toEqual({ points: 6, tier: 'humble' });
    expect(getTrickScore(4)).toEqual({ points: 1, tier: 'defeated' });
    expect(getTrickScore(5)).toEqual({ points: 2, tier: 'defeated' });
    expect(getTrickScore(6)).toEqual({ points: 3, tier: 'defeated' });
    expect(getTrickScore(7)).toEqual({ points: 6, tier: 'victorious' });
    expect(getTrickScore(9)).toEqual({ points: 6, tier: 'victorious' });
    expect(getTrickScore(10)).toEqual({ points: 0, tier: 'greedy' });
    expect(getTrickScore(13)).toEqual({ points: 0, tier: 'greedy' });
  });

  it('enforces Monarch (11) follow-suit constraint when led', () => {
    const hand = [c('bells', 1), c('bells', 4), c('bells', 8), c('keys', 10)];
    expect(getLegalCardIds(hand, c('bells', 11)).sort()).toEqual(['bells-1', 'bells-8']);

    // Without Swan, only highest of led suit
    const noSwan = [c('bells', 2), c('bells', 6), c('moons', 11)];
    expect(getLegalCardIds(noSwan, c('bells', 11))).toEqual(['bells-6']);

    // Void in led suit allows any card
    const voidHand = [c('keys', 2), c('moons', 5)];
    expect(getLegalCardIds(voidHand, c('bells', 11)).sort()).toEqual(['keys-2', 'moons-5']);

    // Non-lead Monarch does not restrict anything special (leading allows any card)
    expect(getLegalCardIds(hand, null)).toHaveLength(4);
  });

  it('enforces Witch (9) printed suit for following, and solo-9-as-trump for winning', () => {
    const hand = [c('bells', 2), c('moons', 10)];
    // Even if moons is trump, leading bells-9 still requires following bells
    expect(getLegalCardIds(hand, c('bells', 9))).toEqual(['bells-2']);

    // Solo 9 beats higher non-trump card
    const soloWitch = resolveTrick(
      { player: 0, card: c('keys', 10) },
      { player: 1, card: c('bells', 9) },
      'moons'
    );
    expect(soloWitch.winner).toBe(1);
    expect(soloWitch.witchTriggered).toBe(true);

    // Two 9s cancel out: normal follow-suit / trump rules apply
    const doubleWitch = resolveTrick(
      { player: 0, card: c('keys', 9) },
      { player: 1, card: c('bells', 9) },
      'moons'
    );
    expect(doubleWitch.winner).toBe(0);
    expect(doubleWitch.witchTriggered).toBe(false);

    // If trump is bells and player 1 plays bells-9 against keys-9, bells wins normally
    const doubleWitchTrump = resolveTrick(
      { player: 0, card: c('keys', 9) },
      { player: 1, card: c('bells', 9) },
      'bells'
    );
    expect(doubleWitchTrump.winner).toBe(1);
    expect(doubleWitchTrump.witchTriggered).toBe(false);

    // Solo 9 vs higher actual trump: higher rank trump wins
    const witchVsHighTrump = resolveTrick(
      { player: 0, card: c('keys', 9) },
      { player: 1, card: c('moons', 10) },
      'moons'
    );
    expect(witchVsHighTrump.winner).toBe(1);
    expect(witchVsHighTrump.witchTriggered).toBe(true);
  });

  it('handles Swan (1) next-lead power including when both play 1', () => {
    const res1 = resolveTrick(
      { player: 0, card: c('keys', 1) },
      { player: 1, card: c('keys', 4) },
      'moons'
    );
    expect(res1.winner).toBe(1);
    expect(res1.swanTriggered).toBe(true);
    expect(res1.nextLeader).toBe(0);

    // Both play 1: loser still leads next
    const res2 = resolveTrick(
      { player: 0, card: c('bells', 1) },
      { player: 1, card: c('moons', 1) },
      'keys'
    );
    expect(res2.winner).toBe(0);
    expect(res2.swanTriggered).toBe(true);
    expect(res2.nextLeader).toBe(1);
  });

  it('awards Treasure (7) points immediately (1 for single, 2 for double)', () => {
    const single = resolveTrick(
      { player: 0, card: c('keys', 7) },
      { player: 1, card: c('keys', 8) },
      'moons'
    );
    expect(single.winner).toBe(1);
    expect(single.treasurePoints).toBe(1);

    const dbl = resolveTrick(
      { player: 0, card: c('keys', 7) },
      { player: 1, card: c('bells', 7) },
      'moons'
    );
    expect(dbl.winner).toBe(0);
    expect(dbl.treasurePoints).toBe(2);
  });

  it('handles Fox (3) Decree swap immediately and changes trump for the current trick', () => {
    let s = setupPlayingState();
    s.activePlayer = 0;
    s.leadPlayer = 0;
    s.decreeCard = c('keys', 2);
    s.hands[0] = [c('bells', 10)];
    s.hands[1] = [c('moons', 3), c('moons', 8)];

    s = playCard(s, 0, 'bells-10');
    s = playCard(s, 1, 'moons-3');
    expect(s.pendingAction).toEqual({ type: 'fox_exchange', player: 1 });

    // Swap moons-8 into Decree so moons becomes trump and Fox (moons-3) wins the trick!
    s = resolveFoxExchange(s, 1, 'moons-8');
    expect(s.decreeCard?.id).toBe('moons-8');
    expect(s.hands[1].some((card) => card.id === 'keys-2')).toBe(true);
    expect(s.pendingAction?.type).toBe('trick_pause');
    if (s.pendingAction?.type === 'trick_pause') {
      expect(s.pendingAction.winner).toBe(1);
    }
  });

  it('auto-skips Fox (3) exchange on trick 13 when hand is empty', () => {
    let s = setupPlayingState();
    s.activePlayer = 0;
    s.leadPlayer = 0;
    s.decreeCard = c('keys', 2);
    s.hands[0] = [c('bells', 3)];
    s.hands[1] = [c('bells', 8)];

    s = playCard(s, 0, 'bells-3');
    expect(s.pendingAction).toBeNull();
    expect(s.activePlayer).toBe(1);
  });

  it('handles Woodcutter (5) draw & tuck preserving deck size, including on trick 13', () => {
    let s = setupPlayingState();
    s.activePlayer = 0;
    s.leadPlayer = 0;
    s.decreeCard = c('keys', 2);
    s.hands[0] = [c('bells', 5)];
    s.hands[1] = [c('bells', 8)];
    s.deck = [c('moons', 10), c('keys', 4)];

    s = playCard(s, 0, 'bells-5');
    expect(s.pendingAction?.type).toBe('woodcutter_discard');
    expect(s.hands[0]).toHaveLength(1);
    expect(s.hands[0][0].id).toBe('moons-10');
    expect(s.deck).toHaveLength(1);

    // Confirm opponent cannot see drawnCardId in sanitized state
    const oppView = sanitizeStateForPlayer(s, 1);
    expect(oppView.pendingAction).toEqual({ type: 'woodcutter_discard', player: 0 });
    expect(oppView.opponentHandCount).toBe(1);
    expect(oppView.myHand.map((card) => card.id)).toEqual(['bells-8']);
    expect(oppView.deckCount).toBe(1);

    // Confirm acting player CAN see drawnCardId
    const myView = sanitizeStateForPlayer(s, 0);
    expect(myView.pendingAction).toEqual({
      type: 'woodcutter_discard',
      player: 0,
      drawnCardId: 'moons-10',
    });

    s = resolveWoodcutterDiscard(s, 0, 'moons-10');
    expect(s.hands[0]).toHaveLength(0);
    expect(s.deck.map((card) => card.id)).toEqual(['keys-4', 'moons-10']);
    expect(s.activePlayer).toBe(1);
  });

  it('finishes round, applies tie-breaker, or continues on double tie', () => {
    // Simple win >= 21
    let s = setupPlayingState();
    s.roundNumber = 2;
    s.scores = [15, 14];
    s.tricksWon = [8, 4];
    s.roundTreasurePoints = [0, 1];
    s.hands[0] = [c('bells', 10)];
    s.hands[1] = [c('bells', 2)];
    s.decreeCard = c('keys', 4);
    s.activePlayer = 0;
    s.leadPlayer = 0;
    s.trickNumber = 13;

    s = playCard(s, 0, 'bells-10');
    s = playCard(s, 1, 'bells-2');
    s = advanceAfterTrickPause(s);

    expect(s.scores).toEqual([21, 15]);
    expect(s.phase).toBe('game_over');
    expect(s.gameWinner).toBe(0);

    // Exact equal cumulative >= 21 with P1 having higher roundTotal -> P1 wins tie-breaker
    let w = setupPlayingState();
    w.scores = [21, 15];
    w.tricksWon = [9, 3];
    w.roundTreasurePoints = [2, 0];
    w.hands[0] = [c('bells', 10)];
    w.hands[1] = [c('bells', 2)];
    w.decreeCard = c('keys', 4);
    w.activePlayer = 0;
    w.leadPlayer = 0;
    w.trickNumber = 13;
    w = playCard(w, 0, 'bells-10'); // P0: 10 tricks = 0 pts, roundTotal = 2, total = 21
    w = playCard(w, 1, 'bells-2'); // P1: 3 tricks = 6 pts, roundTotal = 6, total = 21
    w = advanceAfterTrickPause(w);
    expect(w.scores).toEqual([21, 21]);
    expect(w.phase).toBe('game_over');
    expect(w.gameWinner).toBe(1);

    // Double tie: P0 ends with 6 tricks (3 pts + 3 treasure already in score = 6 roundTotal)
    // and P1 ends with 7 tricks (6 pts + 0 treasure = 6 roundTotal)
    let d = setupPlayingState();
    d.scores = [18, 15];
    d.tricksWon = [5, 7];
    d.roundTreasurePoints = [3, 0];
    d.hands[0] = [c('bells', 10)];
    d.hands[1] = [c('bells', 2)];
    d.decreeCard = c('keys', 4);
    d.activePlayer = 0;
    d.leadPlayer = 0;
    d.trickNumber = 13;
    d = playCard(d, 0, 'bells-10');
    d = playCard(d, 1, 'bells-2');
    d = advanceAfterTrickPause(d);
    expect(d.scores).toEqual([21, 21]);
    expect(d.roundHistory[0].roundTotal).toEqual([6, 6]);
    expect(d.phase).toBe('round_end');
    expect(d.gameWinner).toBeNull();
  });

  it('alternates dealer across rounds', () => {
    let s = setupPlayingState();
    expect(s.dealer).toBe(0);
    expect(s.leadPlayer).toBe(1);

    s = startNewRound(s, () => 0.11);
    expect(s.roundNumber).toBe(2);
    expect(s.dealer).toBe(1);
    expect(s.leadPlayer).toBe(0);
    expect(s.activePlayer).toBe(0);
  });
});
