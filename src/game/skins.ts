import type { Language, WeaponId } from './types';

export type SkinRarity = 'mil_spec' | 'restricted' | 'classified' | 'covert' | 'rare';

export type SkinPatternKind =
  | 'default'
  | 'asiimov'
  | 'redline'
  | 'vulcan'
  | 'fade'
  | 'dragon_lore'
  | 'hyper_beast'
  | 'printstream'
  | 'crimson_web'
  | 'doppler'
  | 'neon_rider'
  | 'blaze'
  | 'damascus'
  | 'case_hardened'
  | 'tiger_tooth'
  | 'emerald'
  | 'arctic_camo'
  | 'carbon_gold';

export interface WeaponSkinSpec {
  id: string;
  weaponId: WeaponId;
  nameRu: string;
  nameEn: string;
  rarity: SkinRarity;
  pattern: SkinPatternKind;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  sellValue: number;
}

export interface CaseDropEntry {
  skinId: string;
  weight: number;
}

export interface WeaponCaseSpec {
  id: string;
  nameRu: string;
  nameEn: string;
  subtitleRu: string;
  subtitleEn: string;
  price: number;
  accentHex: string;
  drops: CaseDropEntry[];
}

export interface OwnedSkinItem {
  instanceId: string;
  skinId: string;
  weaponId: WeaponId;
  floatValue: number;
  acquiredAt: number;
}

export interface ArmoryState {
  credits: number;
  inventory: OwnedSkinItem[];
  equipped: Partial<Record<WeaponId, string>>;
}

export const RARITY_META: Record<
  SkinRarity,
  { color: string; bg: string; border: string; labelRu: string; labelEn: string }
> = {
  mil_spec: {
    color: '#60a5fa',
    bg: 'rgba(37, 99, 235, 0.22)',
    border: 'rgba(96, 165, 250, 0.65)',
    labelRu: 'Армейское',
    labelEn: 'Mil-Spec',
  },
  restricted: {
    color: '#c084fc',
    bg: 'rgba(147, 51, 234, 0.22)',
    border: 'rgba(192, 132, 252, 0.65)',
    labelRu: 'Запрещённое',
    labelEn: 'Restricted',
  },
  classified: {
    color: '#f472b6',
    bg: 'rgba(219, 39, 119, 0.24)',
    border: 'rgba(244, 114, 182, 0.72)',
    labelRu: 'Засекреченное',
    labelEn: 'Classified',
  },
  covert: {
    color: '#f87171',
    bg: 'rgba(220, 38, 38, 0.25)',
    border: 'rgba(248, 113, 113, 0.8)',
    labelRu: 'Тайное',
    labelEn: 'Covert',
  },
  rare: {
    color: '#fbbf24',
    bg: 'rgba(217, 119, 6, 0.26)',
    border: 'rgba(251, 191, 36, 0.88)',
    labelRu: 'Редкий особый',
    labelEn: 'Exceedingly Rare',
  },
};

export function getWearLabel(floatValue: number, lang: Language): string {
  if (floatValue < 0.07) {
    return lang === 'ru' ? 'Прямо с завода' : 'Factory New';
  }
  if (floatValue < 0.15) {
    return lang === 'ru' ? 'Немного поношенное' : 'Minimal Wear';
  }
  if (floatValue < 0.37) {
    return lang === 'ru' ? 'После полевых испытаний' : 'Field-Tested';
  }
  return lang === 'ru' ? 'Поношенное' : 'Well-Worn';
}

export const WEAPON_SKINS: Record<string, WeaponSkinSpec> = {
  usp_printstream: {
    id: 'usp_printstream',
    weaponId: 'usp',
    nameRu: 'USP-S | Поток информации',
    nameEn: 'USP-S | Printstream',
    rarity: 'classified',
    pattern: 'printstream',
    primaryHex: '#f1f5f9',
    secondaryHex: '#0f172a',
    accentHex: '#38bdf8',
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 0.85,
    sellValue: 260,
  },
  usp_crimson: {
    id: 'usp_crimson',
    weaponId: 'usp',
    nameRu: 'USP-S | Кровавая паутина',
    nameEn: 'USP-S | Crimson Web',
    rarity: 'mil_spec',
    pattern: 'crimson_web',
    primaryHex: '#991b1b',
    secondaryHex: '#18181b',
    accentHex: '#ef4444',
    metalness: 0.32,
    roughness: 0.38,
    clearcoat: 0.35,
    sellValue: 110,
  },
  usp_stainless: {
    id: 'usp_stainless',
    weaponId: 'usp',
    nameRu: 'USP-S | Дамасская сталь',
    nameEn: 'USP-S | Damascus Steel',
    rarity: 'restricted',
    pattern: 'damascus',
    primaryHex: '#cbd5e1',
    secondaryHex: '#475569',
    accentHex: '#f8fafc',
    metalness: 0.92,
    roughness: 0.2,
    clearcoat: 0.65,
    sellValue: 175,
  },
  glock_fade: {
    id: 'glock_fade',
    weaponId: 'glock',
    nameRu: 'Glock-18 | Градиент',
    nameEn: 'Glock-18 | Fade',
    rarity: 'classified',
    pattern: 'fade',
    primaryHex: '#f59e0b',
    secondaryHex: '#ec4899',
    accentHex: '#8b5cf6',
    metalness: 0.86,
    roughness: 0.18,
    clearcoat: 0.9,
    sellValue: 280,
  },
  glock_neon: {
    id: 'glock_neon',
    weaponId: 'glock',
    nameRu: 'Glock-18 | Неон-райдер',
    nameEn: 'Glock-18 | Neon Rider',
    rarity: 'mil_spec',
    pattern: 'neon_rider',
    primaryHex: '#1e1b4b',
    secondaryHex: '#ec4899',
    accentHex: '#06b6d4',
    metalness: 0.42,
    roughness: 0.28,
    clearcoat: 0.65,
    sellValue: 115,
  },
  glock_emerald: {
    id: 'glock_emerald',
    weaponId: 'glock',
    nameRu: 'Glock-18 | Изумрудный гамма',
    nameEn: 'Glock-18 | Gamma Emerald',
    rarity: 'covert',
    pattern: 'emerald',
    primaryHex: '#065f46',
    secondaryHex: '#10b981',
    accentHex: '#a7f3d0',
    metalness: 0.9,
    roughness: 0.16,
    clearcoat: 0.92,
    sellValue: 440,
  },
  deagle_blaze: {
    id: 'deagle_blaze',
    weaponId: 'deagle',
    nameRu: 'Desert Eagle | Пламя',
    nameEn: 'Desert Eagle | Blaze',
    rarity: 'restricted',
    pattern: 'blaze',
    primaryHex: '#18181b',
    secondaryHex: '#f97316',
    accentHex: '#facc15',
    metalness: 0.78,
    roughness: 0.2,
    clearcoat: 0.8,
    sellValue: 195,
  },
  deagle_printstream: {
    id: 'deagle_printstream',
    weaponId: 'deagle',
    nameRu: 'Desert Eagle | Поток информации',
    nameEn: 'Desert Eagle | Printstream',
    rarity: 'classified',
    pattern: 'printstream',
    primaryHex: '#f8fafc',
    secondaryHex: '#111827',
    accentHex: '#a855f7',
    metalness: 0.38,
    roughness: 0.2,
    clearcoat: 0.9,
    sellValue: 270,
  },
  deagle_cobalt: {
    id: 'deagle_cobalt',
    weaponId: 'deagle',
    nameRu: 'Desert Eagle | Закалка кобальт',
    nameEn: 'Desert Eagle | Cobalt Hardened',
    rarity: 'restricted',
    pattern: 'case_hardened',
    primaryHex: '#94a3b8',
    secondaryHex: '#1d4ed8',
    accentHex: '#eab308',
    metalness: 0.9,
    roughness: 0.19,
    clearcoat: 0.82,
    sellValue: 215,
  },
  mp9_hydra: {
    id: 'mp9_hydra',
    weaponId: 'mp9',
    nameRu: 'MP9 | Красная линия',
    nameEn: 'MP9 | Redline',
    rarity: 'mil_spec',
    pattern: 'redline',
    primaryHex: '#18181b',
    secondaryHex: '#27272a',
    accentHex: '#ef4444',
    metalness: 0.45,
    roughness: 0.42,
    clearcoat: 0.25,
    sellValue: 110,
  },
  mp9_arctic: {
    id: 'mp9_arctic',
    weaponId: 'mp9',
    nameRu: 'MP9 | Полярный камуфляж',
    nameEn: 'MP9 | Arctic Digital',
    rarity: 'mil_spec',
    pattern: 'arctic_camo',
    primaryHex: '#e2e8f0',
    secondaryHex: '#64748b',
    accentHex: '#38bdf8',
    metalness: 0.28,
    roughness: 0.48,
    clearcoat: 0.22,
    sellValue: 120,
  },
  p90_asiimov: {
    id: 'p90_asiimov',
    weaponId: 'p90',
    nameRu: 'P90 | Азимов',
    nameEn: 'P90 | Asiimov',
    rarity: 'restricted',
    pattern: 'asiimov',
    primaryHex: '#f8fafc',
    secondaryHex: '#0f172a',
    accentHex: '#f97316',
    metalness: 0.25,
    roughness: 0.3,
    clearcoat: 0.55,
    sellValue: 185,
  },
  p90_neon: {
    id: 'p90_neon',
    weaponId: 'p90',
    nameRu: 'P90 | Неоновый гонщик',
    nameEn: 'P90 | Neon Rider',
    rarity: 'restricted',
    pattern: 'neon_rider',
    primaryHex: '#172554',
    secondaryHex: '#db2777',
    accentHex: '#22d3ee',
    metalness: 0.42,
    roughness: 0.26,
    clearcoat: 0.72,
    sellValue: 190,
  },
  p90_carbon_gold: {
    id: 'p90_carbon_gold',
    weaponId: 'p90',
    nameRu: 'P90 | Золотой карбон',
    nameEn: 'P90 | Carbon Gold',
    rarity: 'classified',
    pattern: 'carbon_gold',
    primaryHex: '#14171c',
    secondaryHex: '#262b33',
    accentHex: '#f59e0b',
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.78,
    sellValue: 285,
  },
  ak47_redline: {
    id: 'ak47_redline',
    weaponId: 'ak47',
    nameRu: 'AK-47 | Красная линия',
    nameEn: 'AK-47 | Redline',
    rarity: 'restricted',
    pattern: 'redline',
    primaryHex: '#141417',
    secondaryHex: '#27272a',
    accentHex: '#dc2626',
    metalness: 0.52,
    roughness: 0.36,
    clearcoat: 0.4,
    sellValue: 210,
  },
  ak47_vulcan: {
    id: 'ak47_vulcan',
    weaponId: 'ak47',
    nameRu: 'AK-47 | Вулкан',
    nameEn: 'AK-47 | Vulcan',
    rarity: 'classified',
    pattern: 'vulcan',
    primaryHex: '#f1f5f9',
    secondaryHex: '#0f172a',
    accentHex: '#0284c7',
    metalness: 0.38,
    roughness: 0.26,
    clearcoat: 0.7,
    sellValue: 310,
  },
  ak47_case_hardened: {
    id: 'ak47_case_hardened',
    weaponId: 'ak47',
    nameRu: 'AK-47 | Поверхностная закалка',
    nameEn: 'AK-47 | Case Hardened',
    rarity: 'classified',
    pattern: 'case_hardened',
    primaryHex: '#a8b1bd',
    secondaryHex: '#1e40af',
    accentHex: '#d97706',
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.84,
    sellValue: 345,
  },
  ak47_neon: {
    id: 'ak47_neon',
    weaponId: 'ak47',
    nameRu: 'AK-47 | Неоновая революция',
    nameEn: 'AK-47 | Neon Revolution',
    rarity: 'covert',
    pattern: 'neon_rider',
    primaryHex: '#18181b',
    secondaryHex: '#ec4899',
    accentHex: '#84cc16',
    metalness: 0.4,
    roughness: 0.28,
    clearcoat: 0.68,
    sellValue: 480,
  },
  ak47_carbon_gold: {
    id: 'ak47_carbon_gold',
    weaponId: 'ak47',
    nameRu: 'AK-47 | Золотой карбон',
    nameEn: 'AK-47 | Carbon Elite',
    rarity: 'covert',
    pattern: 'carbon_gold',
    primaryHex: '#12151a',
    secondaryHex: '#272c35',
    accentHex: '#fbbf24',
    metalness: 0.76,
    roughness: 0.22,
    clearcoat: 0.85,
    sellValue: 515,
  },
  m4a1_arctic: {
    id: 'm4a1_arctic',
    weaponId: 'm4a1',
    nameRu: 'M4A1-S | Полярный волк',
    nameEn: 'M4A1-S | Frostline',
    rarity: 'restricted',
    pattern: 'arctic_camo',
    primaryHex: '#e2e8f0',
    secondaryHex: '#334155',
    accentHex: '#2dd4bf',
    metalness: 0.34,
    roughness: 0.36,
    clearcoat: 0.45,
    sellValue: 225,
  },
  m4a1_damascus: {
    id: 'm4a1_damascus',
    weaponId: 'm4a1',
    nameRu: 'M4A1-S | Дамасская сталь',
    nameEn: 'M4A1-S | Damascus Engraved',
    rarity: 'classified',
    pattern: 'damascus',
    primaryHex: '#cbd5e1',
    secondaryHex: '#334155',
    accentHex: '#f8fafc',
    metalness: 0.91,
    roughness: 0.19,
    clearcoat: 0.72,
    sellValue: 330,
  },
  m4a1_hyper: {
    id: 'm4a1_hyper',
    weaponId: 'm4a1',
    nameRu: 'M4A1-S | Скоростной зверь',
    nameEn: 'M4A1-S | Hyper Beast',
    rarity: 'covert',
    pattern: 'hyper_beast',
    primaryHex: '#0f172a',
    secondaryHex: '#06b6d4',
    accentHex: '#f43f5e',
    metalness: 0.35,
    roughness: 0.28,
    clearcoat: 0.72,
    sellValue: 490,
  },
  m4a1_printstream: {
    id: 'm4a1_printstream',
    weaponId: 'm4a1',
    nameRu: 'M4A1-S | Поток информации',
    nameEn: 'M4A1-S | Printstream',
    rarity: 'covert',
    pattern: 'printstream',
    primaryHex: '#f8fafc',
    secondaryHex: '#0f172a',
    accentHex: '#ec4899',
    metalness: 0.36,
    roughness: 0.2,
    clearcoat: 0.9,
    sellValue: 510,
  },
  awp_asiimov: {
    id: 'awp_asiimov',
    weaponId: 'awp',
    nameRu: 'AWP | Азимов',
    nameEn: 'AWP | Asiimov',
    rarity: 'covert',
    pattern: 'asiimov',
    primaryHex: '#f8fafc',
    secondaryHex: '#0f172a',
    accentHex: '#f97316',
    metalness: 0.24,
    roughness: 0.28,
    clearcoat: 0.6,
    sellValue: 520,
  },
  awp_tiger: {
    id: 'awp_tiger',
    weaponId: 'awp',
    nameRu: 'AWP | Зуб тигра',
    nameEn: 'AWP | Tiger Tooth',
    rarity: 'covert',
    pattern: 'tiger_tooth',
    primaryHex: '#f59e0b',
    secondaryHex: '#78350f',
    accentHex: '#fef08a',
    metalness: 0.88,
    roughness: 0.16,
    clearcoat: 0.95,
    sellValue: 560,
  },
  awp_dragon_lore: {
    id: 'awp_dragon_lore',
    weaponId: 'awp',
    nameRu: 'AWP | История о драконе',
    nameEn: 'AWP | Dragon Lore',
    rarity: 'covert',
    pattern: 'dragon_lore',
    primaryHex: '#d97706',
    secondaryHex: '#422006',
    accentHex: '#fef08a',
    metalness: 0.64,
    roughness: 0.24,
    clearcoat: 0.8,
    sellValue: 680,
  },
  knife_fade: {
    id: 'knife_fade',
    weaponId: 'knife',
    nameRu: '★ Керамбит | Градиент',
    nameEn: '★ Karambit | Fade',
    rarity: 'rare',
    pattern: 'fade',
    primaryHex: '#f59e0b',
    secondaryHex: '#ec4899',
    accentHex: '#7c3aed',
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 1.0,
    sellValue: 950,
  },
  knife_doppler: {
    id: 'knife_doppler',
    weaponId: 'knife',
    nameRu: '★ Керамбит | Волны Сапфир',
    nameEn: '★ Karambit | Doppler Sapphire',
    rarity: 'rare',
    pattern: 'doppler',
    primaryHex: '#0284c7',
    secondaryHex: '#1e1b4b',
    accentHex: '#38bdf8',
    metalness: 0.94,
    roughness: 0.12,
    clearcoat: 1.0,
    sellValue: 1050,
  },
  knife_crimson: {
    id: 'knife_crimson',
    weaponId: 'knife',
    nameRu: '★ Керамбит | Кровавая паутина',
    nameEn: '★ Karambit | Crimson Web',
    rarity: 'rare',
    pattern: 'crimson_web',
    primaryHex: '#b91c1c',
    secondaryHex: '#18181b',
    accentHex: '#ef4444',
    metalness: 0.85,
    roughness: 0.2,
    clearcoat: 0.85,
    sellValue: 920,
  },
  knife_tiger_tooth: {
    id: 'knife_tiger_tooth',
    weaponId: 'knife',
    nameRu: '★ Керамбит | Зуб тигра',
    nameEn: '★ Karambit | Tiger Tooth',
    rarity: 'rare',
    pattern: 'tiger_tooth',
    primaryHex: '#f59e0b',
    secondaryHex: '#78350f',
    accentHex: '#fef08a',
    metalness: 0.94,
    roughness: 0.12,
    clearcoat: 1.0,
    sellValue: 990,
  },
  knife_emerald: {
    id: 'knife_emerald',
    weaponId: 'knife',
    nameRu: '★ Керамбит | Изумруд',
    nameEn: '★ Karambit | Gamma Emerald',
    rarity: 'rare',
    pattern: 'emerald',
    primaryHex: '#059669',
    secondaryHex: '#064e3b',
    accentHex: '#6ee7b7',
    metalness: 0.95,
    roughness: 0.11,
    clearcoat: 1.0,
    sellValue: 1120,
  },
  knife_damascus: {
    id: 'knife_damascus',
    weaponId: 'knife',
    nameRu: '★ Керамбит | Дамасская сталь',
    nameEn: '★ Karambit | Damascus Steel',
    rarity: 'rare',
    pattern: 'damascus',
    primaryHex: '#e2e8f0',
    secondaryHex: '#334155',
    accentHex: '#ffffff',
    metalness: 0.96,
    roughness: 0.13,
    clearcoat: 0.92,
    sellValue: 940,
  },
};

export const WEAPON_CASES: WeaponCaseSpec[] = [
  {
    id: 'vanguard_case',
    nameRu: 'Кейс «Авангард»',
    nameEn: 'Vanguard Case',
    subtitleRu: 'Классика тактического арсенала',
    subtitleEn: 'Tactical Frontline Collection',
    price: 250,
    accentHex: '#f59e0b',
    drops: [
      { skinId: 'mp9_hydra', weight: 32 },
      { skinId: 'usp_crimson', weight: 28 },
      { skinId: 'ak47_redline', weight: 16 },
      { skinId: 'usp_printstream', weight: 10 },
      { skinId: 'ak47_vulcan', weight: 7 },
      { skinId: 'awp_asiimov', weight: 4.5 },
      { skinId: 'knife_fade', weight: 2.5 },
    ],
  },
  {
    id: 'desert_legends',
    nameRu: 'Кейс «Легенды Пустыни»',
    nameEn: 'Desert Legends Case',
    subtitleRu: 'Золото, драконы и легендарные стволы',
    subtitleEn: 'Gold, Dragons & High-Caliber Legends',
    price: 350,
    accentHex: '#eab308',
    drops: [
      { skinId: 'glock_neon', weight: 30 },
      { skinId: 'deagle_blaze', weight: 24 },
      { skinId: 'p90_asiimov', weight: 18 },
      { skinId: 'glock_fade', weight: 12 },
      { skinId: 'm4a1_hyper', weight: 8 },
      { skinId: 'awp_dragon_lore', weight: 5 },
      { skinId: 'knife_doppler', weight: 3 },
    ],
  },
  {
    id: 'cyber_strike',
    nameRu: 'Кейс «Кибер-Удар»',
    nameEn: 'Cyber Strike Case',
    subtitleRu: 'Футуристичные принты и неон',
    subtitleEn: 'Printstream, Neon & Carbon Editions',
    price: 300,
    accentHex: '#38bdf8',
    drops: [
      { skinId: 'usp_crimson', weight: 28 },
      { skinId: 'p90_neon', weight: 24 },
      { skinId: 'deagle_printstream', weight: 18 },
      { skinId: 'ak47_vulcan', weight: 12 },
      { skinId: 'ak47_neon', weight: 8.5 },
      { skinId: 'm4a1_printstream', weight: 6.5 },
      { skinId: 'knife_crimson', weight: 3 },
    ],
  },
  {
    id: 'damascus_elite',
    nameRu: 'Кейс «Дамаск Элит»',
    nameEn: 'Damascus Elite Case',
    subtitleRu: 'Кованая сталь, закалка, карбон и золото',
    subtitleEn: 'Forged Damascus, Case Hardened & Carbon Gold',
    price: 400,
    accentHex: '#fbbf24',
    drops: [
      { skinId: 'usp_stainless', weight: 26 },
      { skinId: 'deagle_cobalt', weight: 22 },
      { skinId: 'p90_carbon_gold', weight: 16 },
      { skinId: 'ak47_case_hardened', weight: 13 },
      { skinId: 'm4a1_damascus', weight: 10 },
      { skinId: 'ak47_carbon_gold', weight: 6.5 },
      { skinId: 'awp_tiger', weight: 4 },
      { skinId: 'knife_tiger_tooth', weight: 2.5 },
    ],
  },
  {
    id: 'arctic_ops',
    nameRu: 'Кейс «Полярный штурм»',
    nameEn: 'Arctic Operations Case',
    subtitleRu: 'Арктический камуфляж и гамма-изумруд',
    subtitleEn: 'Arctic Spec-Ops & Gamma Emerald Collection',
    price: 320,
    accentHex: '#2dd4bf',
    drops: [
      { skinId: 'mp9_arctic', weight: 30 },
      { skinId: 'usp_stainless', weight: 22 },
      { skinId: 'm4a1_arctic', weight: 18 },
      { skinId: 'm4a1_damascus', weight: 12 },
      { skinId: 'glock_emerald', weight: 8 },
      { skinId: 'awp_tiger', weight: 6.5 },
      { skinId: 'knife_emerald', weight: 2 },
      { skinId: 'knife_damascus', weight: 1.5 },
    ],
  },
];

const ARMORY_STORAGE_KEY = 'strike_ops_armory_v1';
export const STARTER_CREDITS = 1500;

export function createDefaultArmory(): ArmoryState {
  return {
    credits: STARTER_CREDITS,
    inventory: [],
    equipped: {},
  };
}

export function loadArmoryState(): ArmoryState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultArmory();
  }
  try {
    const raw = window.localStorage.getItem(ARMORY_STORAGE_KEY);
    if (!raw) return createDefaultArmory();
    const parsed = JSON.parse(raw) as Partial<ArmoryState>;
    const credits =
      typeof parsed.credits === 'number' && Number.isFinite(parsed.credits)
        ? Math.max(0, Math.round(parsed.credits))
        : STARTER_CREDITS;
    const inventory = Array.isArray(parsed.inventory)
      ? parsed.inventory.filter((it) => it && typeof it.skinId === 'string' && WEAPON_SKINS[it.skinId])
      : [];
    const equipped: Partial<Record<WeaponId, string>> = {};
    if (parsed.equipped && typeof parsed.equipped === 'object') {
      for (const [k, v] of Object.entries(parsed.equipped)) {
        if (typeof v === 'string' && WEAPON_SKINS[v]) {
          equipped[k as WeaponId] = v;
        }
      }
    }
    return { credits, inventory, equipped };
  } catch {
    return createDefaultArmory();
  }
}

export function saveArmoryState(state: ArmoryState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ARMORY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

/**
 * Rolls a weighted random skin from a case (deterministic when custom rng is passed for tests).
 */
export function rollCaseDrop(
  caseSpec: WeaponCaseSpec,
  rng: () => number = Math.random
): WeaponSkinSpec {
  const totalWeight = caseSpec.drops.reduce((acc, d) => acc + d.weight, 0);
  let roll = rng() * totalWeight;
  for (const entry of caseSpec.drops) {
    roll -= entry.weight;
    if (roll <= 0) {
      return WEAPON_SKINS[entry.skinId];
    }
  }
  return WEAPON_SKINS[caseSpec.drops[0].skinId];
}

export function openCaseFromArmory(
  state: ArmoryState,
  caseSpec: WeaponCaseSpec,
  rng: () => number = Math.random
): { ok: boolean; error?: string; wonSkin?: WeaponSkinSpec; wonItem?: OwnedSkinItem; nextState: ArmoryState } {
  if (state.credits < caseSpec.price) {
    return { ok: false, error: 'insufficient_credits', nextState: state };
  }
  const wonSkin = rollCaseDrop(caseSpec, rng);
  const wonItem: OwnedSkinItem = {
    instanceId: `sk_${Date.now().toString(36)}_${Math.floor(rng() * 1e6).toString(36)}`,
    skinId: wonSkin.id,
    weaponId: wonSkin.weaponId,
    floatValue: Number((0.02 + rng() * 0.42).toFixed(4)),
    acquiredAt: Date.now(),
  };
  const nextState: ArmoryState = {
    credits: state.credits - caseSpec.price,
    inventory: [wonItem, ...state.inventory],
    equipped: { ...state.equipped },
  };
  return { ok: true, wonSkin, wonItem, nextState };
}

export function sellInventorySkin(state: ArmoryState, instanceId: string): ArmoryState {
  const item = state.inventory.find((i) => i.instanceId === instanceId);
  if (!item) return state;
  const spec = WEAPON_SKINS[item.skinId];
  const value = spec ? spec.sellValue : 100;
  const remaining = state.inventory.filter((i) => i.instanceId !== instanceId);
  const nextEquipped = { ...state.equipped };
  // Unequip if no other copy of this skin remains
  if (nextEquipped[item.weaponId] === item.skinId && !remaining.some((i) => i.skinId === item.skinId)) {
    delete nextEquipped[item.weaponId];
  }
  return {
    credits: state.credits + value,
    inventory: remaining,
    equipped: nextEquipped,
  };
}
