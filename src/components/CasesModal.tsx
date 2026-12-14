import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TRANSLATIONS } from '../game/i18n';
import {
  type ArmoryState,
  type OwnedSkinItem,
  RARITY_META,
  WEAPON_CASES,
  WEAPON_SKINS,
  type WeaponCaseSpec,
  type WeaponSkinSpec,
  getWearLabel,
  openCaseFromArmory,
  rollCaseDrop,
  sellInventorySkin,
} from '../game/skins';
import type { Language, WeaponId } from '../game/types';
import { WEAPONS } from '../game/weapons';
import { WeaponPreview3D } from './WeaponPreview3D';

interface CasesModalProps {
  language: Language;
  armory: ArmoryState;
  onUpdateArmory: (next: ArmoryState) => void;
  onClose: () => void;
  onTickSound?: () => void;
  onWinSound?: () => void;
}

const ROULETTE_COUNT = 46;
const WIN_INDEX = 37;
const CARD_STEP_PX = 128;

export const CasesModal: React.FC<CasesModalProps> = ({
  language,
  armory,
  onUpdateArmory,
  onClose,
  onTickSound,
  onWinSound,
}) => {
  const t = TRANSLATIONS[language];
  const [tab, setTab] = useState<'cases' | 'inventory' | 'catalog'>('cases');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(WEAPON_CASES[0].id);
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>('ak47');
  const [previewSkinId, setPreviewSkinId] = useState<string | null>('ak47_carbon_gold');
  const [catalogWeaponFilter, setCatalogWeaponFilter] = useState<WeaponId | 'all'>('all');

  const [isRolling, setIsRolling] = useState(false);
  const [rouletteStrip, setRouletteStrip] = useState<WeaponSkinSpec[]>([]);
  const [stripOffsetPx, setStripOffsetPx] = useState(0);
  const [wonReveal, setWonReveal] = useState<{ skin: WeaponSkinSpec; item: OwnedSkinItem } | null>(null);
  const rollTimeoutRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);

  const selectedCase: WeaponCaseSpec = useMemo(
    () => WEAPON_CASES.find((c) => c.id === selectedCaseId) ?? WEAPON_CASES[0],
    [selectedCaseId]
  );

  const allSkinsList = useMemo(() => {
    const list = Object.values(WEAPON_SKINS);
    if (catalogWeaponFilter === 'all') return list;
    return list.filter((s) => s.weaponId === catalogWeaponFilter);
  }, [catalogWeaponFilter]);

  const ownedSkinCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of armory.inventory) {
      map.set(item.skinId, (map.get(item.skinId) ?? 0) + 1);
    }
    return map;
  }, [armory.inventory]);

  useEffect(() => {
    return () => {
      if (rollTimeoutRef.current) clearTimeout(rollTimeoutRef.current);
      if (tickTimerRef.current) clearTimeout(tickTimerRef.current);
    };
  }, []);

  const handleOpenCase = () => {
    if (isRolling) return;
    const result = openCaseFromArmory(armory, selectedCase);
    if (!result.ok || !result.wonSkin || !result.wonItem) return;

    const wonSkin = result.wonSkin;
    const wonItem = result.wonItem;
    onUpdateArmory(result.nextState);
    setWonReveal(null);

    const strip: WeaponSkinSpec[] = [];
    for (let i = 0; i < ROULETTE_COUNT; i++) {
      strip.push(i === WIN_INDEX ? wonSkin : rollCaseDrop(selectedCase));
    }
    setRouletteStrip(strip);
    setStripOffsetPx(0);
    setIsRolling(true);

    const jitter = (Math.random() - 0.5) * 34;
    const targetOffset = WIN_INDEX * CARD_STEP_PX + 60 + jitter;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setStripOffsetPx(targetOffset);
      });
    });

    let clicks = 0;
    const scheduleTick = (delay: number) => {
      if (clicks > 20) return;
      tickTimerRef.current = window.setTimeout(() => {
        onTickSound?.();
        clicks++;
        scheduleTick(delay * 1.13);
      }, delay);
    };
    scheduleTick(75);

    rollTimeoutRef.current = window.setTimeout(() => {
      setIsRolling(false);
      setWonReveal({ skin: wonSkin, item: wonItem });
      setPreviewWeapon(wonSkin.weaponId);
      setPreviewSkinId(wonSkin.id);
      onWinSound?.();
    }, 3650);
  };

  const handleEquip = (weaponId: WeaponId, skinId: string | null) => {
    const nextEquipped = { ...armory.equipped };
    if (skinId) {
      nextEquipped[weaponId] = skinId;
    } else {
      delete nextEquipped[weaponId];
    }
    onUpdateArmory({
      ...armory,
      equipped: nextEquipped,
    });
  };

  const handleSell = (instanceId: string) => {
    onUpdateArmory(sellInventorySkin(armory, instanceId));
  };

  const skinTitle = (s: WeaponSkinSpec) => (language === 'ru' ? s.nameRu : s.nameEn);
  const rarityLabel = (s: WeaponSkinSpec) =>
    language === 'ru' ? RARITY_META[s.rarity].labelRu : RARITY_META[s.rarity].labelEn;

  const activePreviewSkin = previewSkinId ? WEAPON_SKINS[previewSkinId] : null;

  return (
    <div
      className="fixed inset-0 z-40 bg-black/82 flex items-center justify-center p-2 sm:p-4 pointer-events-auto"
      data-testid="cases-modal"
    >
      <div className="w-full max-w-5xl max-h-[94%] bg-[#0c1118] border border-white/15 rounded-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 shrink-0 bg-[#0a0e14]">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-white tracking-wide truncate">
              {t.casesTitle}
            </h2>
            <div className="px-2.5 py-0.5 rounded-xs bg-amber-500/15 border border-amber-400/45 font-mono-tabular text-xs sm:text-sm font-bold text-amber-300 shrink-0">
              {armory.credits} Cr
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex p-0.5 bg-[#151c27] rounded border border-white/10">
              <button
                type="button"
                data-testid="tab-cases-btn"
                onClick={() => setTab('cases')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-xs cursor-pointer whitespace-nowrap ${
                  tab === 'cases' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                {t.tabCases}
              </button>
              <button
                type="button"
                data-testid="tab-inventory-btn"
                onClick={() => setTab('inventory')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-xs cursor-pointer whitespace-nowrap ${
                  tab === 'inventory' ? 'bg-sky-500 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                {t.tabInventory} ({armory.inventory.length})
              </button>
              <button
                type="button"
                data-testid="tab-catalog-btn"
                onClick={() => setTab('catalog')}
                className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-xs cursor-pointer whitespace-nowrap ${
                  tab === 'catalog' ? 'bg-emerald-400 text-stone-950' : 'text-stone-300 hover:text-white'
                }`}
              >
                {t.tabCatalog} ({Object.keys(WEAPON_SKINS).length})
              </button>
            </div>
            <button
              type="button"
              data-testid="close-cases-btn"
              onClick={onClose}
              className="px-2.5 py-1 rounded bg-[#18202c] hover:bg-[#232d3d] border border-white/15 text-xs font-semibold text-stone-200 cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3.5">
          {tab === 'cases' ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                {/* Left 7 cols: 5 Case Selector + Roulette */}
                <div className="md:col-span-7 flex flex-col gap-3">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {WEAPON_CASES.map((cs) => {
                      const active = cs.id === selectedCase.id;
                      return (
                        <button
                          key={cs.id}
                          type="button"
                          disabled={isRolling}
                          onClick={() => {
                            setSelectedCaseId(cs.id);
                            setWonReveal(null);
                            const featured = WEAPON_SKINS[cs.drops[cs.drops.length - 2]?.skinId ?? cs.drops[0].skinId];
                            if (featured) {
                              setPreviewWeapon(featured.weaponId);
                              setPreviewSkinId(featured.id);
                            }
                          }}
                          className={`p-2 rounded border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1a2230] border-amber-400 text-white shadow-md'
                              : 'bg-[#131922] border-white/10 text-stone-300 hover:border-white/30'
                          }`}
                        >
                          <div
                            className="w-full h-1 rounded-xs mb-1.5"
                            style={{ backgroundColor: cs.accentHex }}
                          />
                          <div className="text-[11px] font-bold leading-tight line-clamp-2 min-h-[28px]">
                            {language === 'ru' ? cs.nameRu : cs.nameEn}
                          </div>
                          <div className="font-mono-tabular text-[11px] font-extrabold text-amber-300 mt-1">
                            {cs.price} Cr
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Roulette Strip Window */}
                  <div className="relative h-28 rounded bg-[#080c12] border border-white/15 overflow-hidden flex items-center">
                    <div className="absolute left-1/2 top-0 bottom-0 w-0.5 -translate-x-1/2 bg-amber-400 z-20 shadow-[0_0_8px_#f59e0b]" />

                    {rouletteStrip.length > 0 ? (
                      <div
                        className="flex items-center gap-2 will-change-transform"
                        style={{
                          paddingLeft: '50%',
                          transform: `translateX(-${stripOffsetPx}px)`,
                          transition: isRolling
                            ? 'transform 3.55s cubic-bezier(0.08, 0.85, 0.14, 1)'
                            : 'none',
                        }}
                      >
                        {rouletteStrip.map((skin, idx) => {
                          const meta = RARITY_META[skin.rarity];
                          return (
                            <div
                              key={`${skin.id}_${idx}`}
                              className="w-[120px] h-[88px] shrink-0 rounded border flex flex-col justify-between p-2"
                              style={{
                                backgroundColor: meta.bg,
                                borderColor: meta.border,
                              }}
                            >
                              <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: meta.color }}>
                                {WEAPONS[skin.weaponId].name}
                              </div>
                              <div
                                className="h-3 rounded-xs"
                                style={{
                                  background: `linear-gradient(90deg, ${skin.primaryHex}, ${skin.secondaryHex}, ${skin.accentHex})`,
                                }}
                              />
                              <div className="text-[11px] font-semibold text-white truncate">
                                {skinTitle(skin).split('|')[1]?.trim() || skinTitle(skin)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="w-full text-center px-4">
                        <div className="text-sm font-bold text-white">
                          {language === 'ru' ? selectedCase.nameRu : selectedCase.nameEn}
                        </div>
                        <div className="text-xs text-stone-400 mt-0.5">
                          {language === 'ru' ? selectedCase.subtitleRu : selectedCase.subtitleEn}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Open CTA / Won Result Bar */}
                  {wonReveal ? (
                    <div
                      data-testid="case-won-banner"
                      className="p-2.5 rounded border flex flex-wrap items-center justify-between gap-2"
                      style={{
                        backgroundColor: RARITY_META[wonReveal.skin.rarity].bg,
                        borderColor: RARITY_META[wonReveal.skin.rarity].border,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase" style={{ color: RARITY_META[wonReveal.skin.rarity].color }}>
                          {t.wonItemLabel} · {rarityLabel(wonReveal.skin)}
                        </div>
                        <div className="text-sm font-extrabold text-white truncate">
                          {skinTitle(wonReveal.skin)}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-stone-300">
                          {getWearLabel(wonReveal.item.floatValue, language)} · {wonReveal.item.floatValue}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEquip(wonReveal.skin.weaponId, wonReveal.skin.id)}
                          className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-extrabold cursor-pointer"
                        >
                          {armory.equipped[wonReveal.skin.weaponId] === wonReveal.skin.id
                            ? t.equippedSkinBtn
                            : t.equipSkinBtn}
                        </button>
                        <button
                          type="button"
                          disabled={armory.credits < selectedCase.price}
                          onClick={handleOpenCase}
                          className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 text-xs font-extrabold cursor-pointer"
                        >
                          {t.openAnotherBtn} ({selectedCase.price} Cr)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="open-case-btn"
                      disabled={isRolling || armory.credits < selectedCase.price}
                      onClick={handleOpenCase}
                      className="w-full py-2.5 px-5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-stone-950 font-display text-lg font-extrabold cursor-pointer"
                    >
                      {isRolling
                        ? t.openingCase
                        : `${t.openCaseBtn} · ${selectedCase.price} Cr`}
                    </button>
                  )}
                </div>

                {/* Right 5 cols: Interactive 3D Weapon Inspect */}
                <div className="md:col-span-5 flex flex-col gap-2">
                  <div className="h-48 sm:h-56">
                    <WeaponPreview3D
                      weaponId={previewWeapon}
                      skinId={previewSkinId}
                      hint={t.inspectDragHint}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="font-bold text-white truncate">
                      {activePreviewSkin ? skinTitle(activePreviewSkin) : WEAPONS[previewWeapon].name}
                    </span>
                    {activePreviewSkin && (
                      <span
                        className="font-semibold shrink-0"
                        style={{ color: RARITY_META[activePreviewSkin.rarity].color }}
                      >
                        {rarityLabel(activePreviewSkin)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Drop Pool Grid */}
              <div>
                <div className="text-xs font-semibold text-stone-400 mb-2">{t.dropPoolLabel}</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                  {selectedCase.drops.map((d) => {
                    const skin = WEAPON_SKINS[d.skinId];
                    if (!skin) return null;
                    const meta = RARITY_META[skin.rarity];
                    const selected = previewSkinId === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => {
                          setPreviewWeapon(skin.weaponId);
                          setPreviewSkinId(skin.id);
                        }}
                        className={`p-2 rounded border text-left cursor-pointer transition-transform ${
                          selected ? 'ring-1 ring-white scale-[1.02]' : 'hover:border-white/40'
                        }`}
                        style={{
                          backgroundColor: meta.bg,
                          borderColor: meta.border,
                        }}
                      >
                        <div className="text-[10px] font-bold" style={{ color: meta.color }}>
                          {WEAPONS[skin.weaponId].name}
                        </div>
                        <div
                          className="h-2 rounded-xs my-1.5"
                          style={{
                            background: `linear-gradient(90deg, ${skin.primaryHex}, ${skin.secondaryHex}, ${skin.accentHex})`,
                          }}
                        />
                        <div className="text-[11px] font-semibold text-white truncate">
                          {skinTitle(skin).split('|')[1]?.trim() || skinTitle(skin)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : tab === 'inventory' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-7">
                {armory.inventory.length === 0 ? (
                  <div className="p-6 rounded bg-[#141a24] border border-white/10 text-center text-sm text-stone-400">
                    {t.inventoryEmpty}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {armory.inventory.map((item) => {
                      const skin = WEAPON_SKINS[item.skinId];
                      if (!skin) return null;
                      const meta = RARITY_META[skin.rarity];
                      const isEquipped = armory.equipped[skin.weaponId] === skin.id;
                      return (
                        <div
                          key={item.instanceId}
                          onClick={() => {
                            setPreviewWeapon(skin.weaponId);
                            setPreviewSkinId(skin.id);
                          }}
                          className="p-2.5 rounded border flex flex-col justify-between gap-2 cursor-pointer"
                          style={{
                            backgroundColor: meta.bg,
                            borderColor: isEquipped ? '#34d399' : meta.border,
                          }}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold" style={{ color: meta.color }}>
                                {rarityLabel(skin)}
                              </span>
                              <span className="text-[10px] font-mono-tabular text-stone-300">
                                {item.floatValue}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-white mt-0.5 truncate">
                              {skinTitle(skin)}
                            </div>
                            <div className="text-[10px] text-stone-300 mt-0.5">
                              {getWearLabel(item.floatValue, language)}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEquip(skin.weaponId, isEquipped ? null : skin.id);
                              }}
                              className={`flex-1 py-1 px-2 rounded text-[11px] font-bold cursor-pointer ${
                                isEquipped
                                  ? 'bg-emerald-500 text-stone-950'
                                  : 'bg-[#18202c] hover:bg-[#232f40] text-white border border-white/15'
                              }`}
                            >
                              {isEquipped ? t.unequipSkinBtn : t.equipSkinBtn}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSell(item.instanceId);
                              }}
                              className="py-1 px-2 rounded bg-[#18202c] hover:bg-red-950/70 border border-white/15 text-[11px] font-mono-tabular text-amber-300 cursor-pointer"
                            >
                              {t.sellSkinBtn} +{skin.sellValue}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="md:col-span-5 flex flex-col gap-2">
                <div className="h-56">
                  <WeaponPreview3D
                    weaponId={previewWeapon}
                    skinId={previewSkinId}
                    hint={t.inspectDragHint}
                  />
                </div>
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="font-bold text-white truncate">
                    {activePreviewSkin ? skinTitle(activePreviewSkin) : WEAPONS[previewWeapon].name}
                  </span>
                  {activePreviewSkin && (
                    <span className="font-semibold" style={{ color: RARITY_META[activePreviewSkin.rarity].color }}>
                      {rarityLabel(activePreviewSkin)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-7 space-y-2.5">
                {/* Weapon filter row */}
                <div className="flex flex-wrap gap-1">
                  {(['all', 'ak47', 'm4a1', 'awp', 'deagle', 'usp', 'glock', 'p90', 'mp9', 'knife'] as const).map(
                    (wid) => (
                      <button
                        key={wid}
                        type="button"
                        onClick={() => setCatalogWeaponFilter(wid)}
                        className={`px-2 py-1 rounded-xs border text-[11px] font-semibold cursor-pointer ${
                          catalogWeaponFilter === wid
                            ? 'bg-emerald-400 text-stone-950 border-emerald-300'
                            : 'bg-[#141b25] text-stone-300 border-white/10 hover:border-white/30'
                        }`}
                      >
                        {wid === 'all' ? (language === 'ru' ? 'Все' : 'All') : WEAPONS[wid].name}
                      </button>
                    )
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto pr-1">
                  {allSkinsList.map((skin) => {
                    const meta = RARITY_META[skin.rarity];
                    const selected = previewSkinId === skin.id;
                    const count = ownedSkinCounts.get(skin.id) ?? 0;
                    const equipped = armory.equipped[skin.weaponId] === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => {
                          setPreviewWeapon(skin.weaponId);
                          setPreviewSkinId(skin.id);
                        }}
                        className={`p-2 rounded border text-left cursor-pointer transition-colors ${
                          selected ? 'ring-1 ring-white' : 'hover:border-white/40'
                        }`}
                        style={{
                          backgroundColor: meta.bg,
                          borderColor: equipped ? '#34d399' : meta.border,
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold truncate" style={{ color: meta.color }}>
                            {WEAPONS[skin.weaponId].name}
                          </span>
                          {count > 0 && (
                            <span className="text-[9px] font-bold uppercase px-1 rounded-xs bg-emerald-500/25 text-emerald-300">
                              {t.ownedTag}
                            </span>
                          )}
                        </div>
                        <div
                          className="h-2.5 rounded-xs my-1.5"
                          style={{
                            background: `linear-gradient(90deg, ${skin.primaryHex}, ${skin.secondaryHex}, ${skin.accentHex})`,
                          }}
                        />
                        <div className="text-[11px] font-semibold text-white truncate">
                          {skinTitle(skin).split('|')[1]?.trim() || skinTitle(skin)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col gap-2">
                <div className="h-60">
                  <WeaponPreview3D
                    weaponId={previewWeapon}
                    skinId={previewSkinId}
                    hint={t.inspectDragHint}
                  />
                </div>
                {activePreviewSkin && (
                  <div className="p-2.5 rounded bg-[#131922] border border-white/10 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{skinTitle(activePreviewSkin)}</div>
                      <div className="text-[11px] font-semibold" style={{ color: RARITY_META[activePreviewSkin.rarity].color }}>
                        {rarityLabel(activePreviewSkin)}
                      </div>
                    </div>
                    {(ownedSkinCounts.get(activePreviewSkin.id) ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleEquip(
                            activePreviewSkin.weaponId,
                            armory.equipped[activePreviewSkin.weaponId] === activePreviewSkin.id
                              ? null
                              : activePreviewSkin.id
                          )
                        }
                        className={`px-3 py-1 rounded text-xs font-bold cursor-pointer shrink-0 ${
                          armory.equipped[activePreviewSkin.weaponId] === activePreviewSkin.id
                            ? 'bg-emerald-500 text-stone-950'
                            : 'bg-amber-500 text-stone-950'
                        }`}
                      >
                        {armory.equipped[activePreviewSkin.weaponId] === activePreviewSkin.id
                          ? t.equippedSkinBtn
                          : t.equipSkinBtn}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
