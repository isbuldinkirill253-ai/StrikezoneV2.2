import React, { useRef, useState } from 'react';
import { TRANSLATIONS } from '../game/i18n';
import { clientDeltaToStageDelta, clientToStagePoint } from '../game/stageCoords';
import { WEAPONS } from '../game/weapons';
import type {
  HudLayoutConfig,
  Language,
  MatchHudSnapshot,
  TouchButtonId,
} from '../game/types';

interface TouchControlsProps {
  layout: HudLayoutConfig;
  snapshot: MatchHudSnapshot;
  language: Language;
  isRotatedLandscape: boolean;
  portraitViewportWidth: number;
  onMove: (nx: number, ny: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onAction: (
    action: 'fire' | 'crouch' | 'jump' | 'reload' | 'scope' | 'switch' | 'use',
    active: boolean
  ) => void;
  onOpenBuy: () => void;
  onCycleSpectator: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  layout,
  snapshot,
  language,
  isRotatedLandscape,
  portraitViewportWidth,
  onMove,
  onLookDelta,
  onAction,
  onOpenBuy,
  onCycleSpectator,
}) => {
  const t = TRANSLATIONS[language];

  // Left virtual joystick state (stored in horizontal stage coordinates)
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyVisual, setJoyVisual] = useState<{
    active: boolean;
    ox: number;
    oy: number;
    dx: number;
    dy: number;
  }>({ active: false, ox: 0, oy: 0, dx: 0, dy: 0 });

  // Right look zone pointer state
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Fire button can simultaneously aim while spraying
  const firePointerId = useRef<number | null>(null);
  const fireLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const MAX_JOY_RADIUS = 48;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const pt = clientToStagePoint(e.clientX, e.clientY, isRotatedLandscape, portraitViewportWidth);
    joyOrigin.current = pt;
    setJoyVisual({ active: true, ox: pt.x, oy: pt.y, dx: 0, dy: 0 });
    onMove(0, 0);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    const pt = clientToStagePoint(e.clientX, e.clientY, isRotatedLandscape, portraitViewportWidth);
    const rawX = pt.x - joyOrigin.current.x;
    const rawY = pt.y - joyOrigin.current.y;
    const dist = Math.hypot(rawX, rawY);
    const clamped = Math.min(dist, MAX_JOY_RADIUS);
    const angle = Math.atan2(rawY, rawX);
    const dx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const dy = dist > 0 ? Math.sin(angle) * clamped : 0;
    setJoyVisual((prev) => ({ ...prev, dx, dy }));
    onMove(dx / MAX_JOY_RADIUS, dy / MAX_JOY_RADIUS);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyVisual({ active: false, ox: 0, oy: 0, dx: 0, dy: 0 });
    onMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const rawDx = e.clientX - lookLast.current.x;
    const rawDy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    const mapped = clientDeltaToStageDelta(rawDx, rawDy, isRotatedLandscape);
    onLookDelta(mapped.dx, mapped.dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const activeSpec =
    snapshot.player.activeSlot === 'primary' && snapshot.player.primaryWeapon
      ? WEAPONS[snapshot.player.primaryWeapon]
      : null;
  const showScopeBtn = Boolean(activeSpec?.hasScope);
  const showBuyBtn = snapshot.player.alive && snapshot.buyTimeLeft > 0 && snapshot.player.inBuyZone;
  const showBombBtn = snapshot.player.canPlant || snapshot.player.canDefuse;

  if (!snapshot.player.alive) {
    return (
      <div className="fixed inset-0 z-15 pointer-events-none touch-surface" data-testid="touch-controls">
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onCycleSpectator}
            className="px-4 py-2 rounded-full bg-[#11161f]/88 border border-amber-400/60 text-amber-300 font-bold text-xs shadow-lg cursor-pointer"
          >
            {t.spectatingLabel}: {snapshot.player.spectatingName || '—'} · ↻
          </button>
        </div>
      </div>
    );
  }

  const renderActionButton = (id: TouchButtonId) => {
    if (id === 'scope' && !showScopeBtn) return null;
    if (id === 'buy' && !showBuyBtn) return null;
    if (id === 'useBomb' && !showBombBtn) return null;

    const cfg = layout.buttons[id];
    const isFire = id === 'fire';
    const isCrouchActive = id === 'crouch' && snapshot.player.isCrouching;

    const posStyle: React.CSSProperties = {
      right: `${cfg.rightPct}%`,
      bottom: `${cfg.bottomPct}%`,
      width: `${cfg.sizePx}px`,
      height: `${cfg.sizePx}px`,
      opacity: cfg.opacity,
    };

    if (isFire) {
      return (
        <button
          key={id}
          type="button"
          aria-label={t.buttonLabels[id]}
          style={posStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            firePointerId.current = e.pointerId;
            fireLast.current = { x: e.clientX, y: e.clientY };
            onAction('fire', true);
          }}
          onPointerMove={(e) => {
            if (firePointerId.current !== e.pointerId) return;
            const rawDx = e.clientX - fireLast.current.x;
            const rawDy = e.clientY - fireLast.current.y;
            fireLast.current = { x: e.clientX, y: e.clientY };
            const mapped = clientDeltaToStageDelta(rawDx, rawDy, isRotatedLandscape);
            onLookDelta(mapped.dx, mapped.dy);
          }}
          onPointerUp={(e) => {
            if (firePointerId.current !== e.pointerId) return;
            firePointerId.current = null;
            onAction('fire', false);
          }}
          onPointerCancel={() => {
            firePointerId.current = null;
            onAction('fire', false);
          }}
          className="fixed z-20 rounded-full bg-amber-500/88 active:bg-amber-400 border-2 border-amber-200 text-stone-950 font-display text-sm font-extrabold flex items-center justify-center shadow-lg touch-surface"
        >
          {t.buttonLabels.fire}
        </button>
      );
    }

    return (
      <button
        key={id}
        type="button"
        aria-label={t.buttonLabels[id]}
        style={posStyle}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (id === 'jump') onAction('jump', true);
          else if (id === 'crouch') onAction('crouch', true);
          else if (id === 'reload') onAction('reload', true);
          else if (id === 'scope') onAction('scope', true);
          else if (id === 'switchWeapon') onAction('switch', true);
          else if (id === 'useBomb') onAction('use', true);
          else if (id === 'buy') onOpenBuy();
        }}
        onPointerUp={() => {
          if (id === 'useBomb') onAction('use', false);
        }}
        onPointerCancel={() => {
          if (id === 'useBomb') onAction('use', false);
        }}
        className={`fixed z-20 rounded-full border text-[10px] leading-none font-bold flex items-center justify-center shadow-md touch-surface ${
          id === 'useBomb'
            ? 'bg-red-600/85 border-red-300 text-white'
            : id === 'buy'
            ? 'bg-emerald-600/85 border-emerald-300 text-white'
            : isCrouchActive
            ? 'bg-sky-500/85 border-sky-200 text-stone-950'
            : 'bg-[#11161f]/80 border-white/30 text-stone-100 active:bg-white/25'
        }`}
      >
        {t.buttonLabels[id]}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-15 pointer-events-none touch-surface" data-testid="touch-controls">
      {/* Left half: Virtual Thumbstick Zone */}
      <div
        className="fixed left-0 top-20 bottom-14 w-[40%] pointer-events-auto touch-surface"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        aria-label="Movement Joystick"
      >
        {!joyVisual.active && (
          <div className="absolute left-7 bottom-4 w-24 h-24 rounded-full border-2 border-white/30 bg-black/25 flex items-center justify-center pointer-events-none">
            <div className="w-10 h-10 rounded-full bg-white/40 border border-white/65" />
          </div>
        )}
        {joyVisual.active && (
          <div
            className="fixed w-24 h-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/45 bg-black/35 pointer-events-none"
            style={{ left: joyVisual.ox, top: joyVisual.oy }}
          >
            <div
              className="absolute left-1/2 top-1/2 w-10 h-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400/85 border border-white"
              style={{ transform: `translate(${joyVisual.dx}px, ${joyVisual.dy}px)` }}
            />
          </div>
        )}
      </div>

      {/* Right half: Aim / Look Zone */}
      <div
        className="fixed right-0 top-12 bottom-0 w-[60%] pointer-events-auto touch-surface"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        aria-label="Aim Look Area"
      />

      {/* Customizable Tactical Action Buttons */}
      <div className="pointer-events-auto">
        {(['fire', 'jump', 'crouch', 'reload', 'scope', 'switchWeapon', 'useBomb', 'buy'] as TouchButtonId[]).map(
          renderActionButton
        )}
      </div>
    </div>
  );
};
