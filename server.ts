import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';
import { MAPS } from './src/game/mapData';
import type { MapId, WeaponId } from './src/game/types';
import type { ClientToServerMessage, ServerToClientMessage } from './src/network/protocol';
import { LanRoom } from './src/server/LanRoom';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface ClientConn {
  ws: WebSocket;
  clientId: string;
  name: string;
  roomCode: string | null;
  equippedSkins: Partial<Record<WeaponId, string>>;
}

function generateRoomCode(existing: Map<string, LanRoom>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function getLanUrls(port: number): string[] {
  const ifaces = os.networkInterfaces();
  const preferred: string[] = [];
  const fallback: string[] = [];
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        const url = `http://${entry.address}:${port}`;
        if (entry.address.startsWith('169.254.')) {
          fallback.push(url);
        } else {
          preferred.push(url);
        }
      }
    }
  }
  return preferred.length > 0 ? preferred : fallback;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const rooms = new Map<string, LanRoom>();
  const clients = new Map<WebSocket, ClientConn>();

  const sendTo = (ws: WebSocket, msg: ServerToClientMessage) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  const broadcastRoom = (roomCode: string, msg: ServerToClientMessage) => {
    const raw = JSON.stringify(msg);
    for (const conn of clients.values()) {
      if (conn.roomCode === roomCode && conn.ws.readyState === WebSocket.OPEN) {
        conn.ws.send(raw);
      }
    }
  };

  const leaveCurrentRoom = (conn: ClientConn) => {
    if (!conn.roomCode) return;
    const room = rooms.get(conn.roomCode);
    const code = conn.roomCode;
    conn.roomCode = null;
    if (!room) return;

    room.removeMember(conn.clientId);
    if (room.members.size === 0) {
      rooms.delete(code);
    } else {
      broadcastRoom(code, { type: 'room:lobby', lobby: room.getLobbyState() });
    }
  };

  // LAN Discovery API
  app.get('/api/network-info', (_req, res) => {
    res.json({
      port: PORT,
      lanUrls: getLanUrls(PORT),
    });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values()).map((r) => r.getSummary());
    res.json({ rooms: list });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const conn: ClientConn = {
      ws,
      clientId: `p_${Math.random().toString(36).slice(2, 10)}`,
      name: 'Player',
      roomCode: null,
      equippedSkins: {},
    };
    clients.set(ws, conn);
    sendTo(ws, { type: 'welcome', clientId: conn.clientId });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'hello') {
        if (msg.clientId && typeof msg.clientId === 'string') {
          conn.clientId = msg.clientId.slice(0, 32);
        }
        if (msg.name && typeof msg.name === 'string') {
          conn.name = msg.name.trim().slice(0, 18) || 'Player';
        }
        if (msg.equippedSkins && typeof msg.equippedSkins === 'object') {
          conn.equippedSkins = msg.equippedSkins;
        }
        sendTo(ws, { type: 'welcome', clientId: conn.clientId });
        return;
      }

      if (msg.type === 'room:create') {
        leaveCurrentRoom(conn);
        if (msg.name) conn.name = msg.name.trim().slice(0, 18) || 'Player';
        if (msg.equippedSkins && typeof msg.equippedSkins === 'object') {
          conn.equippedSkins = msg.equippedSkins;
        }
        const code = generateRoomCode(rooms);
        const safeMapId: MapId = msg.mapId && msg.mapId in MAPS ? msg.mapId : 'sandstorm';
        const room = new LanRoom(
          code,
          conn.clientId,
          conn.name,
          msg.team || 'CT',
          msg.fillBots !== false,
          {
            onShotFx: (fx) => broadcastRoom(code, { type: 'fx:shot', fx }),
            onRoundEnd: (winner, reason) =>
              broadcastRoom(code, { type: 'fx:roundEnd', winner, reason }),
          },
          msg.botDifficulty || 'normal',
          conn.equippedSkins,
          safeMapId
        );
        rooms.set(code, room);
        conn.roomCode = code;
        sendTo(ws, { type: 'room:lobby', lobby: room.getLobbyState() });
        return;
      }

      if (msg.type === 'room:join') {
        const code = (msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendTo(ws, { type: 'room:error', message: `Room ${code} not found` });
          return;
        }
        if (msg.name) conn.name = msg.name.trim().slice(0, 18) || 'Player';
        if (msg.equippedSkins && typeof msg.equippedSkins === 'object') {
          conn.equippedSkins = msg.equippedSkins;
        }
        if (conn.roomCode && conn.roomCode !== code) {
          leaveCurrentRoom(conn);
        }
        const res = room.addOrReconnectMember(conn.clientId, conn.name, conn.equippedSkins);
        if (!res.ok) {
          sendTo(ws, { type: 'room:error', message: res.error || 'Cannot join room' });
          return;
        }
        conn.roomCode = code;
        broadcastRoom(code, { type: 'room:lobby', lobby: room.getLobbyState() });
        if (room.status === 'playing' || room.status === 'gameover') {
          sendTo(ws, { type: 'match:snapshot', snapshot: room.getMatchSnapshot() });
        }
        return;
      }

      if (msg.type === 'room:leave') {
        leaveCurrentRoom(conn);
        sendTo(ws, { type: 'room:left' });
        return;
      }

      if (!conn.roomCode) return;
      const room = rooms.get(conn.roomCode);
      if (!room) return;

      if (msg.type === 'room:switchTeam') {
        if (room.switchTeam(conn.clientId, msg.team)) {
          broadcastRoom(room.code, { type: 'room:lobby', lobby: room.getLobbyState() });
        }
        return;
      }

      if (msg.type === 'room:setFillBots') {
        if (room.hostId === conn.clientId && room.status !== 'playing') {
          room.fillBots = Boolean(msg.fillBots);
          broadcastRoom(room.code, { type: 'room:lobby', lobby: room.getLobbyState() });
        }
        return;
      }

      if (msg.type === 'room:setBotDifficulty') {
        if (room.hostId === conn.clientId && room.status !== 'playing') {
          if (msg.botDifficulty === 'easy' || msg.botDifficulty === 'normal' || msg.botDifficulty === 'hard') {
            room.botDifficulty = msg.botDifficulty;
            broadcastRoom(room.code, { type: 'room:lobby', lobby: room.getLobbyState() });
          }
        }
        return;
      }

      if (msg.type === 'room:setMap') {
        if (room.hostId === conn.clientId && room.status !== 'playing') {
          if (msg.mapId && msg.mapId in MAPS) {
            room.mapId = msg.mapId;
            broadcastRoom(room.code, { type: 'room:lobby', lobby: room.getLobbyState() });
          }
        }
        return;
      }

      if (msg.type === 'room:start') {
        if (room.hostId !== conn.clientId) return;
        const startRes = room.startMatch();
        if (!startRes.ok) {
          sendTo(ws, { type: 'room:error', message: startRes.error || 'Failed to start match' });
          return;
        }
        broadcastRoom(room.code, { type: 'room:lobby', lobby: room.getLobbyState() });
        broadcastRoom(room.code, { type: 'match:snapshot', snapshot: room.getMatchSnapshot() });
        return;
      }

      if (msg.type === 'player:input') {
        room.handlePlayerInput(conn.clientId, msg);
      } else if (msg.type === 'player:fire') {
        room.handlePlayerFire(conn.clientId, msg);
      } else if (msg.type === 'player:reload') {
        room.handlePlayerReload(conn.clientId);
      } else if (msg.type === 'player:buy') {
        if (room.handlePlayerBuy(conn.clientId, msg.item)) {
          sendTo(ws, { type: 'match:snapshot', snapshot: room.getMatchSnapshot() });
        }
      } else if (msg.type === 'player:bombUse') {
        room.handlePlayerBombUse(conn.clientId, msg.active);
      } else if (msg.type === 'player:skins') {
        if (msg.equippedSkins && typeof msg.equippedSkins === 'object') {
          conn.equippedSkins = msg.equippedSkins;
          room.setMemberSkins(conn.clientId, msg.equippedSkins);
        }
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      if (conn.roomCode) {
        const room = rooms.get(conn.roomCode);
        if (room) {
          room.markDisconnected(conn.clientId);
          // Give brief reconnect grace or remove if still in lobby
          if (room.status === 'lobby') {
            room.removeMember(conn.clientId);
            if (room.members.size === 0) {
              rooms.delete(room.code);
            } else {
              broadcastRoom(room.code, { type: 'room:lobby', lobby: room.getLobbyState() });
            }
          } else {
            // Check if any connected humans remain
            const anyConnected = Array.from(room.members.values()).some((m) => m.connected);
            if (!anyConnected) {
              setTimeout(() => {
                const current = rooms.get(room.code);
                if (current && !Array.from(current.members.values()).some((m) => m.connected)) {
                  rooms.delete(current.code);
                }
              }, 15000);
            }
          }
        }
      }
    });
  });

  // Authoritative 20Hz simulation & snapshot loop for active LAN rooms
  const TICK_MS = 50;
  setInterval(() => {
    const dt = TICK_MS / 1000;
    for (const room of rooms.values()) {
      if (room.status === 'playing') {
        const prevStatus = room.status;
        room.step(dt);
        broadcastRoom(room.code, { type: 'match:snapshot', snapshot: room.getMatchSnapshot() });
        if (prevStatus !== room.status) {
          broadcastRoom(room.code, { type: 'room:lobby', lobby: room.getLobbyState() });
        }
      }
    }
  }, TICK_MS);

  server.listen(PORT, '0.0.0.0', () => {
    const urls = getLanUrls(PORT);
    console.log(`Strike Ops LAN Server listening on http://0.0.0.0:${PORT}`);
    if (urls.length > 0) {
      console.log(`LAN endpoints: ${urls.join(', ')}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
