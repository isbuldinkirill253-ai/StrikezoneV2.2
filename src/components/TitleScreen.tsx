import React, { useEffect, useState } from 'react';
import { TRANSLATIONS } from '../game/i18n';
import { MAP_LIST, type TacticalMapDef, getMapDef } from '../game/mapData';
import type {
  BotDifficulty,
  ControlMode,
  LanLobbyState,
  LanNetworkInfo,
  LanRoomSummary,
  Language,
  MapId,
  Team,
} from '../game/types';

interface TitleScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  selectedMapId: MapId;
  onSelectMap: (mapId: MapId) => void;
  selectedTeam: Team;
  onSelectTeam: (team: Team) => void;
  botDifficulty: BotDifficulty;
  onChangeBotDifficulty: (diff: BotDifficulty) => void;
  credits: number;
  onOpenCases: () => void;
  casesOpen?: boolean;
  controlMode: ControlMode;
  onSelectControlMode: (mode: ControlMode) => void;
  onStart: () => void;
  isTouchDevice: boolean;
  stageHeight: number;
  // LAN props
  playMode: 'solo' | 'lan';
  onChangePlayMode: (mode: 'solo' | 'lan') => void;
  callsign: string;
  onChangeCallsign: (name: string) => void;
  lanConnected: boolean;
  lanError: string | null;
  lanLobby: LanLobbyState | null;
  lanRooms: LanRoomSummary[];
  lanInfo: LanNetworkInfo | null;
  localClientId: string;
  initialJoinCode?: string;
  onCreateLanRoom: () => void;
  onJoinLanRoom: (code: string) => void;
  onLeaveLanRoom: () => void;
  onSwitchLanTeam: (team?: Team) => void;
  onToggleFillBots: (fill: boolean) => void;
  onChangeLanBotDifficulty: (diff: BotDifficulty) => void;
  onChangeLanMap: (mapId: MapId) => void;
  onStartLanMatch: () => void;
}

const MapBlueprintSvg: React.FC<{ map: TacticalMapDef; active: boolean; compact?: boolean }> = ({
  map,
  active,
  compact = false,
}) => {
  const minX = map.bounds.minX - 2;
  const maxX = map.bounds.maxX + 2;
  const minZ = map.bounds.minZ - 2;
  const maxZ = map.bounds.maxZ + 2;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const toX = (x: number) => ((x - minX) / spanX) * 100;
  const toY = (z: number) => ((z - minZ) / spanZ) * 70;

  return (
    <svg
      viewBox="0 0 100 70"
      className={`w-full block rounded-xs border border-white/10 ${
        compact ? 'h-10' : 'h-14'
      }`}
      aria-hidden="true"
    >
      <rect
        x="0"
        y="0"
        width="100"
        height="70"
        fill={map.id === 'arctic' ? '#0e1722' : map.id === 'depot' ? '#10151e' : '#161412'}
      />
      {map.boxes.map((b) => (
        <rect
          key={b.id}
          x={toX(b.x - b.w * 0.5)}
          y={toY(b.z - b.d * 0.5)}
          width={Math.max(1.4, (b.w / spanX) * 100)}
          height={Math.max(1.4, (b.d / spanZ) * 70)}
          fill={
            b.material === 'wood'
              ? '#855c33'
              : b.material === 'metal'
              ? '#4b5563'
              : b.material === 'sandstone'
              ? '#6e5c47'
              : '#3b485b'
          }
          opacity={active ? 0.95 : 0.72}
        />
      ))}
      <circle cx={toX(map.bombsites.A.x)} cy={toY(map.bombsites.A.z)} r="3.2" fill={map.accentHex} />
      <text
        x={toX(map.bombsites.A.x)}
        y={toY(map.bombsites.A.z)}
        fill="#090d14"
        fontSize="5"
        fontWeight="900"
        textAnchor="middle"
        dominantBaseline="central"
      >
        A
      </text>
      <circle cx={toX(map.bombsites.B.x)} cy={toY(map.bombsites.B.z)} r="3.2" fill={map.accentHex} />
      <text
        x={toX(map.bombsites.B.x)}
        y={toY(map.bombsites.B.z)}
        fill="#090d14"
        fontSize="5"
        fontWeight="900"
        textAnchor="middle"
        dominantBaseline="central"
      >
        B
      </text>
    </svg>
  );
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  language,
  onChangeLanguage,
  selectedMapId,
  onSelectMap,
  selectedTeam,
  onSelectTeam,
  botDifficulty,
  onChangeBotDifficulty,
  credits,
  onOpenCases,
  casesOpen = false,
  controlMode,
  onSelectControlMode,
  onStart,
  isTouchDevice,
  stageHeight,
  playMode,
  onChangePlayMode,
  callsign,
  onChangeCallsign,
  lanConnected,
  lanError,
  lanLobby,
  lanRooms,
  lanInfo,
  localClientId,
  initialJoinCode = '',
  onCreateLanRoom,
  onJoinLanRoom,
  onLeaveLanRoom,
  onSwitchLanTeam,
  onToggleFillBots,
  onChangeLanBotDifficulty,
  onChangeLanMap,
  onStartLanMatch,
}) => {
  const t = TRANSLATIONS[language];
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialJoinCode) setJoinCode(initialJoinCode);
  }, [initialJoinCode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (playMode !== 'solo' || casesOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart, playMode, casesOpen]);

  const showTouchHint = controlMode === 'touch' || (controlMode === 'auto' && isTouchDevice);
  const compact = stageHeight < 540;

  const isHost = lanLobby ? lanLobby.hostId === localClientId : false;
  const inviteBase =
    lanInfo && lanInfo.lanUrls.length > 0
      ? lanInfo.lanUrls[0]
      : typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:3000';
  const inviteUrl = lanLobby ? `${inviteBase}/?room=${lanLobby.code}` : '';

  const activePreviewMap = getMapDef(lanLobby?.mapId ?? selectedMapId);

  const handleCopyInvite = () => {
    if (!inviteUrl) return;
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className={`fixed inset-0 z-20 flex flex-col justify-between pointer-events-none ${
        compact ? 'p-2' : 'p-4 sm:p-7 lg:p-9'
      }`}
    >
      {/* Top Bar: Brand Header Left + Armory/Language Right */}
      <div className="flex items-center justify-between gap-2 pointer-events-auto">
        <div className="flex items-center gap-2.5 bg-[#0a0e15]/88 border border-white/15 rounded px-3 py-1.5 shadow-lg">
          <svg
            viewBox="0 0 44 44"
            className={compact ? 'w-6 h-6 shrink-0' : 'w-8 h-8 shrink-0'}
            aria-hidden="true"
          >
            <polygon
              points="22,2 40,12 40,32 22,42 4,32 4,12"
              fill="#151b24"
              stroke={activePreviewMap.accentHex}
              strokeWidth="2.4"
            />
            <circle cx="22" cy="22" r="8.5" fill="none" stroke={activePreviewMap.accentHex} strokeWidth="2" />
            <line x1="22" y1="7" x2="22" y2="15" stroke="#f8fafc" strokeWidth="2.2" />
            <line x1="22" y1="29" x2="22" y2="37" stroke="#f8fafc" strokeWidth="2.2" />
            <line x1="7" y1="22" x2="15" y2="22" stroke="#f8fafc" strokeWidth="2.2" />
            <line x1="29" y1="22" x2="37" y2="22" stroke="#f8fafc" strokeWidth="2.2" />
            <circle cx="22" cy="22" r="2.2" fill={activePreviewMap.accentHex} />
          </svg>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span
                className={`font-display font-extrabold tracking-wide text-white leading-none ${
                  compact ? 'text-lg' : 'text-2xl'
                }`}
              >
                {t.title}
              </span>
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-xs border border-white/15 bg-[#141b25]"
                style={{ color: activePreviewMap.accentHex }}
              >
                {language === 'ru' ? activePreviewMap.nameRu : activePreviewMap.nameEn}
              </span>
            </div>
            {!compact && (
              <p className="text-stone-400 text-[11px] leading-tight mt-0.5 truncate max-w-[340px]">
                {language === 'ru' ? activePreviewMap.subtitleRu : activePreviewMap.subtitleEn}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="open-cases-btn"
            onClick={onOpenCases}
            className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#0c1118]/92 hover:bg-[#17202e] border border-amber-400/55 text-xs font-bold text-white cursor-pointer whitespace-nowrap shadow-lg"
          >
            <span className="text-amber-300">{t.casesBtn}</span>
            <span className="font-mono-tabular px-1.5 py-0.5 rounded-xs bg-amber-500/20 text-amber-300 text-[11px]">
              {credits} Cr
            </span>
          </button>

          <div className="flex items-center gap-1 p-0.5 rounded bg-[#0c1118]/90 border border-white/15">
            <button
              type="button"
              onClick={() => onChangeLanguage('ru')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                language === 'ru' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
              }`}
            >
              RU
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                language === 'en' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Left Operations Lobby Panel leaving 3D live map flyover open on center/right */}
      <div
        style={{ maxHeight: Math.max(240, stageHeight - (compact ? 64 : 112)) }}
        className={`w-full bg-[#0b1017]/92 border border-white/15 rounded-lg shadow-2xl pointer-events-auto overflow-y-auto ${
          compact ? 'max-w-[540px] p-2.5 space-y-2' : 'max-w-[500px] p-4 sm:p-5 space-y-3.5'
        }`}
      >
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#131923] rounded border border-white/10">
          <button
            type="button"
            data-testid="mode-solo-btn"
            onClick={() => onChangePlayMode('solo')}
            className={`py-1.5 text-xs font-bold rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
              playMode === 'solo'
                ? 'bg-amber-500 text-stone-950'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            {t.modeSolo}
          </button>
          <button
            type="button"
            data-testid="mode-lan-btn"
            onClick={() => onChangePlayMode('lan')}
            className={`py-1.5 text-xs font-bold rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
              playMode === 'lan'
                ? 'bg-sky-500 text-stone-950'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            {t.modeLan}
          </button>
        </div>

        {/* Map Selector Grid (visible in Solo and pre-room LAN) */}
        {(playMode === 'solo' || !lanLobby) && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {t.selectMapLabel}
              </span>
              <span
                className="text-[10px] font-semibold"
                style={{ color: activePreviewMap.accentHex }}
              >
                {language === 'ru' ? activePreviewMap.tagRu : activePreviewMap.tagEn}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {MAP_LIST.map((m) => {
                const active = selectedMapId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`map-card-${m.id}`}
                    onClick={() => onSelectMap(m.id)}
                    className={`rounded border text-left transition-all cursor-pointer ${
                      compact ? 'p-1.5' : 'p-2'
                    } ${
                      active
                        ? 'bg-[#17202e] text-white shadow-md'
                        : 'bg-[#111720] border-white/10 text-stone-300 hover:border-white/30'
                    }`}
                    style={{
                      borderColor: active ? m.accentHex : undefined,
                    }}
                  >
                    <MapBlueprintSvg map={m} active={active} compact={compact} />
                    <div className={`font-display font-bold truncate ${compact ? 'text-xs mt-1' : 'text-sm mt-1.5'}`}>
                      {language === 'ru' ? m.nameRu : m.nameEn}
                    </div>
                    {!compact && (
                      <div className="text-[10px] text-stone-400 truncate">
                        {language === 'ru' ? m.tagRu : m.tagEn}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {playMode === 'solo' ? (
          <>
            {/* Faction Cards */}
            <div>
              {!compact && (
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                  {t.chooseSide}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSelectTeam('CT')}
                  className={`relative rounded border text-left transition-colors cursor-pointer overflow-hidden ${
                    compact ? 'px-2.5 py-1.5 flex items-baseline justify-between gap-1' : 'px-3.5 py-2.5'
                  } ${
                    selectedTeam === 'CT'
                      ? 'bg-sky-950/90 border-sky-400 text-white'
                      : 'bg-[#131923] border-white/10 text-stone-300 hover:border-white/25'
                  }`}
                >
                  <div className={`font-display font-extrabold leading-tight ${compact ? 'text-sm' : 'text-xl text-sky-300'}`}>
                    {t.ctShort}
                  </div>
                  <div className="text-[11px] text-stone-200 truncate">{t.ctName}</div>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTeam('T')}
                  className={`relative rounded border text-left transition-colors cursor-pointer overflow-hidden ${
                    compact ? 'px-2.5 py-1.5 flex items-baseline justify-between gap-1' : 'px-3.5 py-2.5'
                  } ${
                    selectedTeam === 'T'
                      ? 'bg-amber-950/85 border-amber-400 text-white'
                      : 'bg-[#131923] border-white/10 text-stone-300 hover:border-white/25'
                  }`}
                >
                  <div className={`font-display font-extrabold leading-tight ${compact ? 'text-sm' : 'text-xl text-amber-300'}`}>
                    {t.tShort}
                  </div>
                  <div className="text-[11px] text-stone-200 truncate">{t.tName}</div>
                </button>
              </div>
            </div>

            {/* Difficulty & Control Mode */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="text-[10px] font-semibold text-stone-400 mb-0.5">{t.botDifficultyLabel}</div>
                <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-[#131923] rounded border border-white/10">
                  {(['easy', 'normal', 'hard'] as const).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      data-testid={`bot-diff-${diff}`}
                      onClick={() => onChangeBotDifficulty(diff)}
                      className={`px-1 py-1 text-[11px] font-semibold rounded-xs transition-colors cursor-pointer whitespace-nowrap truncate ${
                        botDifficulty === diff
                          ? 'bg-emerald-400 text-stone-950'
                          : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {diff === 'easy' ? t.diffEasy : diff === 'normal' ? t.diffNormal : t.diffHard}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-semibold text-stone-400 mb-0.5">{t.controlScheme}</div>
                <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-[#131923] rounded border border-white/10">
                  {(['auto', 'touch', 'desktop'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onSelectControlMode(mode)}
                      className={`px-1 py-1 text-[11px] font-semibold rounded-xs transition-colors cursor-pointer whitespace-nowrap truncate ${
                        controlMode === mode
                          ? 'bg-stone-200 text-stone-950'
                          : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {mode === 'auto' ? t.modeAuto : mode === 'touch' ? t.modeTouch : t.modeDesktop}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Primary Deploy CTA */}
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className={`w-full px-6 rounded bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-display font-extrabold tracking-wider uppercase transition-colors cursor-pointer shadow-lg ${
                compact ? 'py-1.5 text-lg' : 'py-3 text-2xl'
              }`}
            >
              {t.startMatch}
            </button>
          </>
        ) : !lanLobby ? (
          <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
            <div className="grid grid-cols-2 gap-2 items-end">
              <div>
                <label className="block text-[10px] font-semibold text-stone-400 mb-0.5">
                  {t.callsignLabel}
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={callsign}
                  onChange={(e) => onChangeCallsign(e.target.value)}
                  className={`w-full px-2.5 rounded bg-[#131923] border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400 ${
                    compact ? 'py-1' : 'py-1.5'
                  }`}
                />
              </div>
              <button
                type="button"
                data-testid="lan-create-btn"
                disabled={!lanConnected}
                onClick={onCreateLanRoom}
                className={`w-full px-3 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-stone-950 font-display font-extrabold cursor-pointer whitespace-nowrap ${
                  compact ? 'py-1 text-base' : 'py-1.5 text-lg'
                }`}
              >
                {t.createRoom}
              </button>
            </div>

            {!lanConnected && (
              <div className="text-xs text-amber-300">{t.connectingLan}</div>
            )}
            {lanError && (
              <div className="text-xs text-red-400 bg-red-950/60 border border-red-500/40 rounded px-2.5 py-1">
                {lanError}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                placeholder={t.roomCodePlaceholder}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                data-testid="lan-code-input"
                className={`flex-1 min-w-0 px-3 rounded bg-[#131923] border border-white/15 text-sm font-mono-tabular uppercase tracking-widest text-white focus:outline-none focus:border-sky-400 ${
                  compact ? 'py-1' : 'py-1.5'
                }`}
              />
              <button
                type="button"
                data-testid="lan-join-btn"
                disabled={!lanConnected || joinCode.trim().length < 2}
                onClick={() => onJoinLanRoom(joinCode)}
                className={`px-4 rounded bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-stone-950 text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                  compact ? 'py-1' : 'py-1.5'
                }`}
              >
                {t.joinBtn}
              </button>
            </div>

            <div>
              <div className="text-[10px] font-semibold text-stone-400 mb-1">
                {t.activeLanRooms}
              </div>
              {lanRooms.length === 0 ? (
                <div className="text-xs text-stone-500 py-1.5 px-2.5 rounded bg-[#10151e] border border-white/8">
                  {t.noRoomsFound}
                </div>
              ) : (
                <div className={`space-y-1 overflow-y-auto ${compact ? 'max-h-16' : 'max-h-24'}`}>
                  {lanRooms.map((r) => {
                    const rmMap = getMapDef(r.mapId);
                    return (
                      <button
                        key={r.code}
                        type="button"
                        onClick={() => onJoinLanRoom(r.code)}
                        className="w-full flex items-center justify-between px-3 py-1.5 rounded bg-[#131923] hover:bg-[#1c2432] border border-white/12 text-left cursor-pointer"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-mono-tabular font-bold text-sky-400 text-xs">
                            {r.code}
                          </span>
                          <span className="text-xs text-white font-medium truncate">
                            {r.hostName}
                          </span>
                          <span
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-xs bg-[#0b1017] border border-white/10"
                            style={{ color: rmMap.accentHex }}
                          >
                            {language === 'ru' ? rmMap.nameRu : rmMap.nameEn}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono-tabular text-stone-300 shrink-0">
                          {r.humanCount}/{r.maxHumans} {t.playersOnline}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className={compact ? 'space-y-2' : 'space-y-2.5'} data-testid="lan-lobby-panel">
            {/* Room Code & Share Link */}
            <div className="flex items-center justify-between gap-2 bg-[#131923] border border-sky-400/35 rounded p-2">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-[10px] font-semibold text-stone-400 shrink-0">{t.roomCodeLabel}:</span>
                <span
                  data-testid="lan-room-code"
                  className={`font-mono-tabular font-extrabold text-sky-400 tracking-widest leading-none ${
                    compact ? 'text-base' : 'text-xl'
                  }`}
                >
                  {lanLobby.code}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="px-2.5 py-1 rounded-xs bg-sky-950/90 hover:bg-sky-900 border border-sky-400/40 text-sky-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                {copied ? t.copiedLabel : t.copyInviteLink}
              </button>
            </div>
            {!compact && (
              <div className="text-[10px] font-mono-tabular text-stone-400 truncate px-1">
                {inviteUrl}
              </div>
            )}

            {/* Lobby Map Selector (Host can switch live; guests see current map) */}
            <div>
              <div className="text-[10px] font-semibold text-stone-400 mb-1">{t.selectMapLabel}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {MAP_LIST.map((m) => {
                  const active = (lanLobby.mapId ?? 'sandstorm') === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onChangeLanMap(m.id)}
                      className={`px-2 py-1.5 rounded-xs border text-left transition-colors ${
                        isHost ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        active
                          ? 'bg-[#1a2434] text-white'
                          : 'bg-[#111720] border-white/10 text-stone-400'
                      }`}
                      style={{ borderColor: active ? m.accentHex : undefined }}
                    >
                      <div className="text-[11px] font-bold truncate">
                        {language === 'ru' ? m.nameRu : m.nameEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {lanError && (
              <div className="text-xs text-red-400 bg-red-950/60 border border-red-500/40 rounded px-2.5 py-1">
                {lanError}
              </div>
            )}

            {/* CT vs T Teams */}
            <div className="grid grid-cols-2 gap-2">
              {(['CT', 'T'] as const).map((tm) => {
                const members = lanLobby.players.filter((p) => p.team === tm);
                return (
                  <div
                    key={tm}
                    className={`rounded border ${compact ? 'p-1.5' : 'p-2'} ${
                      tm === 'CT'
                        ? 'bg-sky-950/35 border-sky-400/30'
                        : 'bg-amber-950/35 border-amber-400/30'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-extrabold mb-0.5 ${
                        tm === 'CT' ? 'text-sky-300' : 'text-amber-300'
                      }`}
                    >
                      {tm} ({members.length}/5)
                    </div>
                    <div className="space-y-0.5">
                      {members.map((m) => (
                        <div key={m.id} className="text-xs text-stone-200 truncate">
                          {m.name} {m.isHost ? '★' : ''}
                        </div>
                      ))}
                      {members.length === 0 && (
                        <div className="text-[11px] text-stone-500">—</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSwitchLanTeam()}
                className="px-2.5 py-1 rounded-xs bg-[#18202c] hover:bg-[#222c3c] border border-white/15 text-xs font-semibold text-stone-200 cursor-pointer"
              >
                {t.switchTeam}
              </button>
              {isHost && (
                <label className="flex items-center gap-1.5 text-xs text-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lanLobby.fillBots}
                    onChange={(e) => onToggleFillBots(e.target.checked)}
                    className="accent-sky-400"
                  />
                  <span>{t.fillWithBots}</span>
                </label>
              )}
            </div>

            {isHost && lanLobby.fillBots && (
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#131923] rounded border border-white/10">
                {(['easy', 'normal', 'hard'] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => onChangeLanBotDifficulty(diff)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                      (lanLobby.botDifficulty || 'normal') === diff
                        ? 'bg-emerald-400 text-stone-950'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    {diff === 'easy' ? t.diffEasy : diff === 'normal' ? t.diffNormal : t.diffHard}
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              {isHost ? (
                <button
                  type="button"
                  data-testid="lan-start-btn"
                  onClick={onStartLanMatch}
                  className={`flex-1 px-4 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-display font-extrabold cursor-pointer ${
                    compact ? 'py-1.5 text-base' : 'py-2.5 text-lg'
                  }`}
                >
                  {t.startLanMatch}
                </button>
              ) : (
                <div className="flex-1 py-2 px-3 rounded bg-[#131923] border border-white/10 text-center text-xs text-stone-300">
                  {t.waitingHost}
                </div>
              )}
              <button
                type="button"
                onClick={onLeaveLanRoom}
                className={`px-3.5 rounded bg-transparent hover:bg-white/5 border border-white/15 text-xs font-semibold text-stone-300 cursor-pointer ${
                  compact ? 'py-1.5' : 'py-2.5'
                }`}
              >
                {t.leaveRoom}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom flat inline control hint */}
      <div className="text-center text-[11px] font-medium text-white hud-text-shadow">
        {showTouchHint ? t.controlsHintTouch : t.controlsHintDesktop}
      </div>
    </div>
  );
};
