import { useEffect, useRef, useState } from 'react';
import { ClientGameState } from '@shared/types';

interface ChatDrawerProps {
  open: boolean;
  gameState: ClientGameState;
  onClose: () => void;
  onSendChat: (text: string) => void;
}

export function ChatDrawer({ open, gameState, onClose, onSendChat }: ChatDrawerProps) {
  const [tab, setTab] = useState<'log' | 'chat'>('log');
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, tab, gameState.events.length, gameState.chat.length]);

  if (!open) return null;

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer-panel" aria-label="Game log and chat">
        <div className="drawer-header">
          <strong className="font-display" style={{ color: 'var(--gold-bright)', fontSize: '1rem' }}>
            Table Journal
          </strong>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="drawer-tabs">
          <button
            type="button"
            className={`drawer-tab ${tab === 'log' ? 'active' : ''}`}
            onClick={() => setTab('log')}
          >
            Game Log ({gameState.events.length})
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === 'chat' ? 'active' : ''}`}
            onClick={() => setTab('chat')}
          >
            Chat ({gameState.chat.length})
          </button>
        </div>

        <div className="drawer-body">
          {tab === 'log' ? (
            gameState.events.length === 0 ? (
              <div style={{ color: 'var(--text-dim)', fontSize: '0.84rem', textAlign: 'center', marginTop: 20 }}>
                Events will appear here as you play.
              </div>
            ) : (
              gameState.events.map((ev) => (
                <div key={ev.id} className={`event-line ${ev.kind}`}>
                  {ev.text}
                </div>
              ))
            )
          ) : gameState.chat.length === 0 ? (
            <div style={{ color: 'var(--text-dim)', fontSize: '0.84rem', textAlign: 'center', marginTop: 20 }}>
              Say hello to your opponent!
            </div>
          ) : (
            gameState.chat.map((msg) => {
              const mine = msg.seat === gameState.mySeat;
              return (
                <div key={msg.id} className={`chat-bubble ${mine ? 'mine' : ''}`}>
                  <div className="chat-sender">{mine ? 'You' : msg.senderName}</div>
                  <div className="chat-text">{msg.text}</div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {tab === 'chat' && (
          <form
            className="drawer-footer"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              onSendChat(draft);
              setDraft('');
            }}
          >
            <input
              type="text"
              className="field-input"
              placeholder="Write a message..."
              maxLength={240}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>
              Send
            </button>
          </form>
        )}
      </aside>
    </>
  );
}
