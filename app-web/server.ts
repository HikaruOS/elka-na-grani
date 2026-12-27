import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

type GameMode = 'coop' | 'versus';

interface RoomMember {
  id: string;
  name: string;
  color: string;
  team: 'ruby' | 'teal';
  ready: boolean;
  isHost: boolean;
  ws: WebSocket;
  lastPing: number;
}

interface RoomState {
  code: string;
  mode: GameMode;
  started: boolean;
  hostId: string;
  members: Map<string, RoomMember>;
  createdAt: number;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PLAYER_COLORS = ['#D94A4A', '#36A8A1', '#E5B24C', '#7F9BE8'];
const rooms = new Map<string, RoomState>();

function generateCode(): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    if (!rooms.has(code)) {
      return code;
    }
  }
  return String(Date.now()).slice(-5);
}

function normalizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
  return trimmed.length > 0 ? trimmed : fallback;
}

function serializeRoom(room: RoomState) {
  return {
    code: room.code,
    mode: room.mode,
    started: room.started,
    hostId: room.hostId,
    members: Array.from(room.members.values()).map((m) => ({
      id: m.id,
      name: m.name,
      color: m.color,
      team: m.team,
      ready: m.ready,
      isHost: m.isHost,
    })),
  };
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: RoomState, payload: Record<string, unknown>, excludeId?: string) {
  const encoded = JSON.stringify(payload);
  for (const member of room.members.values()) {
    if (excludeId && member.id === excludeId) continue;
    if (member.ws.readyState === WebSocket.OPEN) {
      member.ws.send(encoded);
    }
  }
}

function removeMemberFromRoom(peerId: string, roomCode: string | null) {
  if (!roomCode) return;
  const room = rooms.get(roomCode);
  if (!room) return;
  const member = room.members.get(peerId);
  if (!member) return;

  room.members.delete(peerId);
  if (room.members.size === 0) {
    rooms.delete(roomCode);
    return;
  }

  if (room.hostId === peerId) {
    const nextHost = room.members.values().next().value;
    if (nextHost) {
      nextHost.isHost = true;
      room.hostId = nextHost.id;
    }
  }

  broadcastRoom(room, {
    type: 'room-updated',
    room: serializeRoom(room),
    leftId: peerId,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = normalizeCode(req.params.code);
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, error: 'Комната не найдена' });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      mode: room.mode,
      count: room.members.size,
      full: room.members.size >= 4,
      started: room.started,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const peerId = 'p_' + Math.random().toString(36).slice(2, 10);
    let currentRoomCode: string | null = null;

    safeSend(ws, { type: 'welcome', peerId });

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        if (currentRoomCode) {
          const member = rooms.get(currentRoomCode)?.members.get(peerId);
          if (member) member.lastPing = Date.now();
        }
        safeSend(ws, { type: 'pong', ts: msg.ts });
        return;
      }

      if (type === 'create-room') {
        removeMemberFromRoom(peerId, currentRoomCode);
        const code = generateCode();
        const mode: GameMode = msg.mode === 'versus' ? 'versus' : 'coop';
        const name = sanitizeName(msg.name, 'Игрок 1');
        const member: RoomMember = {
          id: peerId,
          name,
          color: PLAYER_COLORS[0],
          team: 'ruby',
          ready: true,
          isHost: true,
          ws,
          lastPing: Date.now(),
        };
        const room: RoomState = {
          code,
          mode,
          started: false,
          hostId: peerId,
          members: new Map([[peerId, member]]),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        currentRoomCode = code;
        safeSend(ws, {
          type: 'room-joined',
          peerId,
          room: serializeRoom(room),
        });
        return;
      }

      if (type === 'join-room') {
        const code = normalizeCode(msg.code);
        const room = rooms.get(code);
        if (!room) {
          safeSend(ws, { type: 'error', message: 'Комната с таким кодом не найдена' });
          return;
        }
        if (room.members.size >= 4) {
          safeSend(ws, { type: 'error', message: 'Комната заполнена (максимум 4 игрока)' });
          return;
        }

        removeMemberFromRoom(peerId, currentRoomCode);
        const slotIndex = room.members.size;
        const fallbackName = `Игрок ${slotIndex + 1}`;
        const usedColors = new Set(Array.from(room.members.values()).map((m) => m.color));
        const color = PLAYER_COLORS.find((c) => !usedColors.has(c)) ?? PLAYER_COLORS[slotIndex % PLAYER_COLORS.length];
        const team: 'ruby' | 'teal' = slotIndex % 2 === 0 ? 'ruby' : 'teal';

        const member: RoomMember = {
          id: peerId,
          name: sanitizeName(msg.name, fallbackName),
          color,
          team,
          ready: true,
          isHost: false,
          ws,
          lastPing: Date.now(),
        };
        room.members.set(peerId, member);
        currentRoomCode = code;

        safeSend(ws, {
          type: 'room-joined',
          peerId,
          room: serializeRoom(room),
        });
        broadcastRoom(
          room,
          {
            type: 'room-updated',
            room: serializeRoom(room),
            joinedId: peerId,
          },
          peerId
        );
        return;
      }

      if (type === 'leave-room') {
        removeMemberFromRoom(peerId, currentRoomCode);
        currentRoomCode = null;
        return;
      }

      if (!currentRoomCode) return;
      const room = rooms.get(currentRoomCode);
      if (!room) return;
      const sender = room.members.get(peerId);
      if (!sender) return;

      if (type === 'set-mode' && sender.isHost) {
        room.mode = msg.mode === 'versus' ? 'versus' : 'coop';
        broadcastRoom(room, { type: 'room-updated', room: serializeRoom(room) });
        return;
      }

      if (type === 'toggle-ready') {
        sender.ready = !sender.ready;
        broadcastRoom(room, { type: 'room-updated', room: serializeRoom(room) });
        return;
      }

      if (type === 'start-match' && sender.isHost) {
        room.started = true;
        const seed = Math.floor(Math.random() * 1_000_000);
        broadcastRoom(room, {
          type: 'match-started',
          room: serializeRoom(room),
          seed,
          mode: room.mode,
        });
        return;
      }

      if (type === 'return-lobby' && sender.isHost) {
        room.started = false;
        broadcastRoom(room, { type: 'room-updated', room: serializeRoom(room) });
        return;
      }

      // Direct WebRTC signaling relay (offer / answer / ice)
      if (type === 'rtc-signal') {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        const target = room.members.get(targetId);
        if (target) {
          safeSend(target.ws, {
            type: 'rtc-signal',
            fromId: peerId,
            signal: msg.signal,
          });
        }
        return;
      }

      // Transparent WebSocket fallback relay for game state/input if WebRTC NAT traversal fails
      if (type === 'game-relay') {
        const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
        if (targetId) {
          const target = room.members.get(targetId);
          if (target) {
            safeSend(target.ws, {
              type: 'game-relay',
              fromId: peerId,
              payload: msg.payload,
            });
          }
        } else {
          broadcastRoom(
            room,
            {
              type: 'game-relay',
              fromId: peerId,
              payload: msg.payload,
            },
            peerId
          );
        }
      }
    });

    ws.on('close', () => {
      removeMemberFromRoom(peerId, currentRoomCode);
      currentRoomCode = null;
    });
  });

  // Periodic stale room cleanup (rooms older than 3 hours with no activity)
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      for (const [mid, member] of room.members.entries()) {
        if (member.ws.readyState !== WebSocket.OPEN || now - member.lastPing > 180_000) {
          removeMemberFromRoom(mid, code);
        }
      }
      if (room.members.size === 0 || now - room.createdAt > 10_800_000) {
        rooms.delete(code);
      }
    }
  }, 60_000);
  cleanupTimer.unref();

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ёлка на грани server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
