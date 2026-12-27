import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine3D } from './game/engine3d';
import { NetworkManager } from './game/net';
import {
  CHARACTER_CATALOG,
  type AppScreen,
  type CharacterId,
  type GameMode,
  type GameResult,
  type HudSnapshot,
  type RoomMember,
  type RoomSnapshot,
} from './game/types';
import { StartMenu } from './components/StartMenu';
import { LobbyModal } from './components/LobbyModal';
import { GameHUD } from './components/GameHUD';
import { StatusModal } from './components/StatusModal';

const DEFAULT_HUD: HudSnapshot = {
  mode: 'coop',
  timeRemaining: 90,
  starCharge: 0,
  rubyCharge: 0,
  tealCharge: 0,
  treeAngleDeg: 0,
  tiltXDeg: 0,
  tiltZDeg: 0,
  intactOrnaments: 14,
  totalOrnaments: 14,
  junctionsLit: 0,
  totalJunctions: 5,
  score: 0,
  bestScore: 0,
  holdingCable: false,
  contextHint: null,
  contextAction: 'none',
  corkCooldown: 0,
  surgeActive: false,
  muted: false,
  playersCount: 1,
  transportLabel: null,
  lastCallout: null,
  activeQuest: null,
  questsCompleted: 0,
  totalQuests: 6,
  cameraPreset: 'firstPerson',
  withBot: false,
  characterId: 'ded_moroz',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine3D | null>(null);
  const netRef = useRef<NetworkManager | null>(null);

  const [screen, setScreen] = useState<AppScreen>('title');
  const [lobbyView, setLobbyView] = useState<'join' | 'room'>('join');
  const [mode, setMode] = useState<GameMode>('coop');
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return window.localStorage.getItem('elka_player_name') || 'Игрок';
    } catch {
      return 'Игрок';
    }
  });
  const [characterId, setCharacterId] = useState<CharacterId>(() => {
    try {
      const saved = window.localStorage.getItem('elka_character_id') as CharacterId | null;
      if (saved && CHARACTER_CATALOG.some((c) => c.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'ded_moroz';
  });
  const [withBotMode, setWithBotMode] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(DEFAULT_HUD);
  const [result, setResult] = useState<GameResult | null>(null);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [peerId, setPeerId] = useState<string | null>(null);
  const [netError, setNetError] = useState<string | null>(null);
  const [netBusy, setNetBusy] = useState(false);
  const [initialRoomCode, setInitialRoomCode] = useState('');
  const [initError, setInitError] = useState<string | null>(null);

  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;

  const modeRef = useRef(mode);
  modeRef.current = mode;

  const characterIdRef = useRef(characterId);
  characterIdRef.current = characterId;

  const withBotRef = useRef(withBotMode);
  withBotRef.current = withBotMode;

  const screenRef = useRef(screen);
  screenRef.current = screen;

  useEffect(() => {
    try {
      window.localStorage.setItem('elka_character_id', characterId);
    } catch {
      // ignore
    }
    engineRef.current?.setShowcaseCharacter(characterId);
  }, [characterId]);

  useEffect(() => {
    try {
      window.localStorage.setItem('elka_player_name', playerName);
    } catch {
      // ignore
    }
  }, [playerName]);

  useEffect(() => {
    const mapped = screen === 'lobby' ? 'title' : screen;
    document.body.dataset.state = mapped;
  }, [screen]);

  const makeSoloMembers = (name: string, charId: CharacterId): RoomMember[] => {
    const meta = CHARACTER_CATALOG.find((c) => c.id === charId) || CHARACTER_CATALOG[0];
    return [
      {
        id: 'local_p1',
        name: name || 'Игрок',
        color: meta.coatColor,
        team: 'ruby',
        characterId: charId,
        ready: true,
        isHost: true,
      },
    ];
  };

  const startLocalMatch = useCallback((useBot: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    setWithBotMode(useBot);
    setResult(null);
    setScreen('playing');
    const cid = characterIdRef.current;
    engine.startMatch({
      mode: modeRef.current,
      members: makeSoloMembers(playerNameRef.current.trim(), cid),
      localPlayerId: 'local_p1',
      isHost: true,
      withAiBuddy: useBot,
      characterId: cid,
      transportLabel: null,
    });
  }, []);

  const startSolo = useCallback(() => startLocalMatch(false), [startLocalMatch]);
  const startWithBot = useCallback(() => startLocalMatch(true), [startLocalMatch]);

  const handleRestart = useCallback(() => {
    const engine = engineRef.current;
    const net = netRef.current;
    const currentRoom = net?.getRoom() ?? null;
    if (!engine) return;
    (document.activeElement as HTMLElement | null)?.blur?.();

    if (currentRoom && net?.isHost()) {
      net.startMatch();
      return;
    }

    setResult(null);
    setScreen('playing');
    const cid = characterIdRef.current;
    engine.startMatch({
      mode: modeRef.current,
      members: makeSoloMembers(playerNameRef.current.trim(), cid),
      localPlayerId: 'local_p1',
      isHost: true,
      withAiBuddy: withBotRef.current,
      characterId: cid,
      transportLabel: null,
    });
  }, []);

  const handlePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (screenRef.current === 'playing') {
      engine.setPhase('paused');
      setScreen('paused');
    } else if (screenRef.current === 'paused') {
      engine.setPhase('playing');
      setScreen('playing');
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.toggleMute();
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCameraPreset();
  }, []);

  const handleReturnToMenu = useCallback(() => {
    engineRef.current?.setPhase('title');
    netRef.current?.leaveRoom();
    setRoom(null);
    setResult(null);
    setNetError(null);
    setScreen('title');
  }, []);

  const handleCreateRoom = useCallback(async () => {
    const net = netRef.current;
    if (!net) return;
    setNetError(null);
    setNetBusy(true);
    setLobbyView('room');
    try {
      await net.createRoom(playerNameRef.current.trim() || 'Игрок', modeRef.current);
      setScreen('lobby');
    } catch (err) {
      setNetError(err instanceof Error ? err.message : 'Не удалось создать комнату');
      setLobbyView('join');
      setScreen('lobby');
    } finally {
      setNetBusy(false);
    }
  }, []);

  const handleOpenJoin = useCallback(() => {
    setNetError(null);
    setLobbyView('join');
    setScreen('lobby');
  }, []);

  const handleJoinSubmit = useCallback(async (code: string) => {
    const net = netRef.current;
    if (!net) return;
    setNetError(null);
    setNetBusy(true);
    try {
      await net.joinRoom(code, playerNameRef.current.trim() || 'Игрок');
      setLobbyView('room');
    } catch (err) {
      setNetError(err instanceof Error ? err.message : 'Ошибка подключения');
    } finally {
      setNetBusy(false);
    }
  }, []);

  // Mount Three.js 3D engine & P2P network manager once in isolated div
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const net = new NetworkManager({
      onRoomUpdated: (updatedRoom, id) => {
        setRoom(updatedRoom);
        setPeerId(id);
        engineRef.current?.setTransportLabel(net.getPrimaryTransportLabel());
      },
      onMatchStarted: (startedRoom, _seed, matchMode) => {
        setRoom(startedRoom);
        setMode(matchMode);
        setResult(null);
        setScreen('playing');
        const engine = engineRef.current;
        if (engine) {
          const myId = net.getPeerId() || 'local_p1';
          engine.startMatch({
            mode: matchMode,
            members: startedRoom.members,
            localPlayerId: myId,
            isHost: startedRoom.hostId === myId,
            withAiBuddy: false,
            transportLabel: net.getPrimaryTransportLabel(),
          });
        }
      },
      onGameMessage: (fromId, payload) => {
        engineRef.current?.handleRemotePayload({ ...payload, fromId });
      },
      onError: (message) => {
        setNetError(message);
        setNetBusy(false);
      },
      onTransportChanged: () => {
        engineRef.current?.setTransportLabel(net.getPrimaryTransportLabel());
      },
    });
    netRef.current = net;

    let engine: GameEngine3D;
    try {
      engine = new GameEngine3D(mount, {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onGameOver: (res) => {
          setResult(res);
          setScreen('gameover');
        },
        onSyncSend: (payload) => net.broadcast(payload),
      });
      engineRef.current = engine;
    } catch (err) {
      setInitError(
        err instanceof Error
          ? `Не удалось запустить 3D графику (WebGL): ${err.message}`
          : 'Не удалось запустить 3D графику (WebGL) на этом устройстве.'
      );
      return () => {
        net.destroy();
        netRef.current = null;
      };
    }

    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setInitialRoomCode(roomParam.toUpperCase().slice(0, 6));
      setLobbyView('join');
      setScreen('lobby');
    } else if (params.get('autostart') === '1') {
      setScreen('playing');
      const cid = characterIdRef.current;
      engine.startMatch({
        mode: 'coop',
        members: makeSoloMembers(playerNameRef.current.trim(), cid),
        localPlayerId: 'local_p1',
        isHost: true,
        withAiBuddy: false,
        characterId: cid,
        transportLabel: null,
      });
    }

    return () => {
      engine.destroy();
      net.destroy();
      engineRef.current = null;
      netRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts (Enter/Space on Title, Esc/P Pause, M Mute, R Restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (screenRef.current === 'title' && !inInput && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startSolo();
        return;
      }

      if (inInput) return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screenRef.current === 'playing' || screenRef.current === 'paused') {
          e.preventDefault();
          handlePause();
        }
      } else if (e.code === 'KeyM') {
        handleToggleMute();
      } else if (e.code === 'KeyR' && (screenRef.current === 'playing' || screenRef.current === 'gameover')) {
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startSolo, handlePause, handleToggleMute, handleRestart]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#07120f]">
      {/* Isolated live 3D Three.js WebGL stage (never re-mounted on HUD updates) */}
      <div
        ref={mountRef}
        data-testid="game-canvas"
        className="absolute inset-0 w-full h-full"
      />

      {screen === 'title' && (
        <StartMenu
          mode={mode}
          onModeChange={setMode}
          characterId={characterId}
          onCharacterChange={(id) => {
            setCharacterId(id);
            engineRef.current?.setShowcaseCharacter(id);
          }}
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          bestScore={hud.bestScore}
          muted={hud.muted}
          onToggleMute={handleToggleMute}
          onStartSolo={startSolo}
          onStartWithBot={startWithBot}
          onCreateRoom={handleCreateRoom}
          onOpenJoin={handleOpenJoin}
        />
      )}

      {screen === 'lobby' && (
        <LobbyModal
          view={lobbyView}
          room={room}
          peerId={peerId}
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          error={netError}
          busy={netBusy}
          initialCode={initialRoomCode}
          onJoinSubmit={handleJoinSubmit}
          onChangeMode={(nextMode) => netRef.current?.setMode(nextMode)}
          onStartMatch={() => netRef.current?.startMatch()}
          onLeave={handleReturnToMenu}
        />
      )}

      {initError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#07120f] text-center">
          <div className="ornament-frame max-w-md rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#F2D594]">Ошибка запуска 3D</h2>
            <p className="text-sm text-[#D7CEBA]">{initError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="brass-btn px-5 py-2.5 rounded-lg font-bold text-sm"
            >
              Перезагрузить страницу
            </button>
          </div>
        </div>
      )}

      {(screen === 'playing' || screen === 'paused' || screen === 'gameover') && (
        <GameHUD
          hud={hud}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRestart={handleRestart}
          onCycleCamera={handleCycleCamera}
          onInteract={() => engineRef.current?.triggerInteract()}
          onFireCork={() => engineRef.current?.triggerCork()}
          onTurnLook={(d) => engineRef.current?.turnLook(d)}
          onTouchControl={(ctrl, active) => engineRef.current?.setTouchControl(ctrl, active)}
        />
      )}

      {screen === 'paused' && (
        <StatusModal
          kind="paused"
          onResume={() => {
            engineRef.current?.setPhase('playing');
            setScreen('playing');
          }}
          onRestart={handleRestart}
          onMenu={handleReturnToMenu}
        />
      )}

      {screen === 'gameover' && (
        <StatusModal
          kind="gameover"
          result={result}
          onRestart={handleRestart}
          onMenu={handleReturnToMenu}
        />
      )}
    </div>
  );
}
