import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientSession {
  id: string;
  ws: WebSocket;
  name: string;
  teamId: string;
  roomId: string | null;
}

interface RoomPlayer {
  clientId: string;
  name: string;
  teamId: string;
  role: 'host' | 'guest';
  ready: boolean;
}

interface MatchBallPayload {
  deliveryType: string;
  pitchX: number;
  pitchZ: number;
  speedKph: number;
  swing: number;
  spin: number;
}

interface MatchState {
  phase: 'lobby' | 'toss' | 'playing' | 'innings_break' | 'finished';
  oversLimit: number;
  stadiumId: string;
  tossWinner: 'host' | 'guest' | null;
  battingSide: 'host' | 'guest';
  innings: 1 | 2;
  target: number | null;
  scores: {
    host: { runs: number; wickets: number; balls: number };
    guest: { runs: number; wickets: number; balls: number };
  };
  currentBall: MatchBallPayload | null;
  lastEventText: string;
  winner: 'host' | 'guest' | 'draw' | null;
}

interface MultiplayerRoom {
  id: string;
  code: string;
  players: RoomPlayer[];
  state: MatchState;
  createdAt: number;
}

const clients = new Map<string, ClientSession>();
const rooms = new Map<string, MultiplayerRoom>();
const matchmakingQueue: string[] = [];

function randomId(len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function sendToClient(clientId: string, type: string, payload: unknown) {
  const c = clients.get(clientId);
  if (c && c.ws.readyState === WebSocket.OPEN) {
    c.ws.send(JSON.stringify({ type, payload }));
  }
}

function broadcastRoom(room: MultiplayerRoom, type: string, payload: unknown) {
  for (const p of room.players) {
    sendToClient(p.clientId, type, payload);
  }
}

function serializeRoom(room: MultiplayerRoom) {
  return {
    id: room.id,
    code: room.code,
    players: room.players,
    state: room.state,
  };
}

function createInitialState(oversLimit = 5, stadiumId = 'karachi'): MatchState {
  return {
    phase: 'lobby',
    oversLimit,
    stadiumId,
    tossWinner: null,
    battingSide: 'host',
    innings: 1,
    target: null,
    scores: {
      host: { runs: 0, wickets: 0, balls: 0 },
      guest: { runs: 0, wickets: 0, balls: 0 },
    },
    currentBall: null,
    lastEventText: 'Waiting for players to ready up',
    winner: null,
  };
}

function removeClientFromRoom(client: ClientSession) {
  const qIdx = matchmakingQueue.indexOf(client.id);
  if (qIdx !== -1) matchmakingQueue.splice(qIdx, 1);

  if (!client.roomId) return;
  const room = rooms.get(client.roomId);
  client.roomId = null;
  if (!room) return;

  room.players = room.players.filter((p) => p.clientId !== client.id);
  if (room.players.length === 0) {
    rooms.delete(room.id);
  } else {
    room.players[0].role = 'host';
    room.state.phase = 'lobby';
    room.state.lastEventText = `${client.name} disconnected. Waiting for opponent.`;
    broadcastRoom(room, 'room:updated', serializeRoom(room));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size, onlinePlayers: clients.size });
  });

  app.get('/api/multiplayer/rooms', (_req, res) => {
    const openRooms = Array.from(rooms.values())
      .filter((r) => r.players.length < 2 && r.state.phase === 'lobby')
      .map((r) => ({
        code: r.code,
        hostName: r.players[0]?.name ?? 'Host',
        hostTeamId: r.players[0]?.teamId ?? 'pakistan',
        oversLimit: r.state.oversLimit,
        stadiumId: r.state.stadiumId,
      }));
    res.json({ rooms: openRooms, onlinePlayers: clients.size });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `p_${randomId(8)}`;
    const session: ClientSession = {
      id: clientId,
      ws,
      name: `Skipper_${clientId.slice(-4)}`,
      teamId: 'pakistan',
      roomId: null,
    };
    clients.set(clientId, session);

    sendToClient(clientId, 'session:welcome', {
      clientId,
      onlineCount: clients.size,
    });

    ws.on('message', (raw) => {
      let msg: { type?: string; payload?: Record<string, unknown> };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const { type, payload = {} } = msg;
      if (!type) return;

      if (type === 'profile:update') {
        if (typeof payload.name === 'string' && payload.name.trim()) {
          session.name = payload.name.trim().slice(0, 20);
        }
        if (typeof payload.teamId === 'string') {
          session.teamId = payload.teamId;
        }
        if (session.roomId) {
          const room = rooms.get(session.roomId);
          const rp = room?.players.find((p) => p.clientId === clientId);
          if (room && rp) {
            rp.name = session.name;
            rp.teamId = session.teamId;
            broadcastRoom(room, 'room:updated', serializeRoom(room));
          }
        }
        return;
      }

      if (type === 'room:create') {
        removeClientFromRoom(session);
        const code = randomId(6);
        const oversLimit = Number(payload.oversLimit) || 5;
        const stadiumId = typeof payload.stadiumId === 'string' ? payload.stadiumId : 'karachi';
        if (typeof payload.name === 'string' && payload.name.trim()) {
          session.name = payload.name.trim().slice(0, 20);
        }
        if (typeof payload.teamId === 'string') {
          session.teamId = payload.teamId;
        }
        const room: MultiplayerRoom = {
          id: `room_${code}`,
          code,
          players: [
            {
              clientId,
              name: session.name,
              teamId: session.teamId,
              role: 'host',
              ready: false,
            },
          ],
          state: createInitialState(oversLimit, stadiumId),
          createdAt: Date.now(),
        };
        rooms.set(room.id, room);
        session.roomId = room.id;
        sendToClient(clientId, 'room:updated', serializeRoom(room));
        return;
      }

      if (type === 'room:join') {
        const code = String(payload.code || '').trim().toUpperCase();
        const target = Array.from(rooms.values()).find((r) => r.code === code);
        if (!target) {
          sendToClient(clientId, 'room:error', { message: `Room ${code} not found.` });
          return;
        }
        if (target.players.length >= 2) {
          sendToClient(clientId, 'room:error', { message: `Room ${code} is already full.` });
          return;
        }
        removeClientFromRoom(session);
        if (typeof payload.name === 'string' && payload.name.trim()) {
          session.name = payload.name.trim().slice(0, 20);
        }
        if (typeof payload.teamId === 'string') {
          session.teamId = payload.teamId;
        }
        target.players.push({
          clientId,
          name: session.name,
          teamId: session.teamId,
          role: 'guest',
          ready: false,
        });
        session.roomId = target.id;
        target.state.lastEventText = `${session.name} joined the match lobby.`;
        broadcastRoom(target, 'room:updated', serializeRoom(target));
        return;
      }

      if (type === 'matchmaking:join') {
        removeClientFromRoom(session);
        if (typeof payload.name === 'string' && payload.name.trim()) {
          session.name = payload.name.trim().slice(0, 20);
        }
        if (typeof payload.teamId === 'string') {
          session.teamId = payload.teamId;
        }
        // Check if another waiting player is in queue
        while (matchmakingQueue.length > 0) {
          const otherId = matchmakingQueue.shift()!;
          const other = clients.get(otherId);
          if (other && other.id !== clientId && other.ws.readyState === WebSocket.OPEN && !other.roomId) {
            const code = randomId(6);
            const room: MultiplayerRoom = {
              id: `room_${code}`,
              code,
              players: [
                {
                  clientId: other.id,
                  name: other.name,
                  teamId: other.teamId,
                  role: 'host',
                  ready: true,
                },
                {
                  clientId: session.id,
                  name: session.name,
                  teamId: session.teamId,
                  role: 'guest',
                  ready: true,
                },
              ],
              state: createInitialState(5, 'dubai'),
              createdAt: Date.now(),
            };
            room.state.phase = 'toss';
            room.state.tossWinner = Math.random() < 0.5 ? 'host' : 'guest';
            room.state.lastEventText = 'Match found! Toss complete — choose Bat or Bowl.';
            rooms.set(room.id, room);
            other.roomId = room.id;
            session.roomId = room.id;
            broadcastRoom(room, 'room:updated', serializeRoom(room));
            return;
          }
        }
        matchmakingQueue.push(clientId);
        sendToClient(clientId, 'matchmaking:waiting', { position: matchmakingQueue.length });
        return;
      }

      if (type === 'matchmaking:leave') {
        const idx = matchmakingQueue.indexOf(clientId);
        if (idx !== -1) matchmakingQueue.splice(idx, 1);
        return;
      }

      if (type === 'room:leave') {
        removeClientFromRoom(session);
        sendToClient(clientId, 'room:left', {});
        return;
      }

      // All remaining actions require an active room
      if (!session.roomId) return;
      const room = rooms.get(session.roomId);
      if (!room) return;
      const player = room.players.find((p) => p.clientId === clientId);
      if (!player) return;

      if (type === 'room:ready') {
        player.ready = Boolean(payload.ready);
        if (room.players.length === 2 && room.players.every((p) => p.ready) && room.state.phase === 'lobby') {
          room.state.phase = 'toss';
          room.state.tossWinner = Math.random() < 0.5 ? 'host' : 'guest';
          room.state.lastEventText = `${room.state.tossWinner === 'host' ? room.players[0].name : room.players[1].name} won the toss!`;
        }
        broadcastRoom(room, 'room:updated', serializeRoom(room));
        return;
      }

      if (type === 'match:toss_choice') {
        if (room.state.phase !== 'toss' || room.state.tossWinner !== player.role) return;
        const choice = payload.choice === 'bowl' ? 'bowl' : 'bat';
        room.state.battingSide = choice === 'bat' ? player.role : player.role === 'host' ? 'guest' : 'host';
        room.state.phase = 'playing';
        room.state.lastEventText = `${player.name} elected to ${choice} first.`;
        broadcastRoom(room, 'room:updated', serializeRoom(room));
        return;
      }

      if (type === 'match:bowl') {
        if (room.state.phase !== 'playing') return;
        const bowlingSide = room.state.battingSide === 'host' ? 'guest' : 'host';
        if (player.role !== bowlingSide) return;
        const delivery: MatchBallPayload = {
          deliveryType: String(payload.deliveryType || 'good_length'),
          pitchX: Number(payload.pitchX) || 0,
          pitchZ: Number(payload.pitchZ) || 0,
          speedKph: Number(payload.speedKph) || 135,
          swing: Number(payload.swing) || 0,
          spin: Number(payload.spin) || 0,
        };
        room.state.currentBall = delivery;
        broadcastRoom(room, 'match:delivery', { delivery, bowlerName: player.name });
        return;
      }

      if (type === 'match:ball_outcome') {
        if (room.state.phase !== 'playing') return;
        const battingSide = room.state.battingSide;
        const runs = Math.max(0, Math.min(7, Number(payload.runs) || 0));
        const isWicket = Boolean(payload.isWicket);
        const isExtra = Boolean(payload.isExtra);
        const summary = String(payload.summary || '');

        const score = room.state.scores[battingSide];
        score.runs += runs;
        if (isWicket) score.wickets += 1;
        if (!isExtra) score.balls += 1;
        room.state.currentBall = null;
        room.state.lastEventText = summary;

        const maxBalls = room.state.oversLimit * 6;
        const inningsEnded = score.wickets >= 10 || score.balls >= maxBalls;
        const targetChased = room.state.innings === 2 && room.state.target !== null && score.runs >= room.state.target;

        if (room.state.innings === 1 && inningsEnded) {
          room.state.target = score.runs + 1;
          room.state.innings = 2;
          room.state.battingSide = battingSide === 'host' ? 'guest' : 'host';
          room.state.phase = 'innings_break';
          room.state.lastEventText = `Innings break! Target is ${room.state.target} runs.`;
        } else if (room.state.innings === 2 && (inningsEnded || targetChased)) {
          room.state.phase = 'finished';
          const chasingScore = score.runs;
          const defendingRuns = (room.state.target ?? 1) - 1;
          if (chasingScore > defendingRuns) {
            room.state.winner = battingSide;
          } else if (chasingScore < defendingRuns) {
            room.state.winner = battingSide === 'host' ? 'guest' : 'host';
          } else {
            room.state.winner = 'draw';
          }
        }

        broadcastRoom(room, 'match:outcome_synced', {
          runs,
          isWicket,
          isExtra,
          summary,
          shotType: payload.shotType,
          shotDirection: payload.shotDirection,
          state: room.state,
        });
        return;
      }

      if (type === 'match:resume_innings') {
        if (room.state.phase === 'innings_break') {
          room.state.phase = 'playing';
          broadcastRoom(room, 'room:updated', serializeRoom(room));
        }
        return;
      }

      if (type === 'chat:send') {
        const text = String(payload.text || '').trim().slice(0, 120);
        if (!text) return;
        broadcastRoom(room, 'chat:message', {
          sender: player.name,
          role: player.role,
          text,
          ts: Date.now(),
        });
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(session);
      clients.delete(clientId);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Cricket Champions 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
