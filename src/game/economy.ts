import { WEAPONS } from './weapons';
import type { Team, WeaponId } from './types';

export const MATCH_CONSTANTS = {
  STARTING_CASH: 800,
  MAX_CASH: 16000,
  KEVLAR_HELMET_PRICE: 1000,
  DEFUSE_KIT_PRICE: 400,
  BUY_PHASE_SECONDS: 15,
  BUY_FREEZE_SECONDS: 3,
  ROUND_LIVE_SECONDS: 115,
  BOMB_FUSE_SECONDS: 40,
  BOMB_PLANT_SECONDS: 3.2,
  BOMB_DEFUSE_SECONDS_NO_KIT: 6.5,
  BOMB_DEFUSE_SECONDS_WITH_KIT: 3.5,
  ROUND_END_SECONDS: 4.0,
  WIN_ROUNDS_TARGET: 7, // MR12 short tactical match (first to 7)
  KILL_REWARD_DEFAULT: 300,
  ROUND_WIN_REWARD: 3250,
  ROUND_BOMB_WIN_REWARD: 3500,
  BOMB_PLANT_BONUS: 300,
  BOMB_DEFUSE_BONUS: 300,
} as const;

export const LOSS_BONUS_TABLE = [1400, 1900, 2400, 2900, 3400] as const;

export function getLossBonus(consecutiveLosses: number): number {
  const idx = Math.min(Math.max(0, consecutiveLosses - 1), LOSS_BONUS_TABLE.length - 1);
  return LOSS_BONUS_TABLE[idx];
}

export function clampCash(cash: number): number {
  return Math.max(0, Math.min(MATCH_CONSTANTS.MAX_CASH, Math.round(cash)));
}

export interface LoadoutState {
  team: Team;
  cash: number;
  primaryWeapon: WeaponId | null;
  secondaryWeapon: WeaponId;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
}

export function getDefaultPistol(team: Team): WeaponId {
  return team === 'CT' ? 'usp' : 'glock';
}

export function buyWeapon(
  loadout: LoadoutState,
  weaponId: WeaponId
): { ok: boolean; next: LoadoutState; reason?: string } {
  const spec = WEAPONS[weaponId];
  if (!spec || spec.slot === 'melee') {
    return { ok: false, next: loadout, reason: 'invalid_item' };
  }
  if (spec.teamRestriction && spec.teamRestriction !== loadout.team) {
    return { ok: false, next: loadout, reason: 'team_restricted' };
  }

  const alreadyEquipped =
    (spec.slot === 'primary' && loadout.primaryWeapon === weaponId) ||
    (spec.slot === 'secondary' && loadout.secondaryWeapon === weaponId);

  if (alreadyEquipped) {
    return { ok: false, next: loadout, reason: 'already_owned' };
  }

  if (loadout.cash < spec.price) {
    return { ok: false, next: loadout, reason: 'insufficient_funds' };
  }

  return {
    ok: true,
    next: {
      ...loadout,
      cash: clampCash(loadout.cash - spec.price),
      primaryWeapon: spec.slot === 'primary' ? weaponId : loadout.primaryWeapon,
      secondaryWeapon: spec.slot === 'secondary' ? weaponId : loadout.secondaryWeapon,
    },
  };
}

export function buyArmorHelmet(loadout: LoadoutState): {
  ok: boolean;
  next: LoadoutState;
  reason?: string;
} {
  if (loadout.armor >= 100 && loadout.hasHelmet) {
    return { ok: false, next: loadout, reason: 'already_owned' };
  }
  const cost = loadout.armor >= 100 && !loadout.hasHelmet ? 350 : MATCH_CONSTANTS.KEVLAR_HELMET_PRICE;
  if (loadout.cash < cost) {
    return { ok: false, next: loadout, reason: 'insufficient_funds' };
  }
  return {
    ok: true,
    next: {
      ...loadout,
      cash: clampCash(loadout.cash - cost),
      armor: 100,
      hasHelmet: true,
    },
  };
}

export function buyDefuseKit(loadout: LoadoutState): {
  ok: boolean;
  next: LoadoutState;
  reason?: string;
} {
  if (loadout.team !== 'CT') {
    return { ok: false, next: loadout, reason: 'team_restricted' };
  }
  if (loadout.hasDefuseKit) {
    return { ok: false, next: loadout, reason: 'already_owned' };
  }
  if (loadout.cash < MATCH_CONSTANTS.DEFUSE_KIT_PRICE) {
    return { ok: false, next: loadout, reason: 'insufficient_funds' };
  }
  return {
    ok: true,
    next: {
      ...loadout,
      cash: clampCash(loadout.cash - MATCH_CONSTANTS.DEFUSE_KIT_PRICE),
      hasDefuseKit: true,
    },
  };
}

export interface RoundOutcomeInput {
  ctAlive: number;
  tAlive: number;
  bombStatus: 'carried' | 'dropped' | 'planting' | 'planted' | 'defusing' | 'defused' | 'exploded';
  roundTimeLeft: number;
}

export interface RoundOutcome {
  ended: boolean;
  winner: Team | null;
  reason: 'eliminated' | 'exploded' | 'defused' | 'timeExpired' | null;
}

export function evaluateRoundOutcome(input: RoundOutcomeInput): RoundOutcome {
  if (input.bombStatus === 'defused') {
    return { ended: true, winner: 'CT', reason: 'defused' };
  }
  if (input.bombStatus === 'exploded') {
    return { ended: true, winner: 'T', reason: 'exploded' };
  }

  const bombIsTicking = input.bombStatus === 'planted' || input.bombStatus === 'defusing';

  if (input.tAlive <= 0 && !bombIsTicking) {
    return { ended: true, winner: 'CT', reason: 'eliminated' };
  }

  if (input.ctAlive <= 0) {
    return { ended: true, winner: 'T', reason: 'eliminated' };
  }

  if (!bombIsTicking && input.roundTimeLeft <= 0) {
    return { ended: true, winner: 'CT', reason: 'timeExpired' };
  }

  return { ended: false, winner: null, reason: null };
}

export function checkMatchWinner(ctScore: number, tScore: number): Team | null {
  if (ctScore >= MATCH_CONSTANTS.WIN_ROUNDS_TARGET) return 'CT';
  if (tScore >= MATCH_CONSTANTS.WIN_ROUNDS_TARGET) return 'T';
  return null;
}
