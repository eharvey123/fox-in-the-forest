import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, Socket } from 'socket.io-client';
import { createAppServer } from './index';
import {
  AckResponse,
  ClientGameState,
  ClientToServerEvents,
  ServerToClientEvents,
  SessionJoinData,
} from '../shared/types';

type TypedClient = Socket<ServerToClientEvents, ClientToServerEvents>;

function connectClient(url: string): Promise<TypedClient> {
  return new Promise((resolve, reject) => {
    const socket: TypedClient = ioClient(url, { transports: ['websocket'] });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

function waitForState(
  socket: TypedClient,
  predicate: (s: ClientGameState) => boolean,
  timeoutMs = 5000
): Promise<ClientGameState> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('game:state', handler);
      reject(new Error('Timed out waiting for matching game:state'));
    }, timeoutMs);
    const handler = (state: ClientGameState) => {
      if (predicate(state)) {
        clearTimeout(timer);
        socket.off('game:state', handler);
        resolve(state);
      }
    };
    socket.on('game:state', handler);
  });
}

describe('Multiplayer Socket.IO Integration', () => {
  let closeServer: (() => Promise<void>) | null = null;
  const clients: TypedClient[] = [];

  afterEach(async () => {
    for (const c of clients) c.disconnect();
    clients.length = 0;
    if (closeServer) {
      await closeServer();
      closeServer = null;
    }
  });

  async function startTestServer(): Promise<string> {
    const { server, io, roomManager } = createAppServer();
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    closeServer = async () => {
      roomManager.destroy();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    };
    return `http://127.0.0.1:${port}`;
  }

  it('supports creating, joining, sanitized state broadcast, playing a card, and rejoining', async () => {
    const url = await startTestServer();
    const alice = await connectClient(url);
    const bob = await connectClient(url);
    clients.push(alice, bob);

    const created = await new Promise<AckResponse<SessionJoinData>>((resolve) =>
      alice.emit('room:create', { playerName: 'Alice', targetScore: 21 }, resolve)
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const alicePlaying = waitForState(alice, (s) => s.phase === 'playing');
    const bobPlaying = waitForState(bob, (s) => s.phase === 'playing');

    const joined = await new Promise<AckResponse<SessionJoinData>>((resolve) =>
      bob.emit('room:join', { roomCode: created.data.roomCode, playerName: 'Bob' }, resolve)
    );
    expect(joined.ok).toBe(true);
    if (!joined.ok) return;

    const [aState, bState] = await Promise.all([alicePlaying, bobPlaying]);
    expect(aState.myHand).toHaveLength(13);
    expect(bState.myHand).toHaveLength(13);
    expect(aState.opponentHandCount).toBe(13);
    expect(bState.opponentHandCount).toBe(13);
    expect(aState.deckCount).toBe(6);

    // Ensure hands do not overlap (zero leakage / valid deal)
    const aIds = new Set(aState.myHand.map((c) => c.id));
    for (const card of bState.myHand) {
      expect(aIds.has(card.id)).toBe(false);
    }

    // Active player (seat 1 = Bob on round 1) plays a legal card
    const cardToPlay = bState.legalCardIds.find((id) => {
      const rank = Number(id.split('-')[1]);
      return rank !== 3 && rank !== 5;
    }) ?? bState.legalCardIds[0];

    const afterPlayAlice = waitForState(
      alice,
      (s) => s.currentTrick.lead !== null || s.pendingAction !== null
    );
    const playAck = await new Promise<AckResponse>((resolve) =>
      bob.emit('game:playCard', { cardId: cardToPlay }, resolve)
    );
    expect(playAck.ok).toBe(true);
    const aNext = await afterPlayAlice;
    expect(aNext.currentTrick.lead?.card.id).toBe(cardToPlay);

    // Disconnect and rejoin Bob with playerToken
    bob.disconnect();
    const bob2 = await connectClient(url);
    clients.push(bob2);
    const rejoinedStatePromise = waitForState(bob2, (s) => s.phase === 'playing');
    const rejoinAck = await new Promise<AckResponse<SessionJoinData>>((resolve) =>
      bob2.emit(
        'room:rejoin',
        { roomCode: joined.data.roomCode, playerToken: joined.data.playerToken },
        resolve
      )
    );
    expect(rejoinAck.ok).toBe(true);
    const rejoinedState = await rejoinedStatePromise;
    expect(rejoinedState.mySeat).toBe(1);
    expect(rejoinedState.myHand).toHaveLength(
      aNext.pendingAction?.type === 'woodcutter_discard' ? 13 : 12
    );
  });

  it('supports starting a bot game and automatic AI lead turn', async () => {
    const url = await startTestServer();
    const alice = await connectClient(url);
    clients.push(alice);

    // Bot is seat 1, so bot leads Trick 1 automatically after ~720ms!
    const aiPlayed = waitForState(
      alice,
      (s) => s.currentTrick.lead !== null && s.currentTrick.lead.player === 1,
      4000
    );

    const created = await new Promise<AckResponse<SessionJoinData>>((resolve) =>
      alice.emit('room:create', { playerName: 'Alice', targetScore: 16, vsBot: true }, resolve)
    );
    expect(created.ok).toBe(true);

    const state = await aiPlayed;
    expect(state.isBotGame).toBe(true);
    expect(state.currentTrick.lead?.player).toBe(1);
  });
});
