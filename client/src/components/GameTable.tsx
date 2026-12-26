import { useEffect, useRef, useState } from 'react';
import { formatCardName, otherSeat } from '@shared/engine';
import { ClientGameState, ODD_CARD_POWERS, SUIT_LABELS } from '@shared/types';
import { Card, CardBack } from './Card';
import { SuitIcon } from './CardIcons';
import { ChatDrawer } from './ChatDrawer';
import { GameOverModal } from './GameOverModal';
import { RoundSummaryModal } from './RoundSummaryModal';
import { TrickMeter } from './TrickMeter';
import { useIsMobile } from '../hooks/useIsMobile';
import { sound } from '../utils/sound';

interface GameTableProps {
  gameState: ClientGameState;
  onPlayCard: (cardId: string) => void;
  onFoxExchange: (handCardId: string | null) => void;
  onWoodcutterDiscard: (handCardId: string) => void;
  onReadyNextRound: () => void;
  onRematch: () => void;
  onSendChat: (text: string) => void;
  onOpenRules: () => void;
  onLeave: () => void;
  onToast: (message: string, kind?: 'info' | 'warning' | 'error') => void;
}

export function GameTable({
  gameState,
  onPlayCard,
  onFoxExchange,
  onWoodcutterDiscard,
  onReadyNextRound,
  onRematch,
  onSendChat,
  onOpenRules,
  onLeave,
  onToast,
}: GameTableProps) {
  const isMobile = useIsMobile();
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const seenChatRef = useRef(gameState.chat.length);

  useEffect(() => {
    if (drawerOpen) {
      setUnreadChat(0);
      seenChatRef.current = gameState.chat.length;
    } else if (gameState.chat.length > seenChatRef.current) {
      setUnreadChat((prev) => prev + (gameState.chat.length - seenChatRef.current));
      seenChatRef.current = gameState.chat.length;
    }
  }, [drawerOpen, gameState.chat.length]);

  useEffect(() => {
    setSelectedCardId(null);
  }, [
    gameState.trickNumber,
    gameState.roundNumber,
    gameState.phase,
    gameState.activePlayer,
    gameState.pendingAction?.type,
    gameState.myHand.length,
  ]);

  const mySeat = gameState.mySeat;
  const oppSeat = otherSeat(mySeat);
  const me = gameState.players[mySeat];
  const opp = gameState.players[oppSeat];
  const pending = gameState.pendingAction;

  const isMyFox = pending?.type === 'fox_exchange' && pending.player === mySeat;
  const isMyWoodcutter = pending?.type === 'woodcutter_discard' && pending.player === mySeat;
  const isTrickPause = pending?.type === 'trick_pause';
  const isMyPlayTurn = gameState.phase === 'playing' && pending === null && gameState.activePlayer === mySeat;
  const isOppTurn =
    gameState.phase === 'playing' &&
    ((pending === null && gameState.activePlayer === oppSeat) ||
      (pending !== null && pending.type !== 'trick_pause' && pending.player === oppSeat));

  const legalSet = new Set(gameState.legalCardIds);
  const leadCard = gameState.currentTrick.lead?.card ?? null;
  const monarchActive = isMyPlayTurn && leadCard?.rank === 11;
  const decreeSuit = gameState.decreeCard?.suit ?? null;

  const copyInvite = async () => {
    const url = `${window.location.origin}/?room=${gameState.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      onToast(`Invite link copied for room ${gameState.roomCode}!`, 'info');
    } catch {
      onToast(`Room code: ${gameState.roomCode}`, 'info');
    }
  };

  let promptText = '';
  let promptClass = 'prompt-banner';
  if (isTrickPause && pending) {
    const won = pending.winner === mySeat;
    promptText = won
      ? 'You win this trick!'
      : `${opp?.name ?? 'Opponent'} wins this trick.`;
    promptClass += won ? ' win-banner' : ' lose-banner';
  } else if (isMyFox) {
    promptText = isMobile
      ? 'Fox Power: Tap a card to swap Decree, or skip.'
      : 'Fox Power: Choose a card from your hand to swap with the Decree, or skip.';
    promptClass += ' power-prompt';
  } else if (isMyWoodcutter) {
    promptText = isMobile
      ? 'Woodcutter: Tap 1 card to tuck under deck.'
      : 'Woodcutter Power: Choose 1 card from your hand to tuck under the deck.';
    promptClass += ' power-prompt';
  } else if (pending?.type === 'fox_exchange') {
    promptText = `${opp?.name ?? 'Opponent'} is deciding whether to swap the Decree card...`;
  } else if (pending?.type === 'woodcutter_discard') {
    promptText = `${opp?.name ?? 'Opponent'} is tucking a card under the deck...`;
  } else if (isMyPlayTurn) {
    promptText = leadCard ? 'Your turn — follow suit if able.' : 'Your turn — lead any card.';
    promptClass += ' your-turn';
  } else {
    promptText = `Waiting for ${opp?.name ?? 'opponent'} to play...`;
  }

  const executeCardAction = (cardId: string) => {
    setSelectedCardId(null);
    if (isMyFox) {
      onFoxExchange(cardId);
      return;
    }
    if (isMyWoodcutter) {
      onWoodcutterDiscard(cardId);
      return;
    }
    if (isMyPlayTurn && legalSet.has(cardId)) {
      onPlayCard(cardId);
    }
  };

  const canActOnCard = (cardId: string): boolean =>
    isMyFox || isMyWoodcutter || (isMyPlayTurn && legalSet.has(cardId));

  const handleCardClick = (cardId: string) => {
    if (!isMobile) {
      if (canActOnCard(cardId)) {
        executeCardAction(cardId);
      }
      return;
    }

    // On mobile/touch: tap once to inspect, tap again (or tap button) to play
    if (selectedCardId === cardId && canActOnCard(cardId)) {
      executeCardAction(cardId);
      return;
    }
    setSelectedCardId(cardId);
  };

  const getDisabledReason = (cardId: string): string | undefined => {
    if (!isMyPlayTurn) return isOppTurn ? 'Waiting for opponent' : undefined;
    if (legalSet.has(cardId)) return undefined;
    if (leadCard?.rank === 11) {
      return `Monarch led: must play the 1 (Swan) or your highest ${SUIT_LABELS[leadCard.suit]}.`;
    }
    if (leadCard) {
      return `Must follow led suit (${SUIT_LABELS[leadCard.suit]}).`;
    }
    return undefined;
  };

  const leadTrick = gameState.currentTrick.lead;
  const followTrick = gameState.currentTrick.follow;
  const woodcutterDrawnId =
    pending?.type === 'woodcutter_discard' && pending.player === mySeat ? pending.drawnCardId : undefined;

  const selectedCard = selectedCardId
    ? gameState.myHand.find((c) => c.id === selectedCardId) ?? null
    : null;
  const selectedPower = selectedCard ? ODD_CARD_POWERS[selectedCard.rank] : undefined;
  const selectedActionable = selectedCard ? canActOnCard(selectedCard.id) : false;
  const selectedDisabledReason = selectedCard ? getDisabledReason(selectedCard.id) : undefined;

  const showDecreeInfo = () => {
    if (!gameState.decreeCard) return;
    const power = ODD_CARD_POWERS[gameState.decreeCard.rank];
    const msg = power
      ? `Decree (Trump): ${formatCardName(gameState.decreeCard)} — ${power.shortAbility}`
      : `Decree (Trump): ${formatCardName(gameState.decreeCard)}`;
    onToast(msg, 'info');
  };

  const actionButtonLabel = selectedCard
    ? isMyFox
      ? 'Swap Decree'
      : isMyWoodcutter
        ? 'Tuck Card'
        : `Play ${selectedCard.rank} ${SUIT_LABELS[selectedCard.suit]}`
    : '';

  return (
    <div className="game-shell">
      {/* Top Bar */}
      <header className="game-topbar">
        <div className="topbar-group">
          <button
            type="button"
            className="meta-pill room-btn"
            onClick={copyInvite}
            title="Click to copy invite link"
          >
            <span className="hide-mobile">Room </span>
            {gameState.roomCode}
          </button>
          <span className="meta-pill hide-mobile">Round {gameState.roundNumber}</span>
          <span className="meta-pill hide-mobile">Trick {gameState.trickNumber} / 13</span>
          <span className="meta-pill hide-mobile">Goal: {gameState.targetScore} pts</span>
          <span className="meta-pill show-mobile">
            R{gameState.roundNumber} · {gameState.trickNumber}/13
          </span>
        </div>

        <div className="topbar-group topbar-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setMuted(sound.toggleMute())}
            title={muted ? 'Unmute sounds' : 'Mute sounds'}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            <span className="hide-mobile">{muted ? 'Sound Off' : 'Sound On'}</span>
            <span className="show-mobile">{muted ? '🔇' : '🔊'}</span>
          </button>
          <button type="button" className="btn btn-ghost" onClick={onOpenRules}>
            Rules
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setDrawerOpen(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <span className="hide-mobile">Log / Chat</span>
            <span className="show-mobile">Log</span>
            {unreadChat > 0 && <span className="unread-dot">{unreadChat}</span>}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onLeave}>
            Leave
          </button>
        </div>
      </header>

      <main className="table-layout">
        {/* Opponent Zone */}
        <section className="player-zone" aria-label="Opponent area">
          <div className={`player-hud ${isOppTurn ? 'active-turn' : ''}`}>
            <div className="player-identity">
              <span className={`status-dot ${opp?.connected ? '' : 'offline'}`} />
              <span className="player-name">{opp?.name ?? 'Opponent'}</span>
              {gameState.dealer === oppSeat && <span className="dealer-tag">Dealer</span>}
              {isOppTurn && <span className="turn-tag">Thinking</span>}
            </div>
            <div className="hud-right-group">
              <span className="mobile-opp-cards" title="Cards in opponent hand">
                🂠 {gameState.opponentHandCount}
              </span>
              <div className="score-pill">
                <span className="score-value">{gameState.scores[oppSeat]}</span>
                <span className="score-label">pts</span>
              </div>
            </div>
            <TrickMeter tricksWon={gameState.tricksWon[oppSeat]} />
          </div>

          <div className="opponent-hand-fan">
            {Array.from({ length: gameState.opponentHandCount }, (_, i) => (
              <CardBack key={i} mini />
            ))}
          </div>
        </section>

        {/* Center Arena */}
        <section className="center-arena" aria-label="Trick arena">
          {/* Deck & Decree */}
          <div className="deck-decree-area">
            <div className="stack-slot deck-slot">
              <span className="slot-caption">Deck</span>
              {gameState.deckCount > 0 ? (
                <div className="deck-stack">
                  {gameState.deckCount > 2 && (
                    <div className="deck-layer" style={{ transform: 'translate(3px, 3px)' }}>
                      <CardBack />
                    </div>
                  )}
                  <div className="deck-layer">
                    <CardBack />
                  </div>
                  <span className="deck-count-badge">{gameState.deckCount}</span>
                </div>
              ) : (
                <div className="empty-slot-outline">Empty</div>
              )}
            </div>

            <div className="stack-slot decree-slot">
              <span className="slot-caption trump-label">
                {decreeSuit && <SuitIcon suit={decreeSuit} size={13} />}
                <span className="hide-mobile">Decree · Trump</span>
                <span className="show-mobile">Trump</span>
              </span>
              {gameState.decreeCard ? (
                <div
                  className="decree-card-wrap"
                  style={isMyFox ? { borderRadius: 14, boxShadow: '0 0 24px rgba(126, 227, 177, 0.7)' } : undefined}
                >
                  <Card
                    card={gameState.decreeCard}
                    compact
                    isTrump
                    onClick={isMobile ? showDecreeInfo : undefined}
                  />
                </div>
              ) : (
                <div className="empty-slot-outline">None</div>
              )}
            </div>
          </div>

          {/* Active Trick */}
          <div className="trick-zone">
            <div className={promptClass}>{promptText}</div>

            {(monarchActive || (isTrickPause && pending && (pending.treasurePoints > 0 || pending.swanTriggered || pending.witchTriggered))) && (
              <div className="callout-row">
                {monarchActive && (
                  <span className="callout-chip">
                    Monarch: Play 1 (Swan) or highest {leadCard ? SUIT_LABELS[leadCard.suit] : ''}
                  </span>
                )}
                {isTrickPause && pending?.witchTriggered && (
                  <span className="callout-chip">Witch! Solo 9 counted as trump</span>
                )}
                {isTrickPause && pending && pending.treasurePoints > 0 && (
                  <span className="callout-chip">
                    Treasure +{pending.treasurePoints} pt{pending.treasurePoints > 1 ? 's' : ''}
                  </span>
                )}
                {isTrickPause && pending?.swanTriggered && (
                  <span className="callout-chip">
                    Swan! {pending.nextLeader === mySeat ? 'You lead' : `${opp?.name ?? 'Opponent'} leads`} next
                  </span>
                )}
              </div>
            )}

            <div className="trick-cards-row">
              <div className="trick-card-slot">
                <span className="slot-caption">
                  {leadTrick
                    ? leadTrick.player === mySeat
                      ? 'Your Lead'
                      : `${isMobile ? 'Opp' : opp?.name ?? 'Opponent'} Lead`
                    : 'Lead'}
                </span>
                {leadTrick ? (
                  <div
                    className={`trick-card-played ${
                      isTrickPause && pending?.winner === leadTrick.player ? 'trick-card-winner' : ''
                    }`}
                  >
                    <Card
                      card={leadTrick.card}
                      isTrump={leadTrick.card.suit === decreeSuit}
                    />
                  </div>
                ) : (
                  <div className="trick-slot-empty">Lead</div>
                )}
              </div>

              <div className="trick-card-slot">
                <span className="slot-caption">
                  {followTrick
                    ? followTrick.player === mySeat
                      ? 'Your Play'
                      : `${isMobile ? 'Opp' : opp?.name ?? 'Opponent'} Play`
                    : 'Follow'}
                </span>
                {followTrick ? (
                  <div
                    className={`trick-card-played ${
                      isTrickPause && pending?.winner === followTrick.player ? 'trick-card-winner' : ''
                    }`}
                  >
                    <Card
                      card={followTrick.card}
                      isTrump={followTrick.card.suit === decreeSuit}
                    />
                  </div>
                ) : (
                  <div className="trick-slot-empty">Follow</div>
                )}
              </div>
            </div>

            {isMyFox && (
              <div className="ability-bar">
                <span className="hide-mobile">Click any card in your hand to swap with the Decree, or:</span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                  onClick={() => onFoxExchange(null)}
                >
                  Keep Current Decree (Skip)
                </button>
              </div>
            )}

            {isMyWoodcutter && (
              <div className="ability-bar">
                <span>
                  You drew a card (marked <strong>NEW</strong>). {isMobile ? 'Tap a card to tuck.' : 'Click any card in your hand to place it on the bottom of the deck.'}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Player Zone */}
        <section className="player-zone" aria-label="Your hand and score">
          <div className={`player-hud ${isMyPlayTurn || isMyFox || isMyWoodcutter ? 'active-turn' : ''}`}>
            <div className="player-identity">
              <span className={`status-dot ${me?.connected ? '' : 'offline'}`} />
              <span className="player-name">{me?.name ?? 'You'}</span>
              {gameState.dealer === mySeat && <span className="dealer-tag">Dealer</span>}
              {(isMyPlayTurn || isMyFox || isMyWoodcutter) && (
                <span className="turn-tag">Your Turn</span>
              )}
            </div>
            <div className="hud-right-group">
              <div className="score-pill">
                <span className="score-value">{gameState.scores[mySeat]}</span>
                <span className="score-label">pts</span>
              </div>
            </div>
            <TrickMeter tricksWon={gameState.tricksWon[mySeat]} />
          </div>

          {/* Mobile Tap-to-Inspect & Confirm Action Bar */}
          {isMobile && selectedCard && (
            <div className="mobile-action-bar" role="region" aria-label="Selected card action">
              <div className="mobile-action-info">
                <div className="mobile-action-title">
                  <span className={`mobile-suit-dot suit-${selectedCard.suit}`}>
                    <SuitIcon suit={selectedCard.suit} size={13} />
                  </span>
                  <strong>
                    {selectedCard.rank} of {SUIT_LABELS[selectedCard.suit]}
                    {selectedPower ? ` · ${selectedPower.name}` : ''}
                  </strong>
                </div>
                <div className="mobile-action-desc">
                  {selectedActionable
                    ? selectedPower
                      ? selectedPower.fullAbility
                      : isMyFox
                        ? 'Swap this card with the current Decree (trump).'
                        : isMyWoodcutter
                          ? 'Place this card face down on the bottom of the deck.'
                          : 'Tap Play or tap the card again.'
                    : selectedDisabledReason ?? (selectedPower ? selectedPower.fullAbility : 'Wait for your turn to play.')}
                </div>
              </div>
              <div className="mobile-action-buttons">
                {selectedActionable && (
                  <button
                    type="button"
                    className="btn btn-primary mobile-confirm-btn"
                    onClick={() => executeCardAction(selectedCard.id)}
                  >
                    {actionButtonLabel}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost mobile-dismiss-btn"
                  aria-label="Cancel selection"
                  onClick={() => setSelectedCardId(null)}
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          <div className="player-hand-area">
            {gameState.myHand.map((card) => {
              const selectableForPower = isMyFox || isMyWoodcutter;
              const isPlayable = isMyPlayTurn && legalSet.has(card.id);
              const isDisabled = isMyPlayTurn && !legalSet.has(card.id);
              const isSelected = isMobile && selectedCardId === card.id;
              const allowClick = isMobile || isPlayable || selectableForPower;

              return (
                <div
                  key={card.id}
                  className={`hand-card-wrap ${isSelected ? 'has-selected' : ''}`}
                >
                  <Card
                    card={card}
                    playable={isPlayable}
                    selectedTarget={selectableForPower}
                    selected={isSelected}
                    disabled={isDisabled}
                    isTrump={card.suit === decreeSuit}
                    isNew={card.id === woodcutterDrawnId}
                    disabledReason={getDisabledReason(card.id)}
                    onClick={allowClick ? () => handleCardClick(card.id) : undefined}
                  />
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <ChatDrawer
        open={drawerOpen}
        gameState={gameState}
        onClose={() => setDrawerOpen(false)}
        onSendChat={onSendChat}
      />

      {gameState.phase === 'round_end' && (
        <RoundSummaryModal gameState={gameState} onReady={onReadyNextRound} />
      )}

      {gameState.phase === 'game_over' && (
        <GameOverModal gameState={gameState} onRematch={onRematch} onLeave={onLeave} />
      )}
    </div>
  );
}
