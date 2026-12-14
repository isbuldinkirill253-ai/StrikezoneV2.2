import React, { useRef, useState } from 'react';
import { createDefaultHudLayout } from '../game/hudLayout';
import { TRANSLATIONS } from '../game/i18n';
import { clientToStagePoint } from '../game/stageCoords';
import type { HudLayoutConfig, Language, TouchButtonId } from '../game/types';

interface HudCustomizerProps {
  layout: HudLayoutConfig;
  language: Language;
  isRotatedLandscape: boolean;
  stageWidth: number;
  stageHeight: number;
  onChange: (next: HudLayoutConfig) => void;
  onClose: () => void;
}

export const HudCustomizer: React.FC<HudCustomizerProps> = ({
  layout,
  language,
  isRotatedLandscape,
  stageWidth,
  stageHeight,
  onChange,
  onClose,
}) => {
  const t = TRANSLATIONS[language];
  const [selectedId, setSelectedId] = useState<TouchButtonId>('fire');
  const dragRef = useRef<{
    id: TouchButtonId;
    startX: number;
    startY: number;
    origRightPct: number;
    origBottomPct: number;
  } | null>(null);

  const selectedBtn = layout.buttons[selectedId];
  const portraitViewportWidth = isRotatedLandscape ? stageHeight : stageWidth;

  const handlePointerDown = (id: TouchButtonId, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(id);
    const pt = clientToStagePoint(e.clientX, e.clientY, isRotatedLandscape, portraitViewportWidth);
    dragRef.current = {
      id,
      startX: pt.x,
      startY: pt.y,
      origRightPct: layout.buttons[id].rightPct,
      origBottomPct: layout.buttons[id].bottomPct,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    const pt = clientToStagePoint(e.clientX, e.clientY, isRotatedLandscape, portraitViewportWidth);
    const dxPct = ((pt.x - dragRef.current.startX) / Math.max(1, stageWidth)) * 100;
    const dyPct = ((pt.y - dragRef.current.startY) / Math.max(1, stageHeight)) * 100;

    const nextRight = Math.max(2, Math.min(86, dragRef.current.origRightPct - dxPct));
    const nextBottom = Math.max(4, Math.min(82, dragRef.current.origBottomPct - dyPct));

    onChange({
      ...layout,
      buttons: {
        ...layout.buttons,
        [dragRef.current.id]: {
          ...layout.buttons[dragRef.current.id],
          rightPct: Math.round(nextRight * 10) / 10,
          bottomPct: Math.round(nextBottom * 10) / 10,
        },
      },
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 touch-surface">
      {/* Top toolbar */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 w-[92%] max-w-xl bg-[#0e1218] border border-white/20 rounded-lg p-3.5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-white leading-tight">{t.customizeHud}</h2>
            <p className="text-[11px] text-stone-400 truncate">{t.dragHint}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onChange(createDefaultHudLayout())}
              className="px-2.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-stone-200 cursor-pointer whitespace-nowrap"
            >
              {t.resetLayout}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-xs font-bold text-stone-950 cursor-pointer whitespace-nowrap"
            >
              {t.saveLayout}
            </button>
          </div>
        </div>

        {/* Selected button size + sensitivity sliders */}
        <div className="mt-2.5 pt-2.5 border-t border-white/10 grid grid-cols-2 gap-3 text-xs">
          <label className="flex items-center justify-between gap-2 text-stone-300">
            <span className="truncate">
              {t.buttonLabels[selectedId]} ({Math.round(selectedBtn.sizePx)}px)
            </span>
            <input
              type="range"
              min={42}
              max={104}
              value={selectedBtn.sizePx}
              onChange={(e) =>
                onChange({
                  ...layout,
                  buttons: {
                    ...layout.buttons,
                    [selectedId]: { ...selectedBtn, sizePx: Number(e.target.value) },
                  },
                })
              }
              className="w-24 accent-amber-500"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-stone-300">
            <span className="truncate">
              {t.sensitivity} ({layout.sensitivity.toFixed(1)}x)
            </span>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.1}
              value={layout.sensitivity}
              onChange={(e) =>
                onChange({ ...layout, sensitivity: Number(e.target.value) })
              }
              className="w-24 accent-amber-500"
            />
          </label>
        </div>
      </div>

      {/* Draggable touch buttons */}
      {(Object.keys(layout.buttons) as TouchButtonId[]).map((id) => {
        const cfg = layout.buttons[id];
        const isSel = selectedId === id;
        return (
          <button
            key={id}
            type="button"
            onPointerDown={(e) => handlePointerDown(id, e)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            style={{
              right: `${cfg.rightPct}%`,
              bottom: `${cfg.bottomPct}%`,
              width: `${cfg.sizePx}px`,
              height: `${cfg.sizePx}px`,
            }}
            className={`fixed rounded-full border-2 text-[10px] font-bold flex items-center justify-center cursor-grab active:cursor-grabbing ${
              isSel
                ? 'bg-amber-500/85 border-white text-stone-950'
                : 'bg-[#18202c]/85 border-white/40 text-white'
            }`}
          >
            {t.buttonLabels[id]}
          </button>
        );
      })}
    </div>
  );
};
