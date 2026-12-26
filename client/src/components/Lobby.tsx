import { useEffect, useState } from 'react';
import { TargetScore } from '@shared/types';
import { loadSavedName } from '../hooks/useGameSocket';
import { PowerIcon, SuitIcon } from './CardIcons';

interface LobbyProps {
  connected: boolean;
  busy: boolean;
  error: string | null;
  onCreateRoom: (playerName: string, targetScore: TargetScore, vsBot: boolean) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onOpenRules: () => void;
}

const TARGET_OPTIONS: { value: TargetScore; label: string }[] = [
  { value: 16, label: '16 pts · Quick' },
  { value: 21, label: '21 pts · Classic' },
  { value: 35, label: '35 pts · Long' },
];

export function Lobby({
  connected,
  busy,
  error,
  onCreateRoom,
  onJoinRoom,
  onOpenRules,
}: LobbyProps) {
  const [name, setName] = useState(() => loadSavedName());
  const [targetScore, setTargetScore] = useState<TargetScore>(21);
  const [joinCode, setJoinCode] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setJoinCode(roomParam.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4));
    }
  }, []);

  const effectiveName = name.trim() || 'Traveler';

  return (
    <main className="lobby-page">
      <header className="lobby-header">
        <div className="lobby-crest">
          <SuitIcon suit="bells" size={14} />
          <span>2-Player Trick-Taking</span>
          <SuitIcon suit="moons" size={14} />
        </div>
        <h1 className="lobby-title">The Fox in the Forest</h1>
        <p className="lobby-subtitle">
          A fairy-tale duel of Bells, Keys, and Moons. Play with a friend online using a 4-letter room code, or challenge the Forest Fox AI.
        </p>
      </header>

      <section className="storybook-panel lobby-shell">
        <div className="lobby-name-row">
          <label className="lobby-label" htmlFor="player-name-input">
            Your Name
          </label>
          <input
            id="player-name-input"
            className="field-input"
            type="text"
            maxLength={20}
            enterKeyHint="done"
            placeholder="Enter your name (e.g. Briar, Rowan...)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="lobby-grid">
          <div className="lobby-card">
            <h2>Create Private Room</h2>
            <p>Start a multiplayer table and share the invite link with a friend.</p>
            <div>
              <span className="lobby-label">Target Score</span>
              <div className="target-pills">
                {TARGET_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`target-pill ${targetScore === opt.value ? 'active' : ''}`}
                    onClick={() => setTargetScore(opt.value)}
                  >
                    {opt.value} pts
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!connected || busy}
              onClick={() => onCreateRoom(effectiveName, targetScore, false)}
            >
              Create Room
            </button>
          </div>

          <form
            className="lobby-card"
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim().length >= 4) {
                onJoinRoom(joinCode, effectiveName);
              }
            }}
          >
            <h2>Join a Friend</h2>
            <p>Enter the 4-character room code shared by the host.</p>
            <div>
              <label className="lobby-label" htmlFor="room-code-input">
                Room Code
              </label>
              <input
                id="room-code-input"
                className="field-input"
                type="text"
                maxLength={4}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                placeholder="ABCD"
                value={joinCode}
                style={{ textTransform: 'uppercase', letterSpacing: '0.2em', fontWeight: 700 }}
                onChange={(e) =>
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))
                }
              />
            </div>
            <button
              type="submit"
              className="btn btn-secondary"
              disabled={!connected || busy || joinCode.trim().length < 4}
            >
              Join Room
            </button>
          </form>
        </div>

        <div className="lobby-bot-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ color: 'var(--gold)' }}>
              <PowerIcon rank={3} size={22} />
            </span>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Play Solo Right Away</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Test your wits against the heuristic Forest Fox AI.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={onOpenRules}>
              How to Play
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!connected || busy}
              onClick={() => onCreateRoom(effectiveName, targetScore, true)}
            >
              Play vs AI
            </button>
          </div>
        </div>

        {!connected && (
          <div className="lobby-error" style={{ borderColor: 'var(--amber)', color: '#ffe3ad', background: 'rgba(226, 164, 59, 0.14)' }}>
            Connecting to the forest server...
          </div>
        )}
        {error && <div className="lobby-error">{error}</div>}
      </section>
    </main>
  );
}
