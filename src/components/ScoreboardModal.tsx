import React from 'react';
import { TRANSLATIONS } from '../game/i18n';
import type { Language, MatchHudSnapshot } from '../game/types';

interface ScoreboardModalProps {
  snapshot: MatchHudSnapshot;
  language: Language;
  onClose: () => void;
}

export const ScoreboardModal: React.FC<ScoreboardModalProps> = ({
  snapshot,
  language,
  onClose,
}) => {
  const t = TRANSLATIONS[language];
  const ctPlayers = [...snapshot.combatants.filter((c) => c.team === 'CT')].sort(
    (a, b) => b.kills - a.kills
  );
  const tPlayers = [...snapshot.combatants.filter((c) => c.team === 'T')].sort(
    (a, b) => b.kills - a.kills
  );

  const renderRoster = (label: string, accent: string, list: typeof ctPlayers) => (
    <div>
      <div className={`text-xs font-bold mb-1.5 ${accent}`}>{label}</div>
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="text-stone-400 border-b border-white/10 text-left">
            <th className="py-1.5 font-medium">{t.playerCol}</th>
            <th className="py-1.5 font-medium text-right w-12">{t.killsCol}</th>
            <th className="py-1.5 font-medium text-right w-12">{t.deathsCol}</th>
            <th className="py-1.5 font-medium text-right w-20">{t.cashCol}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((c) => (
            <tr
              key={c.id}
              className={`border-b border-white/5 ${
                c.isPlayer ? 'bg-white/8 font-semibold text-white' : 'text-stone-300'
              } ${!c.alive ? 'opacity-50' : ''}`}
            >
              <td className="py-1.5">
                {c.isPlayer ? t.youLabel : c.name}
              </td>
              <td className="py-1.5 text-right font-mono-tabular">{c.kills}</td>
              <td className="py-1.5 text-right font-mono-tabular">{c.deaths}</td>
              <td className="py-1.5 text-right font-mono-tabular text-emerald-400">
                ${c.cash}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-30 bg-black/65 flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label={t.scoreboard}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#0e1218] border border-white/15 rounded-lg p-4 sm:p-5 shadow-2xl max-h-[92%] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3">
          <h2 className="font-display text-2xl font-extrabold text-white">{t.scoreboard}</h2>
          <div className="flex items-center gap-4">
            <span className="font-display text-xl font-bold tabular-nums text-sky-400">
              CT {snapshot.ctScore}
            </span>
            <span className="text-stone-500">:</span>
            <span className="font-display text-xl font-bold tabular-nums text-amber-400">
              {snapshot.tScore} T
            </span>
            <button
              type="button"
              onClick={onClose}
              className="ml-2 px-3 py-1 rounded bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-stone-200 cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-6">
          {renderRoster(t.ctName, 'text-sky-400', ctPlayers)}
          {renderRoster(t.tName, 'text-amber-400', tPlayers)}
        </div>
      </div>
    </div>
  );
};
