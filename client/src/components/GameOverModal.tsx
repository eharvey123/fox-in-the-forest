import { ClientGameState } from '@shared/types';
import { otherSeat } from '@shared/engine';
import { PowerIcon } from './CardIcons';

interface GameOverModalProps {
  gameState: ClientGameState;
  onRematch: () => void;
  onLeave: () => void;
}

export function GameOverModal({ gameState, onRematch, onLeave }: GameOverModalProps) {
  const mySeat = gameState.mySeat;
  const oppSeat = otherSeat(mySeat);
  const myName = gameState.players[mySeat]?.name ?? 'You';
  const oppName = gameState.players[oppSeat]?.name ?? 'Opponent';
  const iWon = gameState.gameWinner === mySeat;
  const winnerName =
    gameState.gameWinner !== null ? (gameState.players[gameState.gameWinner]?.name ?? 'Winner') : 'Draw';

  const tieBroken = gameState.scores[0] === gameState.scores[1];

  return (
    <div className="modal-backdrop">
      <div className="storybook-panel modal-card">
        <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--gold-bright)', marginBottom: 8 }}>
          <PowerIcon rank={11} size={42} />
        </div>
        <h2 className="modal-title">{iWon ? 'Victory!' : `${winnerName} Wins!`}</h2>
        <p className="modal-subtitle">
          {tieBroken
            ? `Tied at ${gameState.scores[mySeat]} points — ${winnerName} won the tie-breaker with more points in the final round!`
            : `Final score: ${myName} ${gameState.scores[mySeat]} – ${gameState.scores[oppSeat]} ${oppName}`}
        </p>

        <table className="score-table">
          <thead>
            <tr>
              <th>Round</th>
              <th>{myName}</th>
              <th>{oppName}</th>
            </tr>
          </thead>
          <tbody>
            {gameState.roundHistory.map((r) => (
              <tr key={r.roundNumber}>
                <td>Round {r.roundNumber}</td>
                <td>
                  <strong>+{r.roundTotal[mySeat]}</strong>{' '}
                  <span style={{ color: 'var(--text-dim)', fontSize: '0.78rem' }}>
                    ({r.tricksWon[mySeat]}t, {r.treasurePoints[mySeat]}★)
                  </span>
                </td>
                <td>
                  <strong>+{r.roundTotal[oppSeat]}</strong>{' '}
                  <span style={{ color: 'var(--text-dim)', fontSize: '0.78rem' }}>
                    ({r.tricksWon[oppSeat]}t, {r.treasurePoints[oppSeat]}★)
                  </span>
                </td>
              </tr>
            ))}
            <tr style={{ color: 'var(--gold-bright)', fontWeight: 700 }}>
              <td>Total</td>
              <td>{gameState.scores[mySeat]} pts</td>
              <td>{gameState.scores[oppSeat]} pts</td>
            </tr>
          </tbody>
        </table>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={onRematch}>
            Play Again
          </button>
          <button type="button" className="btn btn-secondary" onClick={onLeave}>
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
