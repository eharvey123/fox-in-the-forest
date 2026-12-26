import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../shared/types';
import { RoomManager } from './rooms';

const PORT = Number(process.env.PORT || 3001);

export function createAppServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  const roomManager = new RoomManager({
    emitState: (socketId, state) => {
      io.to(socketId).emit('game:state', state);
    },
    emitNotice: (socketId, message, kind) => {
      io.to(socketId).emit('room:notice', { message, kind });
    },
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: roomManager.getRoomCount() });
  });

  // Serve built frontend when available
  const clientDistCandidates = [
    path.resolve(process.cwd(), 'client/dist'),
    path.resolve(__dirname, '../client/dist'),
  ];
  const clientDist = clientDistCandidates.find((dir) => fs.existsSync(path.join(dir, 'index.html')));

  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  io.on('connection', (socket) => {
    socket.on('room:create', (payload, cb) => {
      try {
        const data = roomManager.createRoom(
          socket.id,
          payload?.playerName ?? 'Traveler',
          payload?.targetScore ?? 21,
          Boolean(payload?.vsBot)
        );
        cb?.({ ok: true, data });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to create room.' });
      }
    });

    socket.on('room:join', (payload, cb) => {
      try {
        const data = roomManager.joinRoom(
          socket.id,
          payload?.roomCode ?? '',
          payload?.playerName ?? 'Traveler'
        );
        cb?.({ ok: true, data });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to join room.' });
      }
    });

    socket.on('room:rejoin', (payload, cb) => {
      try {
        const data = roomManager.rejoinRoom(
          socket.id,
          payload?.roomCode ?? '',
          payload?.playerToken ?? ''
        );
        cb?.({ ok: true, data });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to rejoin room.' });
      }
    });

    socket.on('room:addBot', (cb) => {
      try {
        roomManager.addBot(socket.id);
        cb?.({ ok: true, data: {} });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to add AI opponent.' });
      }
    });

    socket.on('room:leave', (cb) => {
      roomManager.leaveRoom(socket.id);
      cb?.({ ok: true, data: {} });
    });

    socket.on('game:playCard', (payload, cb) => {
      try {
        roomManager.playCard(socket.id, payload?.cardId ?? '');
        cb?.({ ok: true, data: {} });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Invalid card play.' });
      }
    });

    socket.on('game:foxExchange', (payload, cb) => {
      try {
        roomManager.foxExchange(socket.id, payload?.handCardId ?? null);
        cb?.({ ok: true, data: {} });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Invalid Fox exchange.' });
      }
    });

    socket.on('game:woodcutterDiscard', (payload, cb) => {
      try {
        roomManager.woodcutterDiscard(socket.id, payload?.handCardId ?? '');
        cb?.({ ok: true, data: {} });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Invalid Woodcutter discard.' });
      }
    });

    socket.on('game:readyNextRound', (cb) => {
      try {
        roomManager.readyNextRound(socket.id);
        cb?.({ ok: true, data: {} });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Unable to mark ready.' });
      }
    });

    socket.on('game:rematch', (cb) => {
      try {
        roomManager.rematch(socket.id);
        cb?.({ ok: true, data: {} });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Unable to start rematch.' });
      }
    });

    socket.on('chat:send', (payload, cb) => {
      try {
        roomManager.sendChat(socket.id, payload?.text ?? '');
        cb?.({ ok: true, data: {} });
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to send message.' });
      }
    });

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });

  return { app, server, io, roomManager };
}

if (require.main === module) {
  const { server } = createAppServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Fox in the Forest server listening on http://0.0.0.0:${PORT}`);
  });
}
