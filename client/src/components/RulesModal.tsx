import { ODD_CARD_POWERS, Rank } from '@shared/types';
import { ODD_CARD_ART } from './CardIcons';

const ODD_RANKS: Rank[] = [1, 3, 5, 7, 9, 11];

export function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="storybook-panel modal-card wide modal-flex" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">How to Play</h2>
          <p className="modal-subtitle" style={{ marginBottom: 8 }}>
            33 cards across 3 suits (<strong style={{ color: '#e98b8d' }}>Red Bells</strong>,{' '}
            <strong style={{ color: '#79cfa0' }}>Green Keys</strong>,{' '}
            <strong style={{ color: '#8ab4f8' }}>Blue Moons</strong>), ranks 1–11.
          </p>
        </div>

        <div className="modal-scroll-body">
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: 14 }}>
            <strong style={{ color: 'var(--gold-bright)' }}>Trick play:</strong> Follow the led card&apos;s printed suit if able; otherwise play any card. Highest trump wins; if no trump is played, highest card of the led suit wins.
          </div>

          <h3 className="font-display" style={{ fontSize: '1rem', color: 'var(--gold)', margin: '0 0 8px' }}>
            Odd-Card Powers
          </h3>
          <div className="rules-list">
            {ODD_RANKS.map((rank) => {
              const meta = ODD_CARD_POWERS[rank]!;
              const art = ODD_CARD_ART[rank];
              return (
                <div key={rank} className="rule-item">
                  <div className="rule-portrait-wrap">
                    {art && <img src={art} alt={meta.name} className="rule-portrait" />}
                    <span className="rule-rank-chip">{rank}</span>
                  </div>
                  <div>
                    <h4>{meta.name}</h4>
                    <p>{meta.fullAbility}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <h3 className="font-display" style={{ fontSize: '1rem', color: 'var(--gold)', margin: '14px 0 8px' }}>
            End-of-Round Trick Scoring
          </h3>
          <table className="score-table">
            <thead>
              <tr>
                <th>Tricks Won</th>
                <th>Title</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>0 – 3</td>
                <td style={{ color: '#9debc0', fontWeight: 600 }}>Humble</td>
                <td><strong>6 pts</strong></td>
              </tr>
              <tr>
                <td>4 / 5 / 6</td>
                <td style={{ color: '#f6cd81', fontWeight: 600 }}>Defeated</td>
                <td><strong>1 / 2 / 3 pts</strong></td>
              </tr>
              <tr>
                <td>7 – 9</td>
                <td style={{ color: '#b7f5d2', fontWeight: 600 }}>Victorious</td>
                <td><strong>6 pts</strong></td>
              </tr>
              <tr>
                <td>10 – 13</td>
                <td style={{ color: '#ffb5ae', fontWeight: 600 }}>Greedy</td>
                <td><strong>0 pts</strong></td>
              </tr>
            </tbody>
          </table>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 8px', textAlign: 'center' }}>
            Treasure (7) points (+1 each) are scored immediately when won. First player to the target score (default 21) wins — ties are broken by higher points earned in the final round.
          </p>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
