import React from 'react';
import { TRANSLATIONS } from '../game/i18n';
import type { ControlMode, HudLayoutConfig, Language } from '../game/types';

interface PauseModalProps {
  language: Language;
  controlMode: ControlMode;
  layout: HudLayoutConfig;
  onChangeControlMode: (mode: ControlMode) => void;
  onChangeSensitivity: (val: number) => void;
  onResume: () => void;
  onOpenCustomizer: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  canRestart?: boolean;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  language,
  controlMode,
  layout,
  onChangeControlMode,
  onChangeSensitivity,
  onResume,
  onOpenCustomizer,
  onRestart,
  onReturnTitle,
  canRestart = true,
}) => {
  const t = TRANSLATIONS[language];

  return (
    <div
      className="fixed inset-0 z-30 bg-black/70 flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label={t.pauseTitle}
    >
      <div className="w-full max-w-sm bg-[#0e1218] border border-white/15 rounded-lg p-4 sm:p-6 shadow-2xl max-h-[92%] overflow-y-auto">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-3">
          {t.pauseTitle}
        </h2>

        <div className="space-y-4">
          {/* Control scheme quick toggle */}
          <div>
            <div className="text-xs font-semibold text-stone-400 mb-1.5">{t.controlScheme}</div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#151b24] rounded border border-white/10">
              {(['auto', 'touch', 'desktop'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeControlMode(m)}
                  className={`py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    controlMode === m
                      ? 'bg-stone-200 text-stone-950'
                      : 'text-stone-300 hover:text-white'
                  }`}
                >
                  {m === 'auto' ? t.modeAuto : m === 'touch' ? t.modeTouch : t.modeDesktop}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <div className="flex items-center justify-between text-xs text-stone-300 mb-1">
              <span>{t.sensitivity}</span>
              <span className="font-mono-tabular">{layout.sensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.1}
              value={layout.sensitivity}
              onChange={(e) => onChangeSensitivity(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>
        </div>

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
          >
            {t.resume}
          </button>
          <button
            type="button"
            onClick={onOpenCustomizer}
            className="w-full py-2.5 px-4 rounded bg-[#18202c] hover:bg-[#222c3c] border border-white/12 text-stone-100 font-semibold text-sm cursor-pointer"
          >
            {t.customizeHud}
          </button>
          {canRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 px-4 rounded bg-[#18202c] hover:bg-[#222c3c] border border-white/12 text-stone-100 font-semibold text-sm cursor-pointer"
            >
              {t.restartMatch}
            </button>
          )}
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 px-4 rounded bg-transparent hover:bg-white/5 border border-white/10 text-stone-300 font-semibold text-sm cursor-pointer"
          >
            {t.returnTitle}
          </button>
        </div>
      </div>
    </div>
  );
};
