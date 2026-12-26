import crypto from 'node:crypto';
import {
  advanceAfterTrickPause,
  createInitialGameState,
  otherSeat,
  playCard,
  resetForRematch,
  resolveFoxExchange,
  resolveWoodcutterDiscard,
  sanitizeStateForPlayer,
  startNewRound,
} from '../shared/engine';
import {
  ChatMessage,
  ClientGameState,
  PlayerSeat,
  ServerGameState,
  TargetScore,
} from '../shared/types';
import { chooseAiAction } from './ai';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TRICK_PAUSE_MS = 1850;
const AI_DELAY_MS = 720;
const ROOM_IDLE_TTL_MS = 15 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

export interface RoomCallbacks {
  emitState: (socketId: string, state: ClientGameState) => void;
  emitNotice: (socketId: string, message: string, kind: 'info' | 'warning' | 'error') => void;
}

interface SeatSession {
  token: string;
  socketId: string | null;
  disconnectedAt: number | null;
}

interface ManagedRoom {
  code: string;
  state: ServerGameState;
  sessions: [SeatSession | null, SeatSession | null];
  trickTimer: ReturnType<typeof setTimeout> | null;
  aiTimer: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 20);
  return cleaned || 'Traveler';
}

function normalizeTargetScore(raw: unknown): TargetScore {
  if (raw === 16 || raw === 21 || raw === 35) return raw;
  return 21;
}

function generateToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

export class RoomManager {
  private rooms = new Map<string, ManagedRoom>();
  private socketToRoom = new Map<string, { code: string; seat: PlayerSeat }>();
  private callbacks: RoomCallbacks;
  private cleanupTimer: ReturnType<typeof setInterval>;

  constructor(callbacks: RoomCallbacks) {
    this.callbacks = callbacks;
    this.cleanupTimer = setInterval(() => this.cleanupStaleRooms(), CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref?.();
  }

  public destroy(): void {
    clearInterval(this.cleanupTimer);
    for (const room of this.rooms.values()) {
      this.clearTimers(room);
    }
    this.rooms.clear();
    this.socketToRoom.clear();
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      let code = '';
      for (let i = 0; i < 4; i += 1) {
        const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
        code += CODE_ALPHABET[idx];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
  }

  private clearTimers(room: ManagedRoom): void {
    if (room.trickTimer) {
      clearTimeout(room.trickTimer);
      room.trickTimer = null;
    }
    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }
  }

  private broadcastState(room: ManagedRoom): void {
    for (const seat of [0, 1] as const) {
      const session = room.sessions[seat];
      if (session?.socketId) {
        this.callbacks.emitState(session.socketId, sanitizeStateForPlayer(room.state, seat));
      }
    }
  }

  private broadcastNotice(room: ManagedRoom, message: string, kind: 'info' | 'warning' | 'error'): void {
    for (const seat of [0, 1] as const) {
      const session = room.sessions[seat];
      if (session?.socketId) {
        this.callbacks.emitNotice(session.socketId, message, kind);
      }
    }
  }

  private schedulePostMutation(room: ManagedRoom): void {
    room.lastActivityAt = Date.now();
    this.broadcastState(room);

    // If entering trick_pause, schedule automatic advance
    if (room.state.pendingAction?.type === 'trick_pause') {
      if (room.trickTimer) clearTimeout(room.trickTimer);
      room.trickTimer = setTimeout(() => {
        room.trickTimer = null;
        if (!this.rooms.has(room.code)) return;
        room.state = advanceAfterTrickPause(room.state);
        this.schedulePostMutation(room);
      }, TRICK_PAUSE_MS);
      return;
    }

    // If bot game and round ended, bot readies automatically after a short beat?
    // Keep bot ready immediately so the human can click Next Round at their own pace.
    if (room.state.isBotGame && room.state.phase === 'round_end' && !room.state.readyForNextRound[1]) {
      room.state = {
        ...room.state,
        readyForNextRound: [room.state.readyForNextRound[0], true],
      };
      this.broadcastState(room);
      return;
    }

    // Schedule AI turn if needed
    if (room.state.phase === 'playing') {
      const aiSeat = this.getBotSeat(room);
      if (aiSeat !== null) {
        const needsAi =
          (room.state.pendingAction === null && room.state.activePlayer === aiSeat) ||
          (room.state.pendingAction !== null &&
            room.state.pendingAction.player === aiSeat);

        if (needsAi) {
          if (room.aiTimer) clearTimeout(room.aiTimer);
          room.aiTimer = setTimeout(() => {
            room.aiTimer = null;
            if (!this.rooms.has(room.code)) return;
            this.runAiStep(room, aiSeat);
          }, AI_DELAY_MS);
        }
      }
    }
  }

  private getBotSeat(room: ManagedRoom): PlayerSeat | null {
    for (const seat of [0, 1] as const) {
      if (room.state.players[seat]?.isBot) return seat;
    }
    return null;
  }

  private runAiStep(room: ManagedRoom, aiSeat: PlayerSeat): void {
    const decision = chooseAiAction(room.state, aiSeat);
    if (!decision) return;

    try {
      if (decision.type === 'play_card') {
        room.state = playCard(room.state, aiSeat, decision.cardId);
      } else if (decision.type === 'fox_exchange') {
        room.state = resolveFoxExchange(room.state, aiSeat, decision.handCardId);
      } else if (decision.type === 'woodcutter_discard') {
        room.state = resolveWoodcutterDiscard(room.state, aiSeat, decision.handCardId);
      }
      this.schedulePostMutation(room);
    } catch (err) {
      console.error(`[Room ${room.code}] AI error:`, err);
    }
  }

  private getBinding(socketId: string): { room: ManagedRoom; seat: PlayerSeat } | null {
    const entry = this.socketToRoom.get(socketId);
    if (!entry) return null;
    const room = this.rooms.get(entry.code);
    if (!room) {
      this.socketToRoom.delete(socketId);
      return null;
    }
    return { room, seat: entry.seat };
  }

  public createRoom(
    socketId: string,
    playerName: string,
    targetScore: TargetScore,
    vsBot = false
  ): { roomCode: string; playerToken: string; seat: PlayerSeat; playerName: string } {
    this.detachSocket(socketId);

    const code = this.generateRoomCode();
    const safeName = sanitizeName(playerName);
    const safeTarget = normalizeTargetScore(targetScore);
    const token = generateToken();

    const state = createInitialGameState(code, safeTarget, vsBot);
    state.players[0] = { seat: 0, name: safeName, connected: true, isBot: false };

    const room: ManagedRoom = {
      code,
      state,
      sessions: [{ token, socketId, disconnectedAt: null }, null],
      trickTimer: null,
      aiTimer: null,
      lastActivityAt: Date.now(),
    };

    if (vsBot) {
      room.state.players[1] = { seat: 1, name: 'Forest Fox AI', connected: true, isBot: true };
      room.state = startNewRound(room.state);
    }

    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, { code, seat: 0 });
    this.schedulePostMutation(room);

    return { roomCode: code, playerToken: token, seat: 0, playerName: safeName };
  }

  public joinRoom(
    socketId: string,
    rawCode: string,
    playerName: string
  ): { roomCode: string; playerToken: string; seat: PlayerSeat; playerName: string } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      throw new Error(`Room "${code}" not found.`);
    }
    if (room.state.players[1] !== null) {
      throw new Error(`Room "${code}" is already full.`);
    }

    this.detachSocket(socketId);

    const safeName = sanitizeName(playerName);
    const token = generateToken();
    room.sessions[1] = { token, socketId, disconnectedAt: null };
    room.state.players[1] = { seat: 1, name: safeName, connected: true, isBot: false };
    room.state = startNewRound(room.state);

    this.socketToRoom.set(socketId, { code, seat: 1 });
    this.schedulePostMutation(room);

    return { roomCode: code, playerToken: token, seat: 1, playerName: safeName };
  }

  public rejoinRoom(
    socketId: string,
    rawCode: string,
    playerToken: string
  ): { roomCode: string; playerToken: string; seat: PlayerSeat; playerName: string } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      throw new Error('Room no longer exists.');
    }

    let matchedSeat: PlayerSeat | null = null;
    for (const seat of [0, 1] as const) {
      if (room.sessions[seat]?.token === playerToken) {
        matchedSeat = seat;
        break;
      }
    }
    if (matchedSeat === null) {
      throw new Error('Session expired or invalid token.');
    }

    this.detachSocket(socketId);

    const session = room.sessions[matchedSeat]!;
    if (session.socketId && session.socketId !== socketId) {
      this.socketToRoom.delete(session.socketId);
    }
    session.socketId = socketId;
    session.disconnectedAt = null;
    if (room.state.players[matchedSeat]) {
      room.state.players[matchedSeat] = { ...room.state.players[matchedSeat]!, connected: true };
    }

    this.socketToRoom.set(socketId, { code, seat: matchedSeat });
    this.broadcastState(room);
    const opp = room.sessions[otherSeat(matchedSeat)];
    if (opp?.socketId) {
      this.callbacks.emitNotice(
        opp.socketId,
        `${room.state.players[matchedSeat]?.name ?? 'Opponent'} reconnected.`,
        'info'
      );
    }

    return {
      roomCode: code,
      playerToken,
      seat: matchedSeat,
      playerName: room.state.players[matchedSeat]?.name ?? 'Traveler',
    };
  }

  public addBot(socketId: string): void {
    const binding = this.getBinding(socketId);
    if (!binding) throw new Error('You are not in a room.');
    const { room } = binding;
    if (room.state.phase !== 'waiting' || room.state.players[1] !== null) {
      throw new Error('Cannot add an AI opponent right now.');
    }
    room.state.isBotGame = true;
    room.state.players[1] = { seat: 1, name: 'Forest Fox AI', connected: true, isBot: true };
    room.state = startNewRound(room.state);
    this.schedulePostMutation(room);
  }

  public playCard(socketId: string, cardId: string): void {
    const binding = this.getBinding(socketId);
    if (!binding) throw new Error('You are not in a room.');
    const { room, seat } = binding;
    room.state = playCard(room.state, seat, cardId);
    this.schedulePostMutation(room);
  }

  public foxExchange(socketId: string, handCardId: string | null): void {
    const binding = this.getBinding(socketId);
    if (!binding) throw new Error('You are not in a room.');
    const { room, seat } = binding;
    room.state = resolveFoxExchange(room.state, seat, handCardId);
    this.schedulePostMutation(room);
  }

  public woodcutterDiscard(socketId: string, handCardId: string): void {
    const binding = this.getBinding(socketId);
    if (!binding) throw new Error('You are not in a room.');
    const { room, seat } = binding;
    room.state = resolveWoodcutterDiscard(room.state, seat, handCardId);
    this.schedulePostMutation(room);
  }

  public readyNextRound(socketId: string): void {
    const binding = this.getBinding(socketId);
    if (!binding) throw new Error('You are not in a room.');
    const { room, seat } = binding;
    if (room.state.phase !== 'round_end') {
      throw new Error('Not waiting for next round.');
    }

    const ready: [boolean, boolean] = [
      room.state.readyForNextRound[0],
      room.state.readyForNextRound[1],
    ];
    ready[seat] = true;
    if (room.state.isBotGame) {
      const botSeat = this.getBotSeat(room);
      if (botSeat !== null) ready[botSeat] = true;
    }

    room.state = { ...room.state, readyForNextRound: ready };
    if (ready[0] && ready[1]) {
      this.clearTimers(room);
      room.state = startNewRound(room.state);
    }
    this.schedulePostMutation(room);
  }

  public rematch(socketId: string): void {
    const binding = this.getBinding(socketId);
    if (!binding) throw new Error('You are not in a room.');
    const { room } = binding;
    if (room.state.phase !== 'game_over') {
      throw new Error('Game is not over yet.');
    }
    if (!room.state.players[0] || !room.state.players[1]) {
      throw new Error('Both players must be in the room to start a rematch.');
    }
    this.clearTimers(room);
    room.state = resetForRematch(room.state);
    this.schedulePostMutation(room);
  }

  public sendChat(socketId: string, rawText: string): void {
    const binding = this.getBinding(socketId);
    if (!binding) throw new Error('You are not in a room.');
    const { room, seat } = binding;
    const text = rawText.trim().slice(0, 240);
    if (!text) return;

    const message: ChatMessage = {
      id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: room.state.players[seat]?.name ?? `Player ${seat + 1}`,
      seat,
      text,
      timestamp: Date.now(),
    };
    room.state = {
      ...room.state,
      chat: [...room.state.chat, message].slice(-80),
    };
    room.lastActivityAt = Date.now();
    this.broadcastState(room);
  }

  public leaveRoom(socketId: string): void {
    const entry = this.socketToRoom.get(socketId);
    if (!entry) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(entry.code);
    if (!room) return;

    const oppSeat = otherSeat(entry.seat);
    const leavingName = room.state.players[entry.seat]?.name ?? 'Opponent';

    if (room.state.isBotGame || room.state.phase === 'waiting' || !room.sessions[oppSeat]?.socketId) {
      this.clearTimers(room);
      this.rooms.delete(entry.code);
      return;
    }

    room.sessions[entry.seat] = {
      token: '',
      socketId: null,
      disconnectedAt: Date.now(),
    };
    if (room.state.players[entry.seat]) {
      room.state.players[entry.seat] = { ...room.state.players[entry.seat]!, connected: false };
    }
    this.broadcastNotice(room, `${leavingName} left the room.`, 'warning');
    this.broadcastState(room);
  }

  public handleDisconnect(socketId: string): void {
    const entry = this.socketToRoom.get(socketId);
    if (!entry) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(entry.code);
    if (!room) return;
    const session = room.sessions[entry.seat];
    if (session && session.socketId === socketId) {
      session.socketId = null;
      session.disconnectedAt = Date.now();
      if (room.state.players[entry.seat]) {
        room.state.players[entry.seat] = { ...room.state.players[entry.seat]!, connected: false };
      }
      this.broadcastState(room);
      const opp = room.sessions[otherSeat(entry.seat)];
      if (opp?.socketId) {
        this.callbacks.emitNotice(
          opp.socketId,
          `${room.state.players[entry.seat]?.name ?? 'Opponent'} disconnected. Waiting to reconnect...`,
          'warning'
        );
      }
    }
  }

  private detachSocket(socketId: string): void {
    const existing = this.socketToRoom.get(socketId);
    if (!existing) return;
    this.handleDisconnect(socketId);
  }

  private cleanupStaleRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyHumanConnected = ([0, 1] as const).some((seat) => {
        const p = room.state.players[seat];
        const s = room.sessions[seat];
        return p && !p.isBot && s?.socketId !== null;
      });
      if (!anyHumanConnected && now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
        this.clearTimers(room);
        this.rooms.delete(code);
      }
    }
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }
}
