export type Team = 'CT' | 'T';
export type Language = 'ru' | 'en';
export type ControlMode = 'auto' | 'touch' | 'desktop';
export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';
export type BotDifficulty = 'easy' | 'normal' | 'hard';
export type MapId = 'sandstorm' | 'depot' | 'arctic';

export type WeaponId =
  | 'usp'
  | 'glock'
  | 'deagle'
  | 'mp9'
  | 'p90'
  | 'ak47'
  | 'm4a1'
  | 'awp'
  | 'knife';

export type WeaponCategory = 'pistol' | 'smg' | 'rifle' | 'melee';
export type WeaponSlot = 'primary' | 'secondary' | 'melee';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  slot: WeaponSlot;
  teamRestriction?: Team;
  price: number;
  killAward: number;
  damage: number;
  armorPenetration: number;
  headshotMult: number;
  wallbangMult: number;
  fireRate: number; // shots per second
  automatic: boolean;
  magSize: number;
  reserveMax: number;
  reloadTime: number; // seconds
  moveSpeed: number; // m/s while holding
  baseSpread: number; // radians at rest
  moveSpreadFactor: number; // additional spread per m/s
  airSpread: number; // additional spread while airborne
  crouchSpreadMult: number;
  scopedSpread?: number;
  hasScope?: boolean;
  recoilDecayRate: number;
  // [pitchUpRad, yawSideRad] per consecutive shot
  recoilPattern: ReadonlyArray<readonly [number, number]>;
}

export type RoundPhase = 'buy' | 'live' | 'planted' | 'roundEnd';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type BoxMaterialKind = 'sandstone' | 'concrete' | 'wood' | 'metal';

export interface MapBox {
  id: string;
  x: number; // center x
  y: number; // bottom y
  z: number; // center z
  w: number; // width (x)
  h: number; // height (y)
  d: number; // depth (z)
  material: BoxMaterialKind;
  penetrable: boolean;
  blocksSight?: boolean;
  isRamp?: boolean;
  label?: string;
}

export interface BombsiteZone {
  id: 'A' | 'B';
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface CombatantStats {
  id: string;
  name: string;
  team: Team;
  isPlayer: boolean;
  isBot?: boolean;
  alive: boolean;
  hp: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  kills: number;
  deaths: number;
  assists: number;
  cash: number;
  weaponId: WeaponId;
  skinId?: string | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface KillFeedItem {
  id: number;
  killerName: string;
  killerTeam: Team;
  victimName: string;
  victimTeam: Team;
  weaponId: WeaponId;
  headshot: boolean;
  wallbang: boolean;
  timestamp: number;
}

export interface BombHudState {
  status: 'carried' | 'dropped' | 'planting' | 'planted' | 'defusing' | 'defused' | 'exploded';
  site: 'A' | 'B' | null;
  fuseRemaining: number;
  actionProgress: number; // 0..1
  x: number;
  z: number;
  carrierId: string | null;
}

export interface PlayerHudSnapshot {
  alive: boolean;
  hp: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  cash: number;
  activeSlot: WeaponSlot | 'c4';
  primaryWeapon: WeaponId | null;
  secondaryWeapon: WeaponId;
  hasC4: boolean;
  magAmmo: number;
  reserveAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
  isScoped: boolean;
  isCrouching: boolean;
  inBuyZone: boolean;
  inBombSite: 'A' | 'B' | null;
  canPlant: boolean;
  canDefuse: boolean;
  spreadRadiusPx: number;
  hitmarkerTimer: number;
  hitmarkerHeadshot: boolean;
  damageFlashTimer: number;
  damageDirectionAngle: number | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  spectatingId: string | null;
  spectatingName: string | null;
}

export interface MatchHudSnapshot {
  screen: GameScreenState;
  mapId: MapId;
  playerTeam: Team;
  ctScore: number;
  tScore: number;
  roundNumber: number;
  maxRounds: number;
  roundPhase: RoundPhase;
  phaseTimeLeft: number;
  buyTimeLeft: number;
  roundWinner: Team | null;
  roundEndReason: string | null;
  matchWinner: Team | null;
  bomb: BombHudState;
  player: PlayerHudSnapshot;
  combatants: CombatantStats[];
  killFeed: KillFeedItem[];
  pointerLocked: boolean;
  isLanMode?: boolean;
}

export type TouchButtonId =
  | 'fire'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'scope'
  | 'switchWeapon'
  | 'useBomb'
  | 'buy';

export interface TouchButtonLayout {
  id: TouchButtonId;
  rightPct: number; // distance from right edge in % (or leftPct when onLeft)
  bottomPct: number; // distance from bottom edge in %
  sizePx: number;
  opacity: number;
  onLeft?: boolean;
}

export interface HudLayoutConfig {
  sensitivity: number;
  leftHanded: boolean;
  buttons: Record<TouchButtonId, TouchButtonLayout>;
}

export interface LanNetworkInfo {
  port: number;
  lanUrls: string[];
}

export interface LanRoomSummary {
  code: string;
  hostName: string;
  mapId: MapId;
  humanCount: number;
  maxHumans: number;
  fillBots: boolean;
  ctCount: number;
  tCount: number;
  ctScore: number;
  tScore: number;
  status: 'lobby' | 'playing' | 'gameover';
}

export interface LanLobbyPlayer {
  id: string;
  name: string;
  team: Team;
  isHost: boolean;
  connected: boolean;
}

export interface LanLobbyState {
  code: string;
  hostId: string;
  mapId: MapId;
  fillBots: boolean;
  botDifficulty: BotDifficulty;
  status: 'lobby' | 'playing' | 'gameover';
  players: LanLobbyPlayer[];
}

export interface LanShotFxEvent {
  shooterId: string;
  shooterTeam: Team;
  weaponId: WeaponId;
  start: Vec3;
  end: Vec3;
  hitActorId: string | null;
  headshot: boolean;
  wallbang: boolean;
  mapHitPoint: Vec3 | null;
  mapHitNormal: Vec3 | null;
}

export interface LanActorSnapshot extends CombatantStats {
  pitch: number;
  crouching: boolean;
  grounded: boolean;
  activeSlot: WeaponSlot | 'c4';
  primaryWeapon: WeaponId | null;
  secondaryWeapon: WeaponId;
  hasC4: boolean;
  magAmmoPrimary: number;
  magAmmoSecondary: number;
  reserveAmmoPrimary: number;
  reserveAmmoSecondary: number;
  reloadTimer: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
}

export interface LanMatchSnapshot {
  roomCode: string;
  mapId: MapId;
  status: 'lobby' | 'playing' | 'gameover';
  ctScore: number;
  tScore: number;
  roundNumber: number;
  maxRounds: number;
  roundPhase: RoundPhase;
  phaseTimeLeft: number;
  buyTimeLeft: number;
  roundWinner: Team | null;
  roundEndReason: string | null;
  matchWinner: Team | null;
  bomb: BombHudState;
  killFeed: KillFeedItem[];
  actors: LanActorSnapshot[];
}

