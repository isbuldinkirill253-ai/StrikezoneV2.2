import type { WeaponId, WeaponSpec } from './types';

// Recoil patterns are [pitchUpRadians, yawSideRadians] increments per shot.
// Modeled after authentic tactical shooter spray curves:
// AK-47 pulls strongly up then sweeps left-right; M4A1-S climbs tighter and gentler.
const AK47_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.011, 0.000],
  [0.016, -0.002],
  [0.022, 0.003],
  [0.025, -0.004],
  [0.026, 0.006],
  [0.022, 0.012],
  [0.018, 0.015],
  [0.014, 0.011],
  [0.010, -0.008],
  [0.009, -0.016],
  [0.008, -0.019],
  [0.007, -0.014],
  [0.006, 0.010],
  [0.006, 0.017],
  [0.005, 0.019],
  [0.005, 0.012],
  [0.004, -0.011],
  [0.004, -0.016],
  [0.004, -0.010],
  [0.004, 0.008],
];

const M4A1_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.008, 0.000],
  [0.012, -0.001],
  [0.016, 0.002],
  [0.018, -0.002],
  [0.018, 0.004],
  [0.015, 0.008],
  [0.012, 0.010],
  [0.010, 0.007],
  [0.008, -0.006],
  [0.007, -0.011],
  [0.006, -0.012],
  [0.005, -0.008],
  [0.005, 0.007],
  [0.004, 0.011],
  [0.004, 0.009],
];

const SMG_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0.007, 0.000],
  [0.009, 0.002],
  [0.011, -0.003],
  [0.011, 0.005],
  [0.010, 0.007],
  [0.008, -0.006],
  [0.007, -0.008],
  [0.006, 0.006],
  [0.006, 0.008],
  [0.005, -0.007],
];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  usp: {
    id: 'usp',
    name: 'USP-S',
    category: 'pistol',
    slot: 'secondary',
    price: 200,
    killAward: 300,
    damage: 35,
    armorPenetration: 0.505,
    headshotMult: 3.4,
    wallbangMult: 0.45,
    fireRate: 5.5,
    automatic: false,
    magSize: 12,
    reserveMax: 24,
    reloadTime: 2.1,
    moveSpeed: 6.4,
    baseSpread: 0.0025,
    moveSpreadFactor: 0.0045,
    airSpread: 0.055,
    crouchSpreadMult: 0.65,
    recoilDecayRate: 8.5,
    recoilPattern: [
      [0.012, 0.0],
      [0.016, 0.002],
      [0.018, -0.003],
    ],
  },
  glock: {
    id: 'glock',
    name: 'Glock-18',
    category: 'pistol',
    slot: 'secondary',
    price: 200,
    killAward: 300,
    damage: 30,
    armorPenetration: 0.47,
    headshotMult: 3.2,
    wallbangMult: 0.4,
    fireRate: 6.6,
    automatic: false,
    magSize: 20,
    reserveMax: 120,
    reloadTime: 2.1,
    moveSpeed: 6.4,
    baseSpread: 0.004,
    moveSpreadFactor: 0.0035,
    airSpread: 0.05,
    crouchSpreadMult: 0.7,
    recoilDecayRate: 9.0,
    recoilPattern: [
      [0.010, 0.0],
      [0.013, -0.002],
      [0.015, 0.003],
    ],
  },
  deagle: {
    id: 'deagle',
    name: 'Desert Eagle',
    category: 'pistol',
    slot: 'secondary',
    price: 700,
    killAward: 300,
    damage: 63,
    armorPenetration: 0.93,
    headshotMult: 3.8,
    wallbangMult: 0.72,
    fireRate: 3.3,
    automatic: false,
    magSize: 7,
    reserveMax: 35,
    reloadTime: 2.2,
    moveSpeed: 6.1,
    baseSpread: 0.002,
    moveSpreadFactor: 0.0085,
    airSpread: 0.085,
    crouchSpreadMult: 0.6,
    recoilDecayRate: 4.6,
    recoilPattern: [
      [0.036, 0.0],
      [0.042, 0.005],
      [0.045, -0.006],
    ],
  },
  mp9: {
    id: 'mp9',
    name: 'MP9',
    category: 'smg',
    slot: 'primary',
    price: 1250,
    killAward: 600,
    damage: 26,
    armorPenetration: 0.6,
    headshotMult: 2.8,
    wallbangMult: 0.42,
    fireRate: 13.5,
    automatic: true,
    magSize: 30,
    reserveMax: 120,
    reloadTime: 2.1,
    moveSpeed: 6.3,
    baseSpread: 0.006,
    moveSpreadFactor: 0.0032,
    airSpread: 0.048,
    crouchSpreadMult: 0.72,
    recoilDecayRate: 8.5,
    recoilPattern: SMG_PATTERN,
  },
  p90: {
    id: 'p90',
    name: 'P90',
    category: 'smg',
    slot: 'primary',
    price: 2350,
    killAward: 300,
    damage: 26,
    armorPenetration: 0.69,
    headshotMult: 2.7,
    wallbangMult: 0.48,
    fireRate: 14.0,
    automatic: true,
    magSize: 50,
    reserveMax: 100,
    reloadTime: 2.8,
    moveSpeed: 6.1,
    baseSpread: 0.0065,
    moveSpreadFactor: 0.0028,
    airSpread: 0.045,
    crouchSpreadMult: 0.75,
    recoilDecayRate: 8.0,
    recoilPattern: SMG_PATTERN,
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47',
    category: 'rifle',
    slot: 'primary',
    price: 2700,
    killAward: 300,
    damage: 36,
    armorPenetration: 0.775,
    headshotMult: 4.0,
    wallbangMult: 0.65,
    fireRate: 10.0,
    automatic: true,
    magSize: 30,
    reserveMax: 90,
    reloadTime: 2.4,
    moveSpeed: 5.6,
    baseSpread: 0.0018,
    moveSpreadFactor: 0.0095,
    airSpread: 0.09,
    crouchSpreadMult: 0.58,
    recoilDecayRate: 6.2,
    recoilPattern: AK47_PATTERN,
  },
  m4a1: {
    id: 'm4a1',
    name: 'M4A1-S',
    category: 'rifle',
    slot: 'primary',
    price: 2900,
    killAward: 300,
    damage: 34,
    armorPenetration: 0.7,
    headshotMult: 3.6,
    wallbangMult: 0.6,
    fireRate: 10.0,
    automatic: true,
    magSize: 25,
    reserveMax: 75,
    reloadTime: 2.2,
    moveSpeed: 5.8,
    baseSpread: 0.0014,
    moveSpreadFactor: 0.008,
    airSpread: 0.082,
    crouchSpreadMult: 0.58,
    recoilDecayRate: 7.0,
    recoilPattern: M4A1_PATTERN,
  },
  awp: {
    id: 'awp',
    name: 'AWP',
    category: 'rifle',
    slot: 'primary',
    price: 4750,
    killAward: 100,
    damage: 115,
    armorPenetration: 0.975,
    headshotMult: 4.0,
    wallbangMult: 0.85,
    fireRate: 0.72,
    automatic: false,
    magSize: 5,
    reserveMax: 25,
    reloadTime: 3.3,
    moveSpeed: 5.1,
    baseSpread: 0.036, // Hip-fire inaccuracy
    moveSpreadFactor: 0.015,
    airSpread: 0.14,
    crouchSpreadMult: 0.7,
    scopedSpread: 0.0005,
    hasScope: true,
    recoilDecayRate: 3.5,
    recoilPattern: [[0.052, 0.002]],
  },
  knife: {
    id: 'knife',
    name: 'Karambit Tactical',
    category: 'melee',
    slot: 'melee',
    price: 0,
    killAward: 1500,
    damage: 55,
    armorPenetration: 0.85,
    headshotMult: 1.5,
    wallbangMult: 0,
    fireRate: 1.8,
    automatic: false,
    magSize: 0,
    reserveMax: 0,
    reloadTime: 0,
    moveSpeed: 6.9,
    baseSpread: 0,
    moveSpreadFactor: 0,
    airSpread: 0,
    crouchSpreadMult: 1,
    recoilDecayRate: 10,
    recoilPattern: [[0.0, 0.0]],
  },
};

export interface ShotPhysicsInput {
  weapon: WeaponSpec;
  horizontalSpeed: number;
  isGrounded: boolean;
  isCrouching: boolean;
  isScoped: boolean;
  consecutiveShots: number;
}

/**
 * Computes total angular spread (radians) from movement speed, stance, scope, and spray heat.
 * Standing still or shift-walking stays tight; running/jumping blooms inaccuracy dramatically.
 */
export function computeShotSpread(input: ShotPhysicsInput): number {
  const { weapon, horizontalSpeed, isGrounded, isCrouching, isScoped, consecutiveShots } = input;
  let spread = isScoped && weapon.scopedSpread !== undefined ? weapon.scopedSpread : weapon.baseSpread;

  // Walk speed (~2.8 m/s) incurs minimal penalty; full run (~5.6+ m/s) spikes spread quadratically above walk threshold
  const effectiveSpeed = Math.max(0, horizontalSpeed - 1.2);
  const speedRatio = effectiveSpeed / Math.max(1, weapon.moveSpeed);
  spread += effectiveSpeed * weapon.moveSpreadFactor * (0.45 + 0.9 * speedRatio);

  if (!isGrounded) {
    spread += weapon.airSpread;
  }

  if (isCrouching && isGrounded) {
    spread *= weapon.crouchSpreadMult;
  }

  // Additional bloom from sustained spraying
  if (consecutiveShots > 1) {
    spread += Math.min(0.022, (consecutiveShots - 1) * 0.0014);
  }

  return spread;
}

/**
 * Returns deterministic [pitchRad, yawRad] kick for the given bullet index in the weapon's spray pattern.
 */
export function getRecoilStep(weapon: WeaponSpec, shotIndex: number): readonly [number, number] {
  const pattern = weapon.recoilPattern;
  if (pattern.length === 0) return [0, 0];
  const idx = Math.min(Math.max(0, shotIndex), pattern.length - 1);
  return pattern[idx];
}

/**
 * Computes armor-mitigated bullet damage with headshot and wallbang multipliers.
 */
export function computeBulletDamage(params: {
  weapon: WeaponSpec;
  targetArmor: number;
  targetHasHelmet: boolean;
  isHeadshot: boolean;
  penetratedWood: boolean;
  distanceMeters: number;
}): { hpDamage: number; armorDamage: number } {
  const { weapon, targetArmor, targetHasHelmet, isHeadshot, penetratedWood, distanceMeters } = params;
  // Subtle range falloff (AWP and rifles retain lethal punch)
  const falloff = weapon.id === 'awp' ? 1 : Math.max(0.72, 1 - distanceMeters * 0.0045);
  let raw = weapon.damage * falloff;

  if (isHeadshot) {
    raw *= weapon.headshotMult;
  }

  if (penetratedWood) {
    raw *= weapon.wallbangMult;
  }

  const protectedByArmor = targetArmor > 0 && (!isHeadshot || targetHasHelmet);
  if (!protectedByArmor) {
    return { hpDamage: Math.round(raw), armorDamage: 0 };
  }

  const hpDamage = Math.max(1, Math.round(raw * weapon.armorPenetration));
  const armorDamage = Math.min(targetArmor, Math.max(1, Math.round(raw * (1 - weapon.armorPenetration) * 0.65)));
  return { hpDamage, armorDamage };
}
