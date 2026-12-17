import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Globe, Send, Users, Wifi, WifiOff } from 'lucide-react';
import { audioEngine } from '../audio/soundEngine';
import { TEAMS, getTeamById } from '../data/teams';
import {
  CricketViewport,
  type BallResolutionEvent,
  type CricketViewportHandle,
} from '../engine/CricketViewport';
import { getDeliveryDefaults } from '../engine/physics';
import type { BattingShotType, DeliveryType, UserSaveData } from '../types/game';
import { TeamFlag } from './TeamFlag';

interface MultiplayerScreenProps {
  saveData: UserSaveData;
  activeTeamId: string;
  onBack: () => void;
}

interface RoomPlayer {
  clientId: string;
  name: string;
  teamId: string;
  role: 'host' | 'guest';
  ready: boolean;
}

interface ServerMatchState {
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
  lastEventText: string;
  winner: 'host' | 'guest' | 'draw' | null;
}

interface MultiplayerRoomView {
  id: string;
  code: string;
  players: RoomPlayer[];
  state: ServerMatchState;
}

interface OpenRoomSummary {
  code: string;
  hostName: string;
  hostTeamId: string;
  oversLimit: number;
}

function formatOvers(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

export const MultiplayerScreen: React.FC<MultiplayerScreenProps> = ({
  saveData,
  activeTeamId,
  onBack,
}) => {
  const wsRef = useRef<WebSocket | null>(null);
  const viewportRef = useRef<CricketViewportHandle | null>(null);

  const [connState, setConnState] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [clientId, setClientId] = useState<string>('');
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [playerName, setPlayerName] = useState<string>(saveData.profileName);
  const [teamId, setTeamId] = useState<string>(activeTeamId);
  const [joinCode, setJoinCode] = useState<string>('');
  const [openRooms, setOpenRooms] = useState<OpenRoomSummary[]>([]);
  const [searchingQueue, setSearchingQueue] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const [room, setRoom] = useState<MultiplayerRoomView | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ sender: string; text: string }[]>([]);
  const [selectedShot, setSelectedShot] = useState<BattingShotType>('drive');
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryType>('good_length');
  const [aimX, setAimX] = useState(0);
  const [ballActive, setBallActive] = useState(false);

  const sendWs = (type: string, payload: Record<string, unknown> = {}) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
    }
  };

  const refreshOpenRooms = async () => {
    try {
      const res = await fetch('/api/multiplayer/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms: OpenRoomSummary[]; onlinePlayers: number };
        setOpenRooms(data.rooms);
        setOnlineCount(data.onlinePlayers);
      }
    } catch {
      // Ignore network poll error
    }
  };

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnState('connected');
      setErrorMsg('');
      sendWs('profile:update', { name: playerName, teamId });
      void refreshOpenRooms();
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as { type: string; payload: Record<string, unknown> };
        if (msg.type === 'session:welcome') {
          setClientId(String(msg.payload.clientId || ''));
          setOnlineCount(Number(msg.payload.onlineCount || 1));
        } else if (msg.type === 'room:updated') {
          setSearchingQueue(false);
          setErrorMsg('');
          setRoom(msg.payload as unknown as MultiplayerRoomView);
        } else if (msg.type === 'room:left') {
          setRoom(null);
          setChatMessages([]);
        } else if (msg.type === 'room:error') {
          setErrorMsg(String(msg.payload.message || 'Room error'));
        } else if (msg.type === 'matchmaking:waiting') {
          setSearchingQueue(true);
        } else if (msg.type === 'chat:message') {
          setChatMessages((prev) => [
            ...prev.slice(-24),
            { sender: String(msg.payload.sender), text: String(msg.payload.text) },
          ]);
        } else if (msg.type === 'match:delivery') {
          const d = msg.payload.delivery as {
            deliveryType: DeliveryType;
            pitchX: number;
            pitchZ: number;
            speedKph: number;
            swing: number;
            spin: number;
          };
          setBallActive(true);
          viewportRef.current?.launchDelivery({
            deliveryType: d.deliveryType,
            pitchX: d.pitchX,
            pitchZ: d.pitchZ,
            speedKph: d.speedKph,
            swing: d.swing,
            spin: d.spin,
            batterRating: 85,
            bowlerRating: 85,
            batPowerBonus: 0,
            batTimingBonus: 0,
            isAiBatting: false,
            difficulty: 'Pro',
            leftHandedBatter: false,
          });
        } else if (msg.type === 'match:outcome_synced') {
          const nextState = msg.payload.state as ServerMatchState;
          setBallActive(false);
          viewportRef.current?.resetBallState();
          setRoom((prev) => (prev ? { ...prev, state: nextState } : prev));
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      setConnState('disconnected');
    };

    return () => {
      ws.close();
    };
  }, []);

  const myPlayer = room?.players.find((p) => p.clientId === clientId);
  const opponent = room?.players.find((p) => p.clientId !== clientId);
  const isMyBatting = Boolean(room && myPlayer && room.state.battingSide === myPlayer.role);

  const handleBallResolvedInMp = (ev: BallResolutionEvent) => {
    // Only the batting client reports authoritative physics outcome to server for this delivery
    if (isMyBatting) {
      sendWs('match:ball_outcome', {
        runs: ev.runs,
        isWicket: ev.isWicket,
        isExtra: ev.isWide || ev.isNoBall,
        summary: `${ev.specificShot}: ${ev.isWicket ? 'WICKET!' : `${ev.runs} run(s)`}`,
        shotType: selectedShot,
        shotDirection: aimX,
      });
    }
  };

  // In-Match Synchronized 3D Screen
  if (room && room.state.phase !== 'lobby') {
    const batPlayer = room.players.find((p) => p.role === room.state.battingSide);
    const bowlPlayer = room.players.find((p) => p.role !== room.state.battingSide);
    const batTeamId = batPlayer?.teamId ?? 'pakistan';
    const bowlTeamId = bowlPlayer?.teamId ?? 'india';
    const batScore = room.state.scores[room.state.battingSide];

    return (
      <div className="relative w-full h-full bg-[#070d1a] overflow-hidden">
        <CricketViewport
          ref={viewportRef}
          mode="match"
          stadiumId={room.state.stadiumId}
          battingTeamId={batTeamId}
          bowlingTeamId={bowlTeamId}
          onBallResolved={handleBallResolvedInMp}
        />

        {/* Top Synchronized Scoreboard */}
        <div
          className="absolute top-3 left-3 right-3 z-20 p-3 rounded-xl border border-slate-700 flex flex-wrap items-center justify-between gap-3"
          style={{ backgroundColor: 'rgba(7, 13, 26, 0.92)' }}
        >
          <div className="flex items-center gap-3">
            <TeamFlag team={getTeamById(batTeamId)} size="md" />
            <div>
              <div className="font-display text-xl font-bold text-white uppercase">
                {batPlayer?.name} ({getTeamById(batTeamId).shortCode}):{' '}
                <span className="font-mono-tabular text-amber-400">
                  {batScore.runs}/{batScore.wickets}
                </span>{' '}
                <span className="font-mono-tabular text-xs text-slate-300">
                  ({formatOvers(batScore.balls)}/{room.state.oversLimit})
                </span>
              </div>
              <div className="text-xs text-sky-300">
                Room {room.code} · {room.state.lastEventText}
                {room.state.target !== null && ` · Target: ${room.state.target}`}
              </div>
            </div>
          </div>

          <button
            onClick={() => sendWs('room:leave')}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
          >
            Leave Match
          </button>
        </div>

        {/* Toss Overlay */}
        {room.state.phase === 'toss' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(7,13,26,0.85)' }}>
            <div className="w-full max-w-md p-6 rounded-2xl bg-[#0b1529] border border-slate-700 text-center space-y-4">
              <h3 className="font-display text-2xl font-bold text-white uppercase">Online Match Toss</h3>
              {room.state.tossWinner === myPlayer?.role ? (
                <>
                  <p className="text-sm text-amber-300">You won the toss! Choose:</p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => sendWs('match:toss_choice', { choice: 'bat' })}
                      className="py-3 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                    >
                      Bat First
                    </button>
                    <button
                      onClick={() => sendWs('match:toss_choice', { choice: 'bowl' })}
                      className="py-3 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm cursor-pointer"
                    >
                      Bowl First
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-300">Waiting for {opponent?.name} to choose Bat or Bowl...</p>
              )}
            </div>
          </div>
        )}

        {/* Innings Break / Finished Overlay */}
        {(room.state.phase === 'innings_break' || room.state.phase === 'finished') && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(7,13,26,0.86)' }}>
            <div className="w-full max-w-md p-6 rounded-2xl bg-[#0b1529] border border-slate-700 text-center space-y-4">
              <h3 className="font-display text-3xl font-bold text-amber-400 uppercase">
                {room.state.phase === 'innings_break' ? 'Innings Break' : 'Match Complete'}
              </h3>
              <p className="text-sm text-slate-200">{room.state.lastEventText}</p>
              {room.state.phase === 'finished' ? (
                <button
                  onClick={() => sendWs('room:leave')}
                  className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  Return to Lobby
                </button>
              ) : myPlayer?.role === 'host' ? (
                <button
                  onClick={() => sendWs('match:resume_innings')}
                  className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  Start 2nd Innings
                </button>
              ) : (
                <p className="text-xs text-slate-400">Waiting for host to start 2nd innings...</p>
              )}
            </div>
          </div>
        )}

        {/* Bottom Controls + Live Chat Strip */}
        {room.state.phase === 'playing' && (
          <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-end justify-between gap-3 pointer-events-none">
            {/* Live Chat Box */}
            <div
              className="pointer-events-auto w-72 rounded-xl border border-slate-700 p-2.5 hidden md:block"
              style={{ backgroundColor: 'rgba(7,13,26,0.9)' }}
            >
              <div className="h-20 overflow-y-auto text-[11px] space-y-1 mb-2">
                {chatMessages.map((m, idx) => (
                  <div key={idx}>
                    <span className="text-sky-400 font-semibold">{m.sender}: </span>
                    <span className="text-slate-200">{m.text}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && chatInput.trim()) {
                      sendWs('chat:send', { text: chatInput });
                      setChatInput('');
                    }
                  }}
                  placeholder="Chat..."
                  className="flex-1 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <button
                  onClick={() => {
                    if (chatInput.trim()) {
                      sendWs('chat:send', { text: chatInput });
                      setChatInput('');
                    }
                  }}
                  className="p-1.5 rounded bg-sky-500 text-slate-950 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Action Dock */}
            <div
              className="pointer-events-auto mx-auto px-4 py-3 rounded-xl border border-slate-700 flex flex-wrap items-center gap-2"
              style={{ backgroundColor: 'rgba(7,13,26,0.92)' }}
            >
              {isMyBatting ? (
                <>
                  {(['defensive', 'drive', 'pull_hook', 'sweep', 'lofted'] as BattingShotType[]).map((sh) => (
                    <button
                      key={sh}
                      onClick={() => setSelectedShot(sh)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                        selectedShot === sh ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {sh.replace('_', '/')}
                    </button>
                  ))}
                  <button
                    onClick={() => setAimX((a) => (a <= -0.5 ? 0.6 : a - 0.5))}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200 cursor-pointer"
                  >
                    Aim: {aimX < -0.2 ? 'Off' : aimX > 0.2 ? 'Leg' : 'Straight'}
                  </button>
                  <button
                    onClick={() => viewportRef.current?.triggerBatSwing(selectedShot, aimX, 0.6)}
                    className="px-5 py-2 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs uppercase cursor-pointer"
                  >
                    Swing Bat
                  </button>
                </>
              ) : (
                <>
                  {(['fast_straight', 'outswing', 'inswing', 'yorker', 'bouncer', 'leg_spin'] as DeliveryType[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setSelectedDelivery(d)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                        selectedDelivery === d ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {d.replace('_', ' ')}
                    </button>
                  ))}
                  <button
                    disabled={ballActive}
                    onClick={() => {
                      const def = getDeliveryDefaults(selectedDelivery);
                      sendWs('match:bowl', {
                        deliveryType: selectedDelivery,
                        pitchX: (Math.random() - 0.5) * 0.35,
                        pitchZ: def.defaultZ,
                        speedKph: def.speedKph,
                        swing: def.swing,
                        spin: def.spin,
                      });
                    }}
                    className="px-5 py-2 rounded-lg bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs uppercase cursor-pointer"
                  >
                    {ballActive ? 'Ball in Play' : 'Bowl Ball'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto bg-[#070d1a] p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <button
            onClick={() => {
              audioEngine.playMenuClick();
              onBack();
            }}
            className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-sky-400 text-sm font-medium text-white flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide flex items-center gap-2">
            <Globe className="w-7 h-7 text-sky-400" />
            Online Multiplayer
          </h2>
          <div className="flex items-center gap-2 text-xs font-semibold">
            {connState === 'connected' ? (
              <span className="text-emerald-400 flex items-center gap-1.5">
                <Wifi className="w-4 h-4" />
                Connected · {onlineCount} Online
              </span>
            ) : (
              <span className="text-red-400 flex items-center gap-1.5">
                <WifiOff className="w-4 h-4" />
                {connState}
              </span>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-600/20 border border-red-500/50 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {room ? (
          <div className="p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <div className="text-xs text-slate-400">Private Match Room Code</div>
                <div className="font-mono-tabular text-3xl font-bold text-amber-400 tracking-widest">
                  {room.code}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => sendWs('room:ready', { ready: !myPlayer?.ready })}
                  className={`px-5 py-2.5 rounded-xl font-bold text-xs uppercase cursor-pointer ${
                    myPlayer?.ready ? 'bg-emerald-500 text-slate-950' : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {myPlayer?.ready ? 'Ready!' : 'Mark Ready'}
                </button>
                <button
                  onClick={() => sendWs('room:leave')}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Leave Room
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {room.players.map((p) => (
                <div key={p.clientId} className="p-4 rounded-xl bg-slate-900/80 border border-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <TeamFlag team={getTeamById(p.teamId)} size="md" />
                    <div>
                      <div className="font-bold text-white text-sm">{p.name}</div>
                      <div className="text-xs text-slate-400 uppercase">{p.role}</div>
                    </div>
                  </div>
                  <span className={`text-xs font-bold ${p.ready ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {p.ready ? 'READY' : 'WAITING'}
                  </span>
                </div>
              ))}
              {room.players.length < 2 && (
                <div className="p-4 rounded-xl bg-slate-900/40 border border-dashed border-slate-700 flex items-center justify-center text-xs text-slate-400">
                  Share code <strong className="text-amber-400 mx-1">{room.code}</strong> with a friend to join
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {/* Profile & Matchmaking */}
            <div className="p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-4">
              <h3 className="font-display text-xl font-bold text-white uppercase">Online Identity & Quick Queue</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Display Name</label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    onBlur={() => sendWs('profile:update', { name: playerName, teamId })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Nation</label>
                  <select
                    value={teamId}
                    onChange={(e) => {
                      setTeamId(e.target.value);
                      sendWs('profile:update', { name: playerName, teamId: e.target.value });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                  >
                    {TEAMS.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {searchingQueue ? (
                <button
                  onClick={() => {
                    sendWs('matchmaking:leave');
                    setSearchingQueue(false);
                  }}
                  className="w-full py-3 rounded-xl bg-slate-800 border border-amber-400/60 text-amber-300 font-bold text-sm cursor-pointer"
                >
                  Searching for Opponent... (Click to Cancel)
                </button>
              ) : (
                <button
                  disabled={connState !== 'connected'}
                  onClick={() => sendWs('matchmaking:join', { name: playerName, teamId })}
                  className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-sm uppercase cursor-pointer"
                >
                  Find Online Match
                </button>
              )}

              <div className="pt-3 border-t border-slate-800 space-y-3">
                <button
                  disabled={connState !== 'connected'}
                  onClick={() => sendWs('room:create', { name: playerName, teamId, oversLimit: 5, stadiumId: 'karachi' })}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs uppercase cursor-pointer"
                >
                  Create Private 5-Over Room
                </button>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Enter Room Code"
                    maxLength={6}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white font-mono-tabular uppercase"
                  />
                  <button
                    disabled={connState !== 'connected' || joinCode.trim().length < 4}
                    onClick={() => sendWs('room:join', { code: joinCode, name: playerName, teamId })}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              </div>
            </div>

            {/* Open Rooms Browser */}
            <div className="p-6 rounded-2xl bg-[#0b1529] border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-white uppercase flex items-center gap-2">
                  <Users className="w-5 h-5 text-sky-400" />
                  Open Lobbies
                </h3>
                <button
                  onClick={() => void refreshOpenRooms()}
                  className="text-xs text-sky-400 hover:underline cursor-pointer"
                >
                  Refresh
                </button>
              </div>
              {openRooms.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-900/50 border border-slate-800 text-center text-xs text-slate-400">
                  No open lobbies right now. Create a private room or join the matchmaking queue to play with another connected player.
                </div>
              ) : (
                <div className="space-y-2">
                  {openRooms.map((r) => (
                    <div
                      key={r.code}
                      className="p-3 rounded-xl bg-slate-900/80 border border-slate-700 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <TeamFlag team={getTeamById(r.hostTeamId)} size="sm" />
                        <div>
                          <div className="text-xs font-bold text-white">{r.hostName}</div>
                          <div className="text-[11px] text-slate-400">
                            Code {r.code} · {r.oversLimit} Overs
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => sendWs('room:join', { code: r.code, name: playerName, teamId })}
                        className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
