import { useState } from 'react';
import { ClientGameState } from '@shared/types';
import { PowerIcon } from './CardIcons';

interface WaitingRoomProps {
  gameState: ClientGameState;
  onAddBot: () => void;
  onLeave: () => void;
  onOpenRules: () => void;
}

export function WaitingRoom({ gameState, onAddBot, onLeave, onOpenRules }: WaitingRoomProps) {
  const [copied, setCopied] = useState<'none' | 'link' | 'code'>('none');

  const inviteUrl = `${window.location.origin}/?room=${gameState.roomCode}`;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copyText = async (text: string, mode: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(mode);
    setTimeout(() => setCopied('none'), 2200);
  };

  const shareInvite = async () => {
    try {
      await navigator.share({
        title: 'The Fox in the Forest',
        text: `Join my game of The Fox in the Forest! Room code: ${gameState.roomCode}`,
        url: inviteUrl,
      });
    } catch {
      // user cancelled or share unavailable — ignore
    }
  };

  return (
    <main className="lobby-page">
      <div className="storybook-panel waiting-card">
        <span style={{ color: 'var(--gold)' }}>
          <PowerIcon rank={3} size={36} />
        </span>
        <h1 className="modal-title" style={{ marginBottom: 0 }}>
          Waiting for Opponent
        </h1>
        <p className="modal-subtitle" style={{ marginBottom: 4 }}>
          First to {gameState.targetScore} points wins. Share this code with a friend to begin!
        </p>

        <div className="room-code-display">{gameState.roomCode}</div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {canShare && (
            <button type="button" className="btn btn-primary" onClick={shareInvite}>
              Share Invite
            </button>
          )}
          <button
            type="button"
            className={`btn ${canShare ? 'btn-secondary' : 'btn-primary'}`}
            onClick={() => copyText(inviteUrl, 'link')}
          >
            {copied === 'link' ? 'Invite Link Copied!' : 'Copy Invite Link'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => copyText(gameState.roomCode, 'code')}
          >
            {copied === 'code' ? 'Code Copied!' : 'Copy Code'}
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: '0.86rem',
            color: 'var(--text-muted)',
            marginTop: 6,
          }}
        >
          <span className="pulse-dot" />
          <span>Waiting for Player 2 to join...</span>
        </div>

        <div
          style={{
            width: '100%',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 16,
            marginTop: 6,
            display: 'flex',
            gap: 10,
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          <button type="button" className="btn btn-secondary" onClick={onAddBot}>
            Play vs AI Instead
          </button>
          <button type="button" className="btn btn-ghost" onClick={onOpenRules}>
            Rules
          </button>
          <button type="button" className="btn btn-ghost" onClick={onLeave}>
            Leave Room
          </button>
        </div>
      </div>
    </main>
  );
}
