import React from 'react';
import { TRANSLATIONS } from '../game/i18n';
import { getMapDef } from '../game/mapData';
import { WEAPONS } from '../game/weapons';
import type { Language, MatchHudSnapshot, WeaponSlot } from '../game/types';

interface GameHudProps {
  snapshot: MatchHudSnapshot;
  language: Language;
  muted: boolean;
  isTouchActive: boolean;
  onOpenBuy: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onOpenScoreboard: () => void;
  onSelectSlot: (slot: WeaponSlot | 'c4') => void;
  onCycleSpectator: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  snapshot,
  language,
  muted,
  isTouchActive,
  onOpenBuy,
  onTogglePause,
  onToggleMute,
  onOpenScoreboard,
  onSelectSlot,
  onCycleSpectator,
}) => {
  const t = TRANSLATIONS[language];
  const { player, bomb, combatants, killFeed } = snapshot;
  const activeMap = getMapDef(snapshot.mapId);

  const ctRoster = combatants.filter((c) => c.team === 'CT');
  const tRoster = combatants.filter((c) => c.team === 'T');

  const activeWeaponName =
    player.activeSlot === 'c4'
      ? t.c4Name
      : player.activeSlot === 'primary' && player.primaryWeapon
      ? WEAPONS[player.primaryWeapon].name
      : player.activeSlot === 'secondary'
      ? WEAPONS[player.secondaryWeapon].name
      : WEAPONS.knife.name;

  // Dynamic map bounds -> 136x136 radar SVG
  const minX = activeMap.bounds.minX - 2;
  const maxX = activeMap.bounds.maxX + 2;
  const minZ = activeMap.bounds.minZ - 2;
  const maxZ = activeMap.bounds.maxZ + 2;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const toRadarX = (wx: number) => ((wx - minX) / spanX) * 136;
  const toRadarY = (wz: number) => ((wz - minZ) / spanZ) * 136;
  const px = toRadarX(player.playerX);
  const py = toRadarY(player.playerZ);
  const yawDeg = (-player.playerYaw * 180) / Math.PI;

  const showCrosshair = player.alive && !player.isScoped && player.activeSlot !== 'c4';
  const tickGap = player.spreadRadiusPx;
  const canBuyNow = player.alive && snapshot.buyTimeLeft > 0 && player.inBuyZone;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Low-HP & Damage Directional Vignette */}
      {(player.hp <= 30 || player.damageFlashTimer > 0) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            boxShadow: `inset 0 0 90px rgba(220, 38, 38, ${
              player.damageFlashTimer > 0 ? 0.52 : 0.28
            })`,
          }}
        />
      )}

      {/* AWP Scope Overlay */}
      {player.isScoped && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent 32%, rgba(8,10,14,0.97) 33%)',
            }}
          />
          <div className="fixed inset-x-0 top-1/2 h-[1.5px] bg-black/90" />
          <div className="fixed inset-y-0 left-1/2 w-[1.5px] bg-black/90" />
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-red-500" />
        </div>
      )}

      {/* TOP BAR: Radar (Left) | Match Score & Timer (Center) | Killfeed & Utility Buttons (Right) */}
      <div className="flex items-start justify-between p-2.5 sm:p-4 gap-2 sm:gap-3">
        {/* Top-Left: Live 2D Tactical Radar */}
        <div className="bg-[#0d1117]/84 border border-white/15 rounded p-1 shadow-lg shrink-0">
          <svg viewBox="0 0 136 136" className="w-20 h-20 md:w-28 md:h-28 block">
            <rect x="0" y="0" width="136" height="136" fill={snapshot.mapId === 'arctic' ? '#131d29' : '#141922'} />
            {activeMap.boxes.map((b) => (
              <rect
                key={b.id}
                x={toRadarX(b.x - b.w * 0.5)}
                y={toRadarY(b.z - b.d * 0.5)}
                width={Math.max(1.5, (b.w / spanX) * 136)}
                height={Math.max(1.5, (b.d / spanZ) * 136)}
                fill={
                  b.material === 'wood'
                    ? '#84603a'
                    : b.material === 'sandstone'
                    ? '#625646'
                    : b.material === 'metal'
                    ? '#4b5563'
                    : '#3a4556'
                }
              />
            ))}
            {/* Bombsite Labels */}
            <text
              x={toRadarX(activeMap.bombsites.A.x)}
              y={toRadarY(activeMap.bombsites.A.z)}
              fill="#f87171"
              fontSize="11"
              fontWeight="800"
              textAnchor="middle"
              dominantBaseline="central"
            >
              A
            </text>
            <text
              x={toRadarX(activeMap.bombsites.B.x)}
              y={toRadarY(activeMap.bombsites.B.z)}
              fill="#f87171"
              fontSize="11"
              fontWeight="800"
              textAnchor="middle"
              dominantBaseline="central"
            >
              B
            </text>

            {/* C4 Position when dropped/planted or on T team */}
            {(bomb.status === 'planted' ||
              bomb.status === 'defusing' ||
              bomb.status === 'dropped' ||
              snapshot.playerTeam === 'T') && (
              <circle
                cx={toRadarX(bomb.x)}
                cy={toRadarY(bomb.z)}
                r="3.2"
                fill="#ef4444"
                stroke="#ffffff"
                strokeWidth="1"
              />
            )}

            {/* Teammates */}
            {combatants
              .filter((c) => c.alive && !c.isPlayer && c.team === snapshot.playerTeam)
              .map((mate) => (
                <circle
                  key={mate.id}
                  cx={toRadarX(mate.x)}
                  cy={toRadarY(mate.z)}
                  r="3"
                  fill={mate.team === 'CT' ? '#38bdf8' : '#fbbf24'}
                />
              ))}

            {/* Player Arrow + FOV Cone */}
            <g transform={`translate(${px}, ${py}) rotate(${yawDeg})`}>
              <polygon points="0,0 -9,-18 9,-18" fill="rgba(255,255,255,0.16)" />
              <polygon points="0,-5 4,4 0,2 -4,4" fill="#4ade80" stroke="#0b0e14" strokeWidth="1" />
            </g>
          </svg>
          <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 text-center pt-0.5 leading-none">
            {language === 'ru' ? activeMap.nameRu : activeMap.nameEn}
          </div>
        </div>

        {/* Top-Center: 5v5 Alive Strip, CT vs T Score, Round Clock */}
        <div className="flex flex-col items-center min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 bg-[#0d1117]/85 border border-white/15 rounded px-3 sm:px-4 py-1 sm:py-1.5 shadow-lg">
            {/* CT Alive pips */}
            <div className="flex items-center gap-1">
              {ctRoster.map((c) => (
                <span
                  key={c.id}
                  className={`w-2 h-3 sm:w-2.5 sm:h-3.5 rounded-xs border ${
                    c.alive ? 'bg-sky-400 border-sky-300' : 'bg-transparent border-stone-600'
                  }`}
                />
              ))}
            </div>

            <div className="font-display text-2xl sm:text-3xl font-extrabold text-sky-400 tabular-nums leading-none">
              {snapshot.ctScore}
            </div>

            <div className="flex flex-col items-center px-2 border-x border-white/15 min-w-[60px] sm:min-w-[68px]">
              {snapshot.roundPhase === 'planted' ? (
                <span className="font-mono-tabular text-sm sm:text-base font-bold text-red-400 whitespace-nowrap">
                  C4 {Math.ceil(bomb.fuseRemaining)}s
                </span>
              ) : (
                <span className="font-mono-tabular text-sm sm:text-lg font-bold text-white leading-tight whitespace-nowrap">
                  {formatClock(snapshot.phaseTimeLeft)}
                </span>
              )}
              <span className="text-[10px] sm:text-[11px] text-stone-400 leading-none whitespace-nowrap">
                {t.round} {snapshot.roundNumber}/{snapshot.maxRounds}
              </span>
            </div>

            <div className="font-display text-2xl sm:text-3xl font-extrabold text-amber-400 tabular-nums leading-none">
              {snapshot.tScore}
            </div>

            {/* T Alive pips */}
            <div className="flex items-center gap-1">
              {tRoster.map((c) => (
                <span
                  key={c.id}
                  className={`w-2 h-3 sm:w-2.5 sm:h-3.5 rounded-xs border ${
                    c.alive ? 'bg-amber-400 border-amber-300' : 'bg-transparent border-stone-600'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Buy Phase / Bomb Status / Spectator Banner */}
          {snapshot.isLanMode && (
            <div className="mt-1 px-2 py-0.5 rounded bg-sky-950/85 border border-sky-400/40 text-[10px] font-bold text-sky-300 tracking-wider">
              {t.lanBadge}
            </div>
          )}
          {canBuyNow && snapshot.roundPhase === 'buy' && (
            <div className="mt-1.5 px-3 py-0.5 rounded bg-emerald-950/85 border border-emerald-500/40 text-xs font-semibold text-emerald-300 tabular-nums">
              {t.buyPhase} · {Math.ceil(snapshot.buyTimeLeft)}s
            </div>
          )}
          {snapshot.roundPhase === 'planted' && (
            <div className="mt-1.5 px-3 py-0.5 rounded bg-red-950/90 border border-red-500/50 text-xs font-bold text-red-200">
              {t.bombPlanted} ({bomb.site})
            </div>
          )}
          {!player.alive && snapshot.roundPhase !== 'roundEnd' && (
            <div className="mt-1.5 px-3.5 py-1 rounded bg-[#0d1117]/90 border border-amber-400/50 text-center pointer-events-auto">
              <div className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider">
                {t.eliminatedLabel}
              </div>
              {player.spectatingName && (
                <button
                  type="button"
                  data-testid="spectator-banner"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleSpectator();
                  }}
                  className="text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  {t.spectatingLabel}: {player.spectatingName} · {t.spectateCycleHint}
                </button>
              )}
            </div>
          )}
          {snapshot.roundPhase === 'roundEnd' && snapshot.roundWinner && (
            <div
              className={`mt-2 px-5 py-2 rounded border shadow-xl text-center ${
                snapshot.roundWinner === 'CT'
                  ? 'bg-sky-950/90 border-sky-400 text-sky-100'
                  : 'bg-amber-950/90 border-amber-400 text-amber-100'
              }`}
            >
              <div className="font-display text-2xl font-extrabold">
                {snapshot.roundWinner === 'CT' ? t.ctWin : t.tWin}
              </div>
              <div className="text-xs opacity-85">
                {snapshot.roundEndReason === 'exploded'
                  ? t.reasonBombExploded
                  : snapshot.roundEndReason === 'defused'
                  ? t.reasonBombDefused
                  : snapshot.roundEndReason === 'timeExpired'
                  ? t.reasonTimeExpired
                  : t.reasonEliminated}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Utility Controls + Live Kill Feed */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2 shrink-0 max-w-[140px] sm:max-w-none">
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.scoreboard}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenScoreboard();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded bg-[#0d1117]/85 border border-white/15 hover:border-white/40 flex items-center justify-center text-stone-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h10" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Audio Mute"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded bg-[#0d1117]/85 border border-white/15 hover:border-white/40 flex items-center justify-center text-stone-200 cursor-pointer"
            >
              {muted ? (
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14" />
                </svg>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.pauseTitle}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded bg-[#0d1117]/85 border border-white/15 hover:border-white/40 flex items-center justify-center text-stone-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" />
                <rect x="14" y="5" width="4" height="14" />
              </svg>
            </button>
          </div>

          {/* Unboxed Kill Feed */}
          <div className="flex flex-col items-end gap-1 mt-0.5 max-w-full">
            {killFeed.slice(0, isTouchActive ? 2 : 4).map((kf) => (
              <div
                key={kf.id}
                className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded bg-[#0d1117]/78 text-[10px] sm:text-xs font-medium flex items-center gap-1 hud-text-shadow max-w-full whitespace-nowrap overflow-hidden"
              >
                <span className={`truncate ${kf.killerTeam === 'CT' ? 'text-sky-300 font-semibold' : 'text-amber-300 font-semibold'}`}>
                  {kf.killerName}
                </span>
                <span className="text-stone-400 shrink-0">
                  [{WEAPONS[kf.weaponId]?.name || kf.weaponId}]
                  {kf.wallbang ? ' ◫' : ''}
                  {kf.headshot ? ' ◎' : ''}
                </span>
                <span className={`truncate ${kf.victimTeam === 'CT' ? 'text-sky-300' : 'text-amber-300'}`}>
                  {kf.victimName}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CENTER DYNAMIC CS:GO CROSSHAIR & HITMARKER */}
      {showCrosshair && player.hp > 0 && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          {/* 4 Dynamic spread ticks */}
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-[8px] bg-emerald-400 shadow-[0_0_2px_#000]"
            style={{ bottom: `${tickGap}px` }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-[8px] bg-emerald-400 shadow-[0_0_2px_#000]"
            style={{ top: `${tickGap}px` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-[8px] bg-emerald-400 shadow-[0_0_2px_#000]"
            style={{ right: `${tickGap}px` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-[8px] bg-emerald-400 shadow-[0_0_2px_#000]"
            style={{ left: `${tickGap}px` }}
          />
          <div className="w-[2px] h-[2px] bg-emerald-300" />

          {/* Hitmarker */}
          {player.hitmarkerTimer > 0 && (
            <svg viewBox="0 0 32 32" className="w-8 h-8 -translate-x-1/2 -translate-y-1/2 absolute left-1/2 top-1/2">
              <line x1="6" y1="6" x2="12" y2="12" stroke={player.hitmarkerHeadshot ? '#ef4444' : '#ffffff'} strokeWidth="2.4" />
              <line x1="26" y1="6" x2="20" y2="12" stroke={player.hitmarkerHeadshot ? '#ef4444' : '#ffffff'} strokeWidth="2.4" />
              <line x1="6" y1="26" x2="12" y2="20" stroke={player.hitmarkerHeadshot ? '#ef4444' : '#ffffff'} strokeWidth="2.4" />
              <line x1="26" y1="26" x2="20" y2="20" stroke={player.hitmarkerHeadshot ? '#ef4444' : '#ffffff'} strokeWidth="2.4" />
            </svg>
          )}
        </div>
      )}

      {/* Center Action Progress (Reload / Plant / Defuse / Prompt) */}
      <div className="fixed left-1/2 top-[62%] -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
        {(bomb.status === 'planting' || bomb.status === 'defusing') && (
          <div className="bg-[#0d1117]/88 border border-amber-400/50 rounded px-4 py-2 min-w-[190px]">
            <div className="text-xs font-bold text-amber-300 text-center mb-1">
              {bomb.status === 'planting' ? t.planting : t.defusing}
            </div>
            <div className="h-2 bg-stone-800 rounded overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-75"
                style={{ width: `${Math.round(bomb.actionProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {player.isReloading && (
          <div className="bg-[#0d1117]/85 border border-white/15 rounded px-3 py-1.5 min-w-[140px]">
            <div className="text-[11px] font-semibold text-stone-200 text-center mb-1">
              {t.reloading}
            </div>
            <div className="h-1.5 bg-stone-800 rounded overflow-hidden">
              <div
                className="h-full bg-stone-200"
                style={{ width: `${Math.round(player.reloadProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {player.canPlant && bomb.status !== 'planting' && (
          <div className="px-3 py-1 rounded bg-amber-950/85 border border-amber-500/50 text-xs font-semibold text-amber-200">
            {t.holdPlant}
          </div>
        )}
        {player.canDefuse && bomb.status !== 'defusing' && (
          <div className="px-3 py-1 rounded bg-sky-950/85 border border-sky-400/50 text-xs font-semibold text-sky-200">
            {t.holdDefuse}
          </div>
        )}
        {player.alive && !isTouchActive && !snapshot.pointerLocked && snapshot.screen === 'playing' && (
          <div className="px-3 py-1 rounded bg-[#0d1117]/75 text-xs text-stone-300">
            {t.clickToAim}
          </div>
        )}
      </div>

      {/* BOTTOM PERIMETER CORNERS (kept clean when TouchControls occupy flanks) */}
      <div className="fixed inset-x-0 bottom-0 p-2.5 sm:p-4 flex items-end justify-between pointer-events-none">
        {/* Bottom-Left: HP & Armor */}
        <div className="bg-[#0d1117]/85 border border-white/15 rounded px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center gap-3 shadow-lg">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] font-bold text-stone-400">HP</span>
            <span
              className={`font-display text-2xl sm:text-4xl font-extrabold tabular-nums leading-none ${
                player.hp <= 25 ? 'text-red-400' : 'text-white'
              }`}
            >
              {player.hp}
            </span>
          </div>
          <div className="w-px h-5 sm:h-7 bg-white/15" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] font-bold text-stone-400">
              {player.hasHelmet ? 'ARM+' : 'ARM'}
            </span>
            <span className="font-display text-xl sm:text-3xl font-bold text-sky-300 tabular-nums leading-none">
              {player.armor}
            </span>
          </div>
          {player.hasDefuseKit && (
            <span className="text-xs font-bold text-emerald-300">KIT</span>
          )}
        </div>

        {/* Bottom-Right: Cash, Buy button, Weapon Slots & Ammo */}
        <div className="flex flex-col items-end gap-2">
          {!isTouchActive && (
            <div className="flex items-center gap-2 pointer-events-auto">
              <span className="font-mono-tabular text-sm sm:text-base font-bold text-emerald-400 hud-text-shadow">
                ${player.cash}
              </span>
              {canBuyNow && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenBuy();
                  }}
                  className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  [B] {t.buyPhase} ({Math.ceil(snapshot.buyTimeLeft)}s)
                </button>
              )}
            </div>
          )}

          {!isTouchActive && player.alive && (
            <div className="flex items-center gap-1 pointer-events-auto">
              {player.primaryWeapon && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectSlot('primary');
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                    player.activeSlot === 'primary'
                      ? 'bg-stone-200 text-stone-950 border-white'
                      : 'bg-[#0d1117]/80 text-stone-300 border-white/15'
                  }`}
                >
                  1 · {WEAPONS[player.primaryWeapon].name}
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectSlot('secondary');
                }}
                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                  player.activeSlot === 'secondary'
                    ? 'bg-stone-200 text-stone-950 border-white'
                    : 'bg-[#0d1117]/80 text-stone-300 border-white/15'
                }`}
              >
                2 · {WEAPONS[player.secondaryWeapon].name}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectSlot('melee');
                }}
                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                  player.activeSlot === 'melee'
                    ? 'bg-stone-200 text-stone-950 border-white'
                    : 'bg-[#0d1117]/80 text-stone-300 border-white/15'
                }`}
              >
                3 · Knife
              </button>
              {player.hasC4 && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectSlot('c4');
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                    player.activeSlot === 'c4'
                      ? 'bg-red-500 text-white border-red-300'
                      : 'bg-[#0d1117]/80 text-red-300 border-red-500/40'
                  }`}
                >
                  4 · C4
                </button>
              )}
            </div>
          )}

          <div className="bg-[#0d1117]/85 border border-white/15 rounded px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-baseline gap-2.5 shadow-lg">
            {isTouchActive && (
              <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                ${player.cash}
              </span>
            )}
            <div className="flex flex-col items-end">
              <span className="text-xs font-semibold text-stone-400">{activeWeaponName}</span>
              {!isTouchActive && player.alive && player.activeSlot !== 'c4' && (
                <span className="text-[10px] text-stone-500">{t.inspectHint}</span>
              )}
            </div>
            {player.activeSlot !== 'melee' && player.activeSlot !== 'c4' && (
              <div className="font-display text-2xl sm:text-4xl font-extrabold text-white tabular-nums leading-none">
                {player.magAmmo}
                <span className="text-sm sm:text-lg text-stone-400 font-semibold ml-1">/ {player.reserveAmmo}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
