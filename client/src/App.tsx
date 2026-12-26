import { useState } from 'react';
import { GameTable } from './components/GameTable';
import { Lobby } from './components/Lobby';
import { RulesModal } from './components/RulesModal';
import { WaitingRoom } from './components/WaitingRoom';
import { useGameSocket } from './hooks/useGameSocket';

export default function App() {
  const {
    connected,
    gameState,
    busy,
    error,
    toasts,
    pushToast,
    createRoom,
    joinRoom,
    addBot,
    playCard,
    foxExchange,
    woodcutterDiscard,
    readyNextRound,
    rematch,
    sendChat,
    leaveRoom,
  } = useGameSocket();

  const [rulesOpen, setRulesOpen] = useState(false);

  return (
    <>
      {!gameState ? (
        <Lobby
          connected={connected}
          busy={busy}
          error={error}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : gameState.phase === 'waiting' ? (
        <WaitingRoom
          gameState={gameState}
          onAddBot={addBot}
          onLeave={leaveRoom}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <GameTable
          gameState={gameState}
          onPlayCard={playCard}
          onFoxExchange={foxExchange}
          onWoodcutterDiscard={woodcutterDiscard}
          onReadyNextRound={readyNextRound}
          onRematch={rematch}
          onSendChat={sendChat}
          onOpenRules={() => setRulesOpen(true)}
          onLeave={leaveRoom}
          onToast={pushToast}
        />
      )}

      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}

      {toasts.length > 0 && (
        <div className="toast-container" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              {t.message}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
