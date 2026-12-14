import { useCallback, useEffect, useRef, useState } from 'react';
import { BuyMenu } from './components/BuyMenu';
import { CasesModal } from './components/CasesModal';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { HudCustomizer } from './components/HudCustomizer';
import { PauseModal } from './components/PauseModal';
import { ScoreboardModal } from './components/ScoreboardModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './engine/GameEngine';
import { loadHudLayout, saveHudLayout } from './game/hudLayout';
import { type ArmoryState, loadArmoryState, saveArmoryState } from './game/skins';
import type {
  BotDifficulty,
  ControlMode,
  HudLayoutConfig,
  LanLobbyState,
  LanNetworkInfo,
  LanRoomSummary,
  Language,
  MapId,
  MatchHudSnapshot,
  Team,
  WeaponId,
  WeaponSlot,
} from './game/types';
import { LanClient, fetchLanNetworkInfo, fetchLanRooms } from './network/lanClient';

function readViewport(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1280, height: 800 };
  return {
    width: window.innerWidth || 1280,
    height: window.innerHeight || 800,
  };
}

function detectTouchCapability(w: number, h: number): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    Math.max(w, h) <= 950 ||
    w < h
  );
}

function readRoomParam(): string {
  if (typeof window === 'undefined') return '';
  return (new URLSearchParams(window.location.search).get('room') || '').trim().toUpperCase();
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const lanClientRef = useRef<LanClient | null>(null);

  const [viewport, setViewport] = useState<{ width: number; height: number }>(readViewport);
  const [snapshot, setSnapshot] = useState<MatchHudSnapshot | null>(null);
  const [language, setLanguage] = useState<Language>('ru');
  const [selectedMapId, setSelectedMapId] = useState<MapId>('sandstorm');
  const [selectedTeam, setSelectedTeam] = useState<Team>('CT');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('normal');
  const [controlMode, setControlMode] = useState<ControlMode>('auto');
  const [hudLayout, setHudLayout] = useState<HudLayoutConfig>(loadHudLayout);
  const [armory, setArmory] = useState<ArmoryState>(loadArmoryState);

  const [buyOpen, setBuyOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [casesOpen, setCasesOpen] = useState(false);
  const [muted, setMuted] = useState(false);

  // LAN Multiplayer state
  const initialRoomCode = useRef<string>(readRoomParam());
  const autoJoinedRoomRef = useRef<boolean>(false);
  const [playMode, setPlayMode] = useState<'solo' | 'lan'>(() =>
    initialRoomCode.current ? 'lan' : 'solo'
  );
  const [callsign, setCallsign] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Operator';
    return window.sessionStorage.getItem('strikeops_callsign') || 'Operator';
  });
  const [lanConnected, setLanConnected] = useState(false);
  const [lanError, setLanError] = useState<string | null>(null);
  const [lanLobby, setLanLobby] = useState<LanLobbyState | null>(null);
  const [lanRooms, setLanRooms] = useState<LanRoomSummary[]>([]);
  const [lanInfo, setLanInfo] = useState<LanNetworkInfo | null>(null);
  const [localClientId, setLocalClientId] = useState<string>('');

  // Force horizontal widescreen stage even if mobile viewport is currently portrait
  const isPortraitRotated = viewport.height > viewport.width;
  const stageWidth = isPortraitRotated ? viewport.height : viewport.width;
  const stageHeight = isPortraitRotated ? viewport.width : viewport.height;
  const isTouchDevice = detectTouchCapability(viewport.width, viewport.height);
  const isTouchActive =
    controlMode === 'touch' || (controlMode === 'auto' && isTouchDevice);

  // Track viewport resize
  useEffect(() => {
    const onResize = () => setViewport(readViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Ensure WebGL engine matches rotated landscape container dimensions
  useEffect(() => {
    engineRef.current?.resizeToContainer();
  }, [stageWidth, stageHeight, isPortraitRotated]);

  useEffect(() => {
    engineRef.current?.setPointerLockEnabled(!isTouchActive && !isPortraitRotated);
  }, [isTouchActive, isPortraitRotated]);

  // Initialize Three.js WebGL GameEngine & LanClient once on mount
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (snap) => {
      setSnapshot(snap);
    });
    engine.setSensitivity(hudLayout.sensitivity);
    engine.setBotDifficulty(botDifficulty);
    engine.setEquippedSkins(armory.equipped);
    engine.setCreditRewardHandler((delta) => {
      setArmory((prev) => {
        const next: ArmoryState = { ...prev, credits: prev.credits + delta };
        saveArmoryState(next);
        return next;
      });
    });
    engine.setPointerLockEnabled(!isTouchActive && !isPortraitRotated);
    engineRef.current = engine;

    const client = new LanClient({
      onConnectionChange: (connected) => {
        setLanConnected(connected);
        setLocalClientId(client.getClientId());
        if (connected && initialRoomCode.current && !autoJoinedRoomRef.current) {
          autoJoinedRoomRef.current = true;
          client.joinRoom(initialRoomCode.current, callsign, armory.equipped);
        }
      },
      onLobbyState: (lobby) => {
        setLanError(null);
        setLanLobby(lobby);
        setLocalClientId(client.getClientId());
        if (lobby?.mapId) {
          setSelectedMapId(lobby.mapId);
          engine.setPreviewMap(lobby.mapId);
        }
      },
      onMatchSnapshot: (lanSnap) => {
        engine.applyLanSnapshot(lanSnap, client.getClientId());
      },
      onShotFx: (fx) => {
        engine.applyLanShotFx(fx);
      },
      onRoundEnd: (winner) => {
        engine.applyLanRoundEnd(winner);
      },
      onError: (msg) => {
        setLanError(msg);
      },
    });
    lanClientRef.current = client;
    engine.setLanClient(client);
    setLocalClientId(client.getClientId());

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.initMatch('CT', true);
    }

    return () => {
      client.disconnect();
      engine.dispose();
      engineRef.current = null;
      lanClientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync botDifficulty & equipped skins into GameEngine and LAN client
  useEffect(() => {
    engineRef.current?.setBotDifficulty(botDifficulty);
  }, [botDifficulty]);

  const handleUpdateArmory = useCallback((next: ArmoryState) => {
    setArmory(next);
    saveArmoryState(next);
    engineRef.current?.setEquippedSkins(next.equipped);
    lanClientRef.current?.sendEquippedSkins(next.equipped);
  }, []);

  // Connect WebSocket & poll LAN discovery when LAN mode is selected
  useEffect(() => {
    if (playMode !== 'lan') return;
    lanClientRef.current?.connect(callsign, armory.equipped);

    let cancelled = false;
    const refresh = async () => {
      try {
        const [info, rooms] = await Promise.all([fetchLanNetworkInfo(), fetchLanRooms()]);
        if (!cancelled) {
          setLanInfo(info);
          setLanRooms(rooms);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [playMode, callsign, armory.equipped]);

  const handleChangeCallsign = useCallback((name: string) => {
    setCallsign(name);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('strikeops_callsign', name);
    }
  }, []);

  const handleSelectMap = useCallback((mapId: MapId) => {
    setSelectedMapId(mapId);
    engineRef.current?.setPreviewMap(mapId);
  }, []);

  const handleStartMatch = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (isTouchActive && typeof window !== 'undefined' && window.screen) {
      const orient = window.screen.orientation as { lock?: (o: string) => Promise<void> } | undefined;
      orient?.lock?.('landscape')?.catch(() => {});
    }
    setBuyOpen(false);
    setScoreboardOpen(false);
    setCustomizerOpen(false);
    setCasesOpen(false);
    engine.setBotDifficulty(botDifficulty);
    engine.setEquippedSkins(armory.equipped);
    engine.initMatch(selectedTeam, true, selectedMapId);
    if (!isTouchActive && !isPortraitRotated) {
      engine.requestPointerLock();
    }
  }, [selectedTeam, selectedMapId, botDifficulty, armory.equipped, isTouchActive, isPortraitRotated]);

  const handleReturnToTitle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setBuyOpen(false);
    setScoreboardOpen(false);
    setCustomizerOpen(false);
    if (snapshot?.isLanMode) {
      lanClientRef.current?.leaveRoom();
      setLanLobby(null);
      engine.exitLanMatch();
    } else {
      engine.initMatch(selectedTeam, false, selectedMapId);
    }
  }, [selectedTeam, selectedMapId, snapshot?.isLanMode]);

  const handleTogglePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || !snapshot) return;
    if (snapshot.screen === 'playing') {
      setBuyOpen(false);
      setScoreboardOpen(false);
      engine.setScreen('paused');
    } else if (snapshot.screen === 'paused') {
      setCustomizerOpen(false);
      engine.setScreen('playing');
    }
  }, [snapshot]);

  const handleToggleMute = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !engine.isMuted();
    engine.setMuted(next);
    setMuted(next);
  }, []);

  // Global keyboard shortcuts (Buy [B], Pause [P/Esc], Mute [M], Scoreboard [Tab])
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!snapshot) return;

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (casesOpen) {
          setCasesOpen(false);
          return;
        }
        if (customizerOpen) {
          setCustomizerOpen(false);
          return;
        }
        if (buyOpen) {
          setBuyOpen(false);
          return;
        }
        if (scoreboardOpen) {
          setScoreboardOpen(false);
          return;
        }
        if (snapshot.screen === 'playing' || snapshot.screen === 'paused') {
          e.preventDefault();
          handleTogglePause();
        }
      } else if (e.code === 'KeyB' && snapshot.screen === 'playing') {
        e.preventDefault();
        if (buyOpen) {
          setBuyOpen(false);
        } else if (snapshot.player.alive && snapshot.buyTimeLeft > 0 && snapshot.player.inBuyZone) {
          if (document.pointerLockElement) document.exitPointerLock?.();
          setBuyOpen(true);
        }
      } else if (e.code === 'Tab' && snapshot.screen === 'playing') {
        e.preventDefault();
        setScoreboardOpen(true);
      } else if (e.code === 'KeyM' && snapshot.screen === 'playing') {
        handleToggleMute();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        setScoreboardOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [snapshot, buyOpen, scoreboardOpen, customizerOpen, casesOpen, handleTogglePause, handleToggleMute]);

  const handleUpdateLayout = (next: HudLayoutConfig) => {
    setHudLayout(next);
    saveHudLayout(next);
    engineRef.current?.setSensitivity(next.sensitivity);
  };

  const handleBuyItem = (item: WeaponId | 'armor' | 'kit') => {
    engineRef.current?.buyItemForPlayer(item);
  };

  const handleSelectSlot = (slot: WeaponSlot | 'c4') => {
    engineRef.current?.selectSlot(slot);
  };

  const screen = snapshot?.screen ?? 'title';
  const isLanHost = Boolean(lanLobby && lanLobby.hostId === localClientId);

  const stageStyle: React.CSSProperties = isPortraitRotated
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        width: `${stageWidth}px`,
        height: `${stageHeight}px`,
        transform: `translateX(${viewport.width}px) rotate(90deg)`,
        transformOrigin: '0 0',
        overflow: 'hidden',
      }
    : {
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      };

  return (
    <div className="relative w-full h-full overflow-hidden bg-stone-950">
      <div style={stageStyle} data-landscape-stage="true">
        {/* Isolated WebGL mount container */}
        <div
          ref={mountRef}
          data-testid="game-canvas-mount"
          className="fixed inset-0 w-full h-full"
        />

        {screen === 'title' && (
          <TitleScreen
            language={language}
            onChangeLanguage={setLanguage}
            selectedMapId={selectedMapId}
            onSelectMap={handleSelectMap}
            selectedTeam={selectedTeam}
            onSelectTeam={setSelectedTeam}
            botDifficulty={botDifficulty}
            onChangeBotDifficulty={setBotDifficulty}
            credits={armory.credits}
            onOpenCases={() => setCasesOpen(true)}
            casesOpen={casesOpen}
            controlMode={controlMode}
            onSelectControlMode={setControlMode}
            onStart={handleStartMatch}
            isTouchDevice={isTouchDevice}
            stageHeight={stageHeight}
            playMode={playMode}
            onChangePlayMode={(m) => {
              setLanError(null);
              setPlayMode(m);
            }}
            callsign={callsign}
            onChangeCallsign={handleChangeCallsign}
            lanConnected={lanConnected}
            lanError={lanError}
            lanLobby={lanLobby}
            lanRooms={lanRooms}
            lanInfo={lanInfo}
            localClientId={localClientId}
            initialJoinCode={initialRoomCode.current}
            onCreateLanRoom={() => {
              setLanError(null);
              lanClientRef.current?.createRoom(
                callsign,
                selectedTeam,
                true,
                botDifficulty,
                armory.equipped,
                selectedMapId
              );
            }}
            onJoinLanRoom={(code) => {
              setLanError(null);
              lanClientRef.current?.joinRoom(code, callsign, armory.equipped);
            }}
            onLeaveLanRoom={() => {
              lanClientRef.current?.leaveRoom();
              setLanLobby(null);
            }}
            onSwitchLanTeam={(team) => lanClientRef.current?.switchTeam(team)}
            onToggleFillBots={(fill) => lanClientRef.current?.setFillBots(fill)}
            onChangeLanBotDifficulty={(diff) => lanClientRef.current?.setBotDifficulty(diff)}
            onChangeLanMap={(mapId) => lanClientRef.current?.setMap(mapId)}
            onStartLanMatch={() => {
              setLanError(null);
              lanClientRef.current?.startMatch();
            }}
          />
        )}

        {screen === 'playing' && snapshot && (
          <>
            <GameHud
              snapshot={snapshot}
              language={language}
              muted={muted}
              isTouchActive={isTouchActive}
              onOpenBuy={() => {
                if (document.pointerLockElement) document.exitPointerLock?.();
                setBuyOpen(true);
              }}
              onTogglePause={handleTogglePause}
              onToggleMute={handleToggleMute}
              onOpenScoreboard={() => setScoreboardOpen((v) => !v)}
              onSelectSlot={handleSelectSlot}
              onCycleSpectator={() => engineRef.current?.cycleSpectator()}
            />

            {isTouchActive && !buyOpen && !scoreboardOpen && (
              <TouchControls
                layout={hudLayout}
                snapshot={snapshot}
                language={language}
                isRotatedLandscape={isPortraitRotated}
                portraitViewportWidth={viewport.width}
                onMove={(nx, ny) => engineRef.current?.setTouchMove(nx, ny)}
                onLookDelta={(dx, dy) => engineRef.current?.addTouchLookDelta(dx, dy)}
                onAction={(act, active) => engineRef.current?.setTouchAction(act, active)}
                onOpenBuy={() => setBuyOpen(true)}
                onCycleSpectator={() => engineRef.current?.cycleSpectator()}
              />
            )}

            {buyOpen && (
              <BuyMenu
                snapshot={snapshot}
                language={language}
                onBuy={handleBuyItem}
                onClose={() => {
                  setBuyOpen(false);
                  if (!isTouchActive && !isPortraitRotated) {
                    engineRef.current?.requestPointerLock();
                  }
                }}
              />
            )}

            {scoreboardOpen && (
              <ScoreboardModal
                snapshot={snapshot}
                language={language}
                onClose={() => setScoreboardOpen(false)}
              />
            )}
          </>
        )}

        {screen === 'paused' && !customizerOpen && (
          <PauseModal
            language={language}
            controlMode={controlMode}
            layout={hudLayout}
            onChangeControlMode={setControlMode}
            onChangeSensitivity={(val) =>
              handleUpdateLayout({ ...hudLayout, sensitivity: val })
            }
            onResume={() => engineRef.current?.setScreen('playing')}
            onOpenCustomizer={() => setCustomizerOpen(true)}
            onRestart={() => {
              if (snapshot?.isLanMode) {
                lanClientRef.current?.startMatch();
                engineRef.current?.setScreen('playing');
              } else {
                handleStartMatch();
              }
            }}
            onReturnTitle={handleReturnToTitle}
            canRestart={!snapshot?.isLanMode || isLanHost}
          />
        )}

        {customizerOpen && (
          <HudCustomizer
            layout={hudLayout}
            language={language}
            isRotatedLandscape={isPortraitRotated}
            stageWidth={stageWidth}
            stageHeight={stageHeight}
            onChange={handleUpdateLayout}
            onClose={() => setCustomizerOpen(false)}
          />
        )}

        {screen === 'gameover' && snapshot && (
          <GameOverModal
            snapshot={snapshot}
            language={language}
            credits={armory.credits}
            onOpenCases={() => setCasesOpen(true)}
            onPlayAgain={() => {
              if (snapshot.isLanMode) {
                lanClientRef.current?.startMatch();
              } else {
                handleStartMatch();
              }
            }}
            onReturnTitle={handleReturnToTitle}
            canPlayAgain={!snapshot.isLanMode || isLanHost}
          />
        )}

        {casesOpen && (
          <CasesModal
            language={language}
            armory={armory}
            onUpdateArmory={handleUpdateArmory}
            onClose={() => setCasesOpen(false)}
            onTickSound={() => engineRef.current?.playCaseTick()}
            onWinSound={() => engineRef.current?.playCaseWin()}
          />
        )}
      </div>
    </div>
  );
}
