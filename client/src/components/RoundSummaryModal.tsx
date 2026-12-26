import { ClientGameState, PlayerSeat } from '@shared/types';
import { otherSeat } from '@shared/engine';

const TIER_LABEL = {
  humble: 'Humble',
  defeated: 'Defeated',
  victorious: 'Victorious',
  greedy: 'Greedy',
} as const;

interface RoundSummaryModalProps {
  gameState: ClientGameState;
  onReady: () => void;
}

export function RoundSummaryModal({ gameState, onReady }: RoundSummaryModalProps) {
  const summary = gameState.roundHistory[gameState.roundHistory.length - 1];
  if (!summary) return null;

  const mySeat = gameState.mySeat;
  const oppSeat = otherSeat(mySeat);
  const myReady = gameState.readyForNextRound[mySeat];
  const oppReady = gameState.readyForNextRound[oppSeat];

  const renderBox = (seat: PlayerSeat, label: string) => {
    const isRoundLeader =
      summary.roundTotal[seat] > summary.roundTotal[otherSeat(seat)];
    return (
      <div className={`summary-box ${isRoundLeader ? 'winner-box' : ''}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong className="font-display" style={{ fontSize: '1rem', color: 'var(--text-main)' }}>
            {label}
          </strong>
          <span className={`trick-meter-tier tier-${summary.tiers[seat]}`}>
            {TIER_LABEL[summary.tiers[seat]]}
          </span>
        </div>
        <div className="summary-row">
          <span>Tricks won</span>
          <span>{summary.tricksWon[seat]}</span>
        </div>
        <div className="summary-row">
          <span>Trick points</span>
          <span>+{summary.trickPoints[seat]}</span>
        </div>
        <div className="summary-row">
          <span>Treasure (7) bonus</span>
          <span>+{summary.treasurePoints[seat]}</span>
        </div>
        <div className="summary-row total">
          <span>Round total</span>
          <span>+{summary.roundTotal[seat]} pts</span>
        </div>
        <div className="summary-row" style={{ color: 'var(--gold-bright)', fontWeight: 700 }}>
          <span>Game total</span>
          <span>{summary.cumulativeScores[seat]} / {gameState.targetScore}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="modal-backdrop">
      <div className="storybook-panel modal-card">
        <h2 className="modal-title">Round {summary.roundNumber} Complete</h2>
        <p className="modal-subtitle">
          {summary.cumulativeScores[mySeat] >= gameState.targetScore &&
          summary.cumulativeScores[oppSeat] >= gameState.targetScore &&
          summary.cumulativeScores[mySeat] === summary.cumulativeScores[oppSeat]
            ? 'Dead heat! Even the tie-breaker was equal — play another round!'
            : `First to ${gameState.targetScore} points claims the forest crown.`}
        </p>

        <div className="summary-grid">
          {renderBox(mySeat, gameState.players[mySeat]?.name ?? 'You')}
          {renderBox(oppSeat, gameState.players[oppSeat]?.name ?? 'Opponent')}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={myReady}
            onClick={onReady}
          >
            {myReady
              ? gameState.isBotGame
                ? 'Starting Next Round...'
                : 'Waiting for Opponent...'
              : 'Ready for Next Round'}
          </button>
          {!gameState.isBotGame && (
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {oppReady
                ? `${gameState.players[oppSeat]?.name ?? 'Opponent'} is ready!`
                : `${gameState.players[oppSeat]?.name ?? 'Opponent'} is reviewing the round...`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
