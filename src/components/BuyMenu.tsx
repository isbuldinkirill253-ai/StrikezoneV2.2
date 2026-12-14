import React from 'react';
import { MATCH_CONSTANTS } from '../game/economy';
import { TRANSLATIONS } from '../game/i18n';
import { WEAPONS } from '../game/weapons';
import type { Language, MatchHudSnapshot, WeaponId } from '../game/types';

interface BuyMenuProps {
  snapshot: MatchHudSnapshot;
  language: Language;
  onBuy: (item: WeaponId | 'armor' | 'kit') => void;
  onClose: () => void;
}

export const BuyMenu: React.FC<BuyMenuProps> = ({ snapshot, language, onBuy, onClose }) => {
  const t = TRANSLATIONS[language];
  const { player } = snapshot;

  const pistols: WeaponId[] = [snapshot.playerTeam === 'CT' ? 'usp' : 'glock', 'deagle'];
  const smgs: WeaponId[] = ['mp9', 'p90'];
  const rifles: WeaponId[] = ['ak47', 'm4a1', 'awp'];

  const renderWeaponButton = (id: WeaponId) => {
    const spec = WEAPONS[id];
    const owned =
      player.primaryWeapon === id || player.secondaryWeapon === id;
    const canAfford = player.cash >= spec.price;

    return (
      <button
        key={id}
        type="button"
        disabled={owned || !canAfford}
        onClick={() => onBuy(id)}
        className={`w-full text-left p-3 rounded border transition-colors ${
          owned
            ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-100'
            : canAfford
            ? 'bg-[#171c26] hover:bg-[#1f2633] border-white/15 hover:border-amber-400/70 text-white cursor-pointer'
            : 'bg-[#12161e] border-white/8 text-stone-500 cursor-not-allowed'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-lg font-bold tracking-wide">{spec.name}</span>
          <span
            className={`font-mono-tabular text-xs font-bold ${
              owned ? 'text-emerald-400' : canAfford ? 'text-amber-400' : 'text-stone-500'
            }`}
          >
            {owned ? t.owned : `$${spec.price}`}
          </span>
        </div>
        <div className="text-[11px] text-stone-400 mt-0.5 truncate">{t.weaponRoles[id]}</div>
      </button>
    );
  };

  const armorCost =
    player.armor >= 100 && !player.hasHelmet ? 350 : MATCH_CONSTANTS.KEVLAR_HELMET_PRICE;
  const armorOwned = player.armor >= 100 && player.hasHelmet;

  return (
    <div
      className="fixed inset-0 z-30 bg-black/65 flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label={t.buyMenuTitle}
    >
      <div className="w-full max-w-3xl bg-[#0e1218] border border-white/15 rounded-lg p-4 sm:p-6 shadow-2xl max-h-[92%] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3">
          <div className="flex items-baseline gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {t.buyMenuTitle}
            </h2>
            <span className="font-mono-tabular text-lg font-bold text-emerald-400">
              ${player.cash}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-stone-200 cursor-pointer whitespace-nowrap"
          >
            {t.close} [B]
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {/* Gear + Pistols */}
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-bold text-stone-400 mb-2">{t.gearSection}</h3>
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={armorOwned || player.cash < armorCost}
                  onClick={() => onBuy('armor')}
                  className={`w-full text-left p-3 rounded border transition-colors ${
                    armorOwned
                      ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-100'
                      : player.cash >= armorCost
                      ? 'bg-[#171c26] hover:bg-[#1f2633] border-white/15 hover:border-amber-400/70 text-white cursor-pointer'
                      : 'bg-[#12161e] border-white/8 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-bold">{t.kevlarHelmet}</span>
                    <span className="font-mono-tabular text-xs font-bold text-amber-400">
                      {armorOwned ? t.owned : `$${armorCost}`}
                    </span>
                  </div>
                </button>

                {snapshot.playerTeam === 'CT' && (
                  <button
                    type="button"
                    disabled={player.hasDefuseKit || player.cash < MATCH_CONSTANTS.DEFUSE_KIT_PRICE}
                    onClick={() => onBuy('kit')}
                    className={`w-full text-left p-3 rounded border transition-colors ${
                      player.hasDefuseKit
                        ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-100'
                        : player.cash >= MATCH_CONSTANTS.DEFUSE_KIT_PRICE
                        ? 'bg-[#171c26] hover:bg-[#1f2633] border-white/15 hover:border-amber-400/70 text-white cursor-pointer'
                        : 'bg-[#12161e] border-white/8 text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-lg font-bold">{t.defuseKit}</span>
                      <span className="font-mono-tabular text-xs font-bold text-amber-400">
                        {player.hasDefuseKit ? t.owned : `$${MATCH_CONSTANTS.DEFUSE_KIT_PRICE}`}
                      </span>
                    </div>
                  </button>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-stone-400 mb-2">{t.pistolsSection}</h3>
              <div className="space-y-2">{pistols.map(renderWeaponButton)}</div>
            </div>
          </div>

          {/* SMGs + Rifles */}
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-bold text-stone-400 mb-2">{t.smgsSection}</h3>
              <div className="space-y-2">{smgs.map(renderWeaponButton)}</div>
            </div>
            <div>
              <h3 className="text-xs font-bold text-stone-400 mb-2">{t.riflesSection}</h3>
              <div className="space-y-2">{rifles.map(renderWeaponButton)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
