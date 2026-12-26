import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  AckResponse,
  ClientGameState,
  ClientToServerEvents,
  ServerToClientEvents,
  SessionJoinData,
  TargetScore,
} from '@shared/types';
import { sound } from '../utils/sound';

const SESSION_KEY = 'fitf_session';
const NAME_KEY = 'fitf_player_name';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface ToastNotice {
  id: number;
  message: string;
  kind: 'info' | 'warning' | 'error';
}

function saveSession(data: SessionJoinData | null): void {
  try {
    if (data) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

function loadSession(): SessionJoinData | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionJoinData;
    if (parsed && parsed.roomCode && parsed.playerToken) return parsed;
  } catch {
    // ignore parse failures
  }
  return null;
}

export function loadSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // ignore
  }
}

export function useGameSocket() {
  const socketRef = useRef<TypedSocket | null>(null);
  const prevStateRef = useRef<ClientGameState | null>(null);
  const toastIdRef = useRef(0);

  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<ClientGameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const pushToast = useCallback((message: string, kind: 'info' | 'warning' | 'error' = 'info') => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    const socket: TypedSocket = io({
      autoConnect: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 800,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      const saved = loadSession();
      if (saved) {
        socket.emit(
          'room:rejoin',
          { roomCode: saved.roomCode, playerToken: saved.playerToken },
          (res: AckResponse<SessionJoinData>) => {
            if (!res.ok) {
              saveSession(null);
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('game:state', (next: ClientGameState) => {
      const prev = prevStateRef.current;
      // Play subtle audio cues for state transitions
      if (prev && prev.roomCode === next.roomCode) {
        const cardJustPlayed =
          (!prev.currentTrick.lead && next.currentTrick.lead) ||
          (!prev.currentTrick.follow && next.currentTrick.follow);
        if (cardJustPlayed) {
          sound.cardPlay();
        }
        if (prev.decreeCard?.id !== next.decreeCard?.id && next.roundNumber === prev.roundNumber) {
          sound.foxSwap();
        }
        if (
          prev.pendingAction?.type !== 'trick_pause' &&
          next.pendingAction?.type === 'trick_pause'
        ) {
          if (next.pendingAction.treasurePoints > 0) {
            sound.treasure();
          } else if (next.pendingAction.winner === next.mySeat) {
            sound.trickWin();
          } else {
            sound.trickLose();
          }
        }
        if (prev.phase === 'playing' && (next.phase === 'round_end' || next.phase === 'game_over')) {
          sound.roundEnd();
        }
      }
      prevStateRef.current = next;
      setGameState(next);
      setError(null);
    });

    socket.on('room:notice', ({ message, kind }) => {
      pushToast(message, kind);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [pushToast]);

  const createRoom = useCallback(
    (playerName: string, targetScore: TargetScore, vsBot = false) => {
      const socket = socketRef.current;
      if (!socket) return;
      saveName(playerName);
      setBusy(true);
      setError(null);
      socket.emit('room:create', { playerName, targetScore, vsBot }, (res) => {
        setBusy(false);
        if (res.ok) {
          saveSession(res.data);
          // Clean room query param if present
          const url = new URL(window.location.href);
          if (url.searchParams.has('room')) {
            url.searchParams.delete('room');
            window.history.replaceState({}, '', url.toString());
          }
        } else {
          setError(res.error);
        }
      });
    },
    []
  );

  const joinRoom = useCallback((roomCode: string, playerName: string) => {
    const socket = socketRef.current;
    if (!socket) return;
    saveName(playerName);
    setBusy(true);
    setError(null);
    socket.emit('room:join', { roomCode: roomCode.trim().toUpperCase(), playerName }, (res) => {
      setBusy(false);
      if (res.ok) {
        saveSession(res.data);
      } else {
        setError(res.error);
      }
    });
  }, []);

  const addBot = useCallback(() => {
    const socket = socketRef.current;
    if (!socket) return;
    socket.emit('room:addBot', (res) => {
      if (!res.ok) pushToast(res.error, 'error');
    });
  }, [pushToast]);

  const playCard = useCallback(
    (cardId: string) => {
      const socket = socketRef.current;
      if (!socket) return;
      socket.emit('game:playCard', { cardId }, (res) => {
        if (!res.ok) pushToast(res.error, 'error');
      });
    },
    [pushToast]
  );

  const foxExchange = useCallback(
    (handCardId: string | null) => {
      const socket = socketRef.current;
      if (!socket) return;
      socket.emit('game:foxExchange', { handCardId }, (res) => {
        if (!res.ok) pushToast(res.error, 'error');
      });
    },
    [pushToast]
  );

  const woodcutterDiscard = useCallback(
    (handCardId: string) => {
      const socket = socketRef.current;
      if (!socket) return;
      socket.emit('game:woodcutterDiscard', { handCardId }, (res) => {
        if (!res.ok) pushToast(res.error, 'error');
      });
    },
    [pushToast]
  );

  const readyNextRound = useCallback(() => {
    const socket = socketRef.current;
    if (!socket) return;
    socket.emit('game:readyNextRound', (res) => {
      if (!res.ok) pushToast(res.error, 'error');
    });
  }, [pushToast]);

  const rematch = useCallback(() => {
    const socket = socketRef.current;
    if (!socket) return;
    socket.emit('game:rematch', (res) => {
      if (!res.ok) pushToast(res.error, 'error');
    });
  }, [pushToast]);

  const sendChat = useCallback(
    (text: string) => {
      const socket = socketRef.current;
      if (!socket) return;
      socket.emit('chat:send', { text }, (res) => {
        if (!res.ok) pushToast(res.error, 'error');
      });
    },
    [pushToast]
  );

  const leaveRoom = useCallback(() => {
    const socket = socketRef.current;
    saveSession(null);
    prevStateRef.current = null;
    setGameState(null);
    setError(null);
    if (socket) {
      socket.emit('room:leave');
    }
  }, []);

  return {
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
    clearError: () => setError(null),
  };
}
