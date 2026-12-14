import React from 'react';
import { TRANSLATIONS } from '../game/i18n';
import type { Language, MatchHudSnapshot } from '../game/types';

interface GameOverModalProps {
  snapshot: MatchHudSnapshot;
  language: Language;
  credits?: number;
  onOpenCases?: () => void;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
  canPlayAgain?: boolean;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  snapshot,
  language,
  credits,
  onOpenCases,
  onPlayAgain,
  onReturnTitle,
  canPlayAgain = true,
}) => {
  const t = TRANSLATIONS[language];
  const won = snapshot.matchWinner === snapshot.playerTeam;
  const { player } = snapshot;

  const accuracy =
    player.shotsFired > 0 ? Math.round((player.shotsHit / player.shotsFired) * 100) : 0;
  const hsRate =
    player.kills > 0 ? Math.round((player.headshots / player.kills) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label={won ? t.victory : t.defeat}
    >
      <div className="w-full max-w-md bg-[#0e1218] border border-white/15 rounded-lg p-4 sm:p-6 shadow-2xl text-center max-h-[92%] overflow-y-auto">
        <div
          className={`font-display text-3xl sm:text-4xl font-extrabold ${
            won ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {won ? t.victory : t.defeat}
        </div>
        <div className="mt-1 text-sm text-stone-400">
          {t.roundsWon}:{' '}
          <span className="font-mono-tabular font-bold text-white">
            CT {snapshot.ctScore} — {snapshot.tScore} T
          </span>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="bg-[#151b24] border border-white/10 rounded p-3">
            <div className="text-[11px] text-stone-400">K / D</div>
            <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">
              {player.kills} / {player.deaths}
            </div>
          </div>
          <div className="bg-[#151b24] border border-white/10 rounded p-3">
            <div className="text-[11px] text-stone-400">{t.accuracy}</div>
            <div className="font-display text-2xl font-bold text-amber-400 tabular-nums mt-0.5">
              {accuracy}%
            </div>
          </div>
          <div className="bg-[#151b24] border border-white/10 rounded p-3">
            <div className="text-[11px] text-stone-400">{t.headshotRate}</div>
            <div className="font-display text-2xl font-bold text-sky-400 tabular-nums mt-0.5">
              {hsRate}%
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {canPlayAgain ? (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="w-full py-3 px-5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-xl font-extrabold cursor-pointer"
            >
              {t.playAgain}
            </button>
          ) : (
            <div className="text-xs text-stone-400 py-2">{t.waitingHost}</div>
          )}
          {onOpenCases && (
            <button
              type="button"
              onClick={onOpenCases}
              className="w-full py-2.5 px-4 rounded bg-[#18202c] hover:bg-[#222c3c] border border-amber-400/40 text-amber-300 font-semibold text-sm cursor-pointer flex items-center justify-center gap-2"
            >
              <span>{t.casesBtn}</span>
              {credits !== undefined && (
                <span className="font-mono-tabular text-xs bg-amber-500/20 px-1.5 py-0.5 rounded">
                  {credits} Cr
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 px-4 rounded bg-[#18202c] hover:bg-[#222c3c] border border-white/12 text-stone-200 font-semibold text-sm cursor-pointer"
          >
            {t.returnTitle}
          </button>
        </div>
      </div>
    </div>
  );
};
