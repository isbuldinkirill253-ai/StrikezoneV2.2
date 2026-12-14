import {
  BOT_DIFFICULTY_PROFILES,
  computeBotSteering,
  findWaypointPath,
  nearestWaypointId,
  raycastOpposingActors,
  type TacticalActorRef,
} from '../game/botAi';
import {
  MATCH_CONSTANTS,
  buyArmorHelmet,
  buyDefuseKit,
  buyWeapon,
  checkMatchWinner,
  clampCash,
  evaluateRoundOutcome,
  getDefaultPistol,
  getLossBonus,
  type LoadoutState,
} from '../game/economy';
import {
  getBombsiteAt,
  getMapDef,
  isPointInBuyZone,
} from '../game/mapData';
import {
  PLAYER_EYE_CROUCH,
  PLAYER_EYE_STAND,
  PLAYER_HEIGHT_STAND,
  PLAYER_RADIUS,
  resolvePlayerMovement,
  traceBulletThroughMap,
} from '../game/physics';
import type {
  BombHudState,
  BotDifficulty,
  KillFeedItem,
  LanActorSnapshot,
  LanLobbyPlayer,
  LanLobbyState,
  LanMatchSnapshot,
  LanRoomSummary,
  LanShotFxEvent,
  MapId,
  RoundPhase,
  Team,
  Vec3,
  WeaponId,
  WeaponSlot,
} from '../game/types';
import { WEAPONS, computeBulletDamage, computeShotSpread } from '../game/weapons';

const CT_BOT_NAMES = ['Ghost', 'Vanguard', 'Atlas', 'Kestrel', 'Cipher'];
const T_BOT_NAMES = ['Viper', 'Mirage', 'Jackal', 'Cinder', 'Raptor'];

interface ServerActor extends TacticalActorRef {
  name: string;
  isBot: boolean;
  hp: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  cash: number;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  grounded: boolean;
  primaryWeapon: WeaponId | null;
  secondaryWeapon: WeaponId;
  activeSlot: WeaponSlot | 'c4';
  equippedSkins: Partial<Record<WeaponId, string>>;
  magAmmo: Record<'primary' | 'secondary', number>;
  reserveAmmo: Record<'primary' | 'secondary', number>;
  fireCooldown: number;
  reloadTimer: number;
  consecutiveShots: number;
  recoilResetTimer: number;
  useHeld: boolean;
}

export interface RoomMember {
  id: string;
  name: string;
  team: Team;
  connected: boolean;
  equippedSkins: Partial<Record<WeaponId, string>>;
}

export interface RoomCallbacks {
  onShotFx: (fx: LanShotFxEvent) => void;
  onRoundEnd: (winner: Team, reason: string) => void;
}

export class LanRoom {
  public readonly code: string;
  public hostId: string;
  public fillBots: boolean;
  public botDifficulty: BotDifficulty;
  public mapId: MapId;
  public status: 'lobby' | 'playing' | 'gameover' = 'lobby';
  public members = new Map<string, RoomMember>();

  private ctScore = 0;
  private tScore = 0;
  private ctLossStreak = 0;
  private tLossStreak = 0;
  private roundNumber = 1;
  private roundPhase: RoundPhase = 'buy';
  private phaseTimeLeft: number = MATCH_CONSTANTS.ROUND_LIVE_SECONDS;
  private buyTimeLeft: number = MATCH_CONSTANTS.BUY_PHASE_SECONDS;
  private roundWinner: Team | null = null;
  private roundEndReason: string | null = null;
  private matchWinner: Team | null = null;

  private actors: ServerActor[] = [];
  private actorMap = new Map<string, ServerActor>();
  private killFeed: KillFeedItem[] = [];
  private killFeedSeq = 1;
  private bombActionTimer = 0;
  private bomb: BombHudState = {
    status: 'carried',
    site: null,
    fuseRemaining: MATCH_CONSTANTS.BOMB_FUSE_SECONDS,
    actionProgress: 0,
    x: 0,
    z: 0,
    carrierId: null,
  };

  private callbacks?: RoomCallbacks;

  constructor(
    code: string,
    hostId: string,
    hostName: string,
    hostTeam: Team = 'CT',
    fillBots = true,
    callbacks?: RoomCallbacks,
    botDifficulty: BotDifficulty = 'normal',
    hostSkins: Partial<Record<WeaponId, string>> = {},
    mapId: MapId = 'sandstorm'
  ) {
    this.code = code;
    this.hostId = hostId;
    this.fillBots = fillBots;
    this.botDifficulty = botDifficulty;
    this.mapId = mapId;
    this.callbacks = callbacks;
    this.members.set(hostId, {
      id: hostId,
      name: hostName.slice(0, 18) || 'Player',
      team: hostTeam,
      connected: true,
      equippedSkins: { ...hostSkins },
    });
  }

  public addOrReconnectMember(
    id: string,
    name: string,
    equippedSkins?: Partial<Record<WeaponId, string>>
  ): { ok: boolean; error?: string } {
    const cleanName = name.trim().slice(0, 18) || 'Player';
    const existing = this.members.get(id);
    if (existing) {
      existing.name = cleanName;
      existing.connected = true;
      if (equippedSkins) existing.equippedSkins = { ...equippedSkins };
      const actor = this.actorMap.get(id);
      if (actor) {
        actor.name = cleanName;
        if (equippedSkins) actor.equippedSkins = { ...equippedSkins };
      }
      return { ok: true };
    }

    if (this.members.size >= 10) {
      return { ok: false, error: 'Room is full (10/10)' };
    }

    let ctCount = 0;
    let tCount = 0;
    for (const m of this.members.values()) {
      if (m.team === 'CT') ctCount++;
      else tCount++;
    }
    const team: Team = ctCount <= tCount ? 'CT' : 'T';
    if ((team === 'CT' && ctCount >= 5) || (team === 'T' && tCount >= 5)) {
      return { ok: false, error: 'Teams are full' };
    }

    this.members.set(id, {
      id,
      name: cleanName,
      team,
      connected: true,
      equippedSkins: equippedSkins ? { ...equippedSkins } : {},
    });
    return { ok: true };
  }

  public setMemberSkins(id: string, equippedSkins: Partial<Record<WeaponId, string>>): void {
    const m = this.members.get(id);
    if (m) m.equippedSkins = { ...equippedSkins };
    const a = this.actorMap.get(id);
    if (a) a.equippedSkins = { ...equippedSkins };
  }

  public removeMember(id: string): boolean {
    const existed = this.members.delete(id);
    if (!existed) return false;
    if (this.members.size === 0) return true;

    if (this.hostId === id) {
      const next = Array.from(this.members.values()).find((m) => m.connected) || Array.from(this.members.values())[0];
      if (next) this.hostId = next.id;
    }

    // Remove or demote actor if match running
    const actor = this.actorMap.get(id);
    if (actor) {
      actor.isBot = true;
      actor.name = `${actor.name} (Bot)`;
    }
    return true;
  }

  public markDisconnected(id: string): void {
    const m = this.members.get(id);
    if (m) m.connected = false;
  }

  public switchTeam(id: string, target?: Team): boolean {
    if (this.status === 'playing') return false;
    const member = this.members.get(id);
    if (!member) return false;
    const nextTeam: Team = target ?? (member.team === 'CT' ? 'T' : 'CT');
    if (nextTeam === member.team) return true;
    const teamCount = Array.from(this.members.values()).filter((m) => m.team === nextTeam).length;
    if (teamCount >= 5) return false;
    member.team = nextTeam;
    return true;
  }

  public startMatch(): { ok: boolean; error?: string } {
    this.ctScore = 0;
    this.tScore = 0;
    this.ctLossStreak = 0;
    this.tLossStreak = 0;
    this.roundNumber = 1;
    this.roundWinner = null;
    this.roundEndReason = null;
    this.matchWinner = null;
    this.killFeed = [];
    this.actors = [];
    this.actorMap.clear();

    const ctMembers = Array.from(this.members.values()).filter((m) => m.team === 'CT');
    const tMembers = Array.from(this.members.values()).filter((m) => m.team === 'T');

    if (!this.fillBots && (ctMembers.length === 0 || tMembers.length === 0)) {
      return { ok: false, error: 'Need at least 1 player per team (or enable bots)' };
    }

    const mapDef = getMapDef(this.mapId);
    const createActor = (
      id: string,
      name: string,
      team: Team,
      isBot: boolean,
      spawnIdx: number,
      equippedSkins: Partial<Record<WeaponId, string>> = {}
    ): ServerActor => {
      const spawn = team === 'CT' ? mapDef.ctSpawns[spawnIdx] : mapDef.tSpawns[spawnIdx];
      const pistol = getDefaultPistol(team);
      const spec = WEAPONS[pistol];
      const actor: ServerActor = {
        id,
        name,
        team,
        isBot,
        alive: true,
        pos: { x: spawn.x, y: spawn.y, z: spawn.z },
        vel: { x: 0, y: 0, z: 0 },
        yaw: spawn.yaw,
        pitch: 0,
        grounded: true,
        crouching: false,
        hp: 100,
        armor: 0,
        hasHelmet: false,
        hasDefuseKit: false,
        cash: MATCH_CONSTANTS.STARTING_CASH,
        kills: 0,
        deaths: 0,
        assists: 0,
        headshots: 0,
        shotsFired: 0,
        shotsHit: 0,
        primaryWeapon: null,
        secondaryWeapon: pistol,
        activeSlot: 'secondary',
        equippedSkins,
        hasC4: false,
        magAmmo: { primary: 0, secondary: spec.magSize },
        reserveAmmo: { primary: 0, secondary: spec.reserveMax },
        fireCooldown: 0,
        reloadTimer: 0,
        consecutiveShots: 0,
        recoilResetTimer: 0,
        useHeld: false,
        waypointPath: [],
        targetSite: spawnIdx % 2 === 0 ? 'A' : 'B',
        aiReactionTimer: 0.45,
        aiStrafeDir: spawnIdx % 2 === 0 ? 1 : -1,
        aiStrafeTimer: 1.0,
        aiBurstShots: 0,
        aiBurstPauseTimer: 0,
        stuckTimer: 0,
        lastProgressPos: { x: spawn.x, y: spawn.y, z: spawn.z },
        patrolIndex: spawnIdx,
      };
      this.actors.push(actor);
      this.actorMap.set(id, actor);
      return actor;
    };

    let ctIdx = 0;
    for (const m of ctMembers) {
      createActor(m.id, m.name, 'CT', false, ctIdx++, m.equippedSkins);
    }
    if (this.fillBots) {
      while (ctIdx < 5) {
        createActor(`bot_ct_${ctIdx}`, CT_BOT_NAMES[ctIdx], 'CT', true, ctIdx);
        ctIdx++;
      }
    }

    let tIdx = 0;
    for (const m of tMembers) {
      createActor(m.id, m.name, 'T', false, tIdx++, m.equippedSkins);
    }
    if (this.fillBots) {
      while (tIdx < 5) {
        createActor(`bot_t_${tIdx}`, T_BOT_NAMES[tIdx], 'T', true, tIdx);
        tIdx++;
      }
    }

    this.status = 'playing';
    this.setupRound();
    return { ok: true };
  }

  private setupRound(): void {
    this.roundPhase = 'buy';
    this.buyTimeLeft = MATCH_CONSTANTS.BUY_PHASE_SECONDS;
    this.phaseTimeLeft = MATCH_CONSTANTS.ROUND_LIVE_SECONDS;
    this.roundWinner = null;
    this.roundEndReason = null;
    this.bombActionTimer = 0;

    let ctSlot = 0;
    let tSlot = 0;
    const tActors: ServerActor[] = [];
    const mapDef = getMapDef(this.mapId);

    for (const actor of this.actors) {
      const spawn = actor.team === 'CT' ? mapDef.ctSpawns[ctSlot++] : mapDef.tSpawns[tSlot++];
      actor.alive = true;
      actor.hp = 100;
      actor.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
      actor.vel = { x: 0, y: 0, z: 0 };
      actor.yaw = spawn.yaw;
      actor.pitch = 0;
      actor.crouching = false;
      actor.grounded = true;
      actor.fireCooldown = 0;
      actor.reloadTimer = 0;
      actor.consecutiveShots = 0;
      actor.hasC4 = false;
      actor.useHeld = false;
      actor.stuckTimer = 0;
      actor.lastProgressPos = { ...actor.pos };

      if (actor.primaryWeapon) {
        const pSpec = WEAPONS[actor.primaryWeapon];
        actor.magAmmo.primary = pSpec.magSize;
        actor.reserveAmmo.primary = pSpec.reserveMax;
        actor.activeSlot = 'primary';
      } else {
        actor.activeSlot = 'secondary';
      }
      const sSpec = WEAPONS[actor.secondaryWeapon];
      actor.magAmmo.secondary = sSpec.magSize;
      actor.reserveAmmo.secondary = sSpec.reserveMax;

      if (actor.team === 'T') {
        tActors.push(actor);
      } else if (actor.isBot) {
        this.botAutoBuy(actor);
      }
    }

    if (tActors.length > 0) {
      const humanTs = tActors.filter((a) => !a.isBot);
      const pool = humanTs.length > 0 ? humanTs : tActors;
      const carrier = pool[this.roundNumber % pool.length];
      carrier.hasC4 = true;
      this.bomb = {
        status: 'carried',
        site: null,
        fuseRemaining: MATCH_CONSTANTS.BOMB_FUSE_SECONDS,
        actionProgress: 0,
        x: carrier.pos.x,
        z: carrier.pos.z,
        carrierId: carrier.id,
      };
    }

    for (const tActor of tActors) {
      if (tActor.isBot) this.botAutoBuy(tActor);
    }

    const tRushSite: 'A' | 'B' = this.roundNumber % 2 === 1 ? 'A' : 'B';
    let botNum = 0;
    for (const actor of this.actors) {
      if (!actor.isBot) continue;
      botNum++;
      if (actor.team === 'T') {
        actor.targetSite = actor.hasC4 || Math.random() < 0.7 ? tRushSite : tRushSite === 'A' ? 'B' : 'A';
        const goalWp = actor.targetSite === 'A' ? 'a_site' : 'b_site';
        actor.waypointPath = findWaypointPath(
          nearestWaypointId(actor.pos.x, actor.pos.z, this.mapId),
          goalWp,
          this.mapId
        );
      } else {
        actor.targetSite = botNum % 2 === 0 ? 'A' : 'B';
        const goalWp = botNum === 2 ? 'ct_mid' : actor.targetSite === 'A' ? 'a_site' : 'b_site';
        actor.waypointPath = findWaypointPath(
          nearestWaypointId(actor.pos.x, actor.pos.z, this.mapId),
          goalWp,
          this.mapId
        );
      }
    }
  }

  private botAutoBuy(actor: ServerActor): void {
    let loadout: LoadoutState = {
      team: actor.team,
      cash: actor.cash,
      primaryWeapon: actor.primaryWeapon,
      secondaryWeapon: actor.secondaryWeapon,
      armor: actor.armor,
      hasHelmet: actor.hasHelmet,
      hasDefuseKit: actor.hasDefuseKit,
    };

    if (!loadout.primaryWeapon) {
      const rifle: WeaponId = actor.team === 'T' ? 'ak47' : 'm4a1';
      if (loadout.cash >= WEAPONS[rifle].price + 600) {
        const res = buyWeapon(loadout, rifle);
        if (res.ok) loadout = res.next;
      } else if (loadout.cash >= WEAPONS.mp9.price + 400) {
        const res = buyWeapon(loadout, 'mp9');
        if (res.ok) loadout = res.next;
      }
    }
    if (loadout.armor < 80) {
      const armRes = buyArmorHelmet(loadout);
      if (armRes.ok) loadout = armRes.next;
    }
    if (actor.team === 'CT' && !loadout.hasDefuseKit && loadout.cash >= 600) {
      const kitRes = buyDefuseKit(loadout);
      if (kitRes.ok) loadout = kitRes.next;
    }

    actor.cash = loadout.cash;
    actor.primaryWeapon = loadout.primaryWeapon;
    actor.secondaryWeapon = loadout.secondaryWeapon;
    actor.armor = loadout.armor;
    actor.hasHelmet = loadout.hasHelmet;
    actor.hasDefuseKit = loadout.hasDefuseKit;

    if (actor.primaryWeapon) {
      const spec = WEAPONS[actor.primaryWeapon];
      actor.magAmmo.primary = spec.magSize;
      actor.reserveAmmo.primary = spec.reserveMax;
      actor.activeSlot = 'primary';
    }
  }

  public handlePlayerInput(
    playerId: string,
    input: {
      pos: Vec3;
      vel: Vec3;
      yaw: number;
      pitch: number;
      crouching: boolean;
      grounded: boolean;
      activeSlot: WeaponSlot | 'c4';
    }
  ): void {
    if (this.status !== 'playing') return;
    const actor = this.actorMap.get(playerId);
    if (!actor || !actor.alive || actor.isBot) return;

    // During opening 3s pre-round freeze, only allow looking and slot swaps
    const inFreeze =
      this.roundPhase === 'buy' &&
      this.buyTimeLeft > MATCH_CONSTANTS.BUY_PHASE_SECONDS - MATCH_CONSTANTS.BUY_FREEZE_SECONDS;

    const bounds = getMapDef(this.mapId).bounds;
    if (!inFreeze) {
      actor.pos = {
        x: Math.max(bounds.minX + PLAYER_RADIUS, Math.min(bounds.maxX - PLAYER_RADIUS, input.pos.x)),
        y: Math.max(0, Math.min(6, input.pos.y)),
        z: Math.max(bounds.minZ + PLAYER_RADIUS, Math.min(bounds.maxZ - PLAYER_RADIUS, input.pos.z)),
      };
      actor.vel = {
        x: Math.max(-12, Math.min(12, input.vel.x)),
        y: Math.max(-25, Math.min(15, input.vel.y)),
        z: Math.max(-12, Math.min(12, input.vel.z)),
      };
    }

    actor.yaw = input.yaw;
    actor.pitch = Math.max(-Math.PI * 0.46, Math.min(Math.PI * 0.46, input.pitch));
    actor.crouching = Boolean(input.crouching);
    actor.grounded = Boolean(input.grounded);

    if (input.activeSlot === 'primary' && actor.primaryWeapon) actor.activeSlot = 'primary';
    else if (input.activeSlot === 'c4' && actor.hasC4) actor.activeSlot = 'c4';
    else if (input.activeSlot === 'melee' || input.activeSlot === 'secondary') {
      actor.activeSlot = input.activeSlot;
    }
  }

  public handlePlayerBuy(playerId: string, item: WeaponId | 'armor' | 'kit'): boolean {
    if (this.status !== 'playing') return false;
    const actor = this.actorMap.get(playerId);
    if (!actor || !actor.alive) return false;
    if (this.buyTimeLeft <= 0 || !isPointInBuyZone(actor.pos.x, actor.pos.z, actor.team, this.mapId)) {
      return false;
    }

    let loadout: LoadoutState = {
      team: actor.team,
      cash: actor.cash,
      primaryWeapon: actor.primaryWeapon,
      secondaryWeapon: actor.secondaryWeapon,
      armor: actor.armor,
      hasHelmet: actor.hasHelmet,
      hasDefuseKit: actor.hasDefuseKit,
    };

    if (item === 'armor') {
      const res = buyArmorHelmet(loadout);
      if (!res.ok) return false;
      loadout = res.next;
    } else if (item === 'kit') {
      const res = buyDefuseKit(loadout);
      if (!res.ok) return false;
      loadout = res.next;
    } else {
      const res = buyWeapon(loadout, item);
      if (!res.ok) return false;
      loadout = res.next;
      const spec = WEAPONS[item];
      if (spec.slot === 'primary') {
        actor.primaryWeapon = item;
        actor.magAmmo.primary = spec.magSize;
        actor.reserveAmmo.primary = spec.reserveMax;
        actor.activeSlot = 'primary';
      } else if (spec.slot === 'secondary') {
        actor.secondaryWeapon = item;
        actor.magAmmo.secondary = spec.magSize;
        actor.reserveAmmo.secondary = spec.reserveMax;
        actor.activeSlot = 'secondary';
      }
    }

    actor.cash = loadout.cash;
    actor.armor = loadout.armor;
    actor.hasHelmet = loadout.hasHelmet;
    actor.hasDefuseKit = loadout.hasDefuseKit;
    return true;
  }

  public handlePlayerReload(playerId: string): void {
    const actor = this.actorMap.get(playerId);
    if (!actor || !actor.alive || actor.reloadTimer > 0) return;
    if (actor.activeSlot !== 'primary' && actor.activeSlot !== 'secondary') return;
    const spec = this.getCurrentWeaponSpec(actor);
    const slot = actor.activeSlot;
    if (actor.magAmmo[slot] >= spec.magSize || actor.reserveAmmo[slot] <= 0) return;
    actor.reloadTimer = spec.reloadTime;
  }

  public handlePlayerBombUse(playerId: string, active: boolean): void {
    const actor = this.actorMap.get(playerId);
    if (!actor || !actor.alive) return;
    actor.useHeld = active;
  }

  public handlePlayerFire(
    playerId: string,
    payload: { origin: Vec3; dir: Vec3; activeSlot: WeaponSlot | 'c4'; isScoped: boolean }
  ): void {
    if (this.status !== 'playing' || this.roundPhase === 'roundEnd') return;
    const actor = this.actorMap.get(playerId);
    if (!actor || !actor.alive || actor.reloadTimer > 0 || actor.fireCooldown > 0) return;
    if (payload.activeSlot === 'c4') return;

    if (payload.activeSlot === 'primary' && actor.primaryWeapon) actor.activeSlot = 'primary';
    else if (payload.activeSlot === 'secondary' || payload.activeSlot === 'melee') actor.activeSlot = payload.activeSlot;

    const dirLen = Math.hypot(payload.dir.x, payload.dir.y, payload.dir.z);
    if (dirLen < 1e-4) return;
    const dir: Vec3 = {
      x: payload.dir.x / dirLen,
      y: payload.dir.y / dirLen,
      z: payload.dir.z / dirLen,
    };

    const eyeY = actor.pos.y + (actor.crouching ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND);
    const origin: Vec3 = {
      x: Math.abs(payload.origin.x - actor.pos.x) < 1.2 ? payload.origin.x : actor.pos.x,
      y: Math.abs(payload.origin.y - eyeY) < 1.0 ? payload.origin.y : eyeY,
      z: Math.abs(payload.origin.z - actor.pos.z) < 1.2 ? payload.origin.z : actor.pos.z,
    };

    this.executeShot(actor, origin, dir);
  }

  private getCurrentWeaponSpec(actor: ServerActor) {
    if (actor.activeSlot === 'primary' && actor.primaryWeapon) return WEAPONS[actor.primaryWeapon];
    if (actor.activeSlot === 'secondary') return WEAPONS[actor.secondaryWeapon];
    return WEAPONS.knife;
  }

  private executeShot(actor: ServerActor, origin: Vec3, dir: Vec3): void {
    const spec = this.getCurrentWeaponSpec(actor);
    if (spec.slot !== 'melee') {
      const slot = spec.slot;
      if (actor.magAmmo[slot] <= 0) return;
      actor.magAmmo[slot]--;
    }

    actor.fireCooldown = 1 / spec.fireRate;
    actor.consecutiveShots++;
    actor.recoilResetTimer = 0.34;
    actor.shotsFired++;

    const maxRange = spec.slot === 'melee' ? 2.4 : 135;
    const mapTrace = traceBulletThroughMap(origin, dir, maxRange, getMapDef(this.mapId).boxes);
    const actorHit = raycastOpposingActors(origin, dir, actor.team, mapTrace.stopDistance, this.actors);

    const hitDist = actorHit ? actorHit.distance : mapTrace.stopDistance;
    const endPoint: Vec3 = {
      x: origin.x + dir.x * hitDist,
      y: origin.y + dir.y * hitDist,
      z: origin.z + dir.z * hitDist,
    };

    let penetratedWood = false;
    if (actorHit) {
      const target = actorHit.actor;
      actor.shotsHit++;
      penetratedWood = mapTrace.wallbangThroughDist !== null && hitDist > mapTrace.wallbangThroughDist;
      const dmg = computeBulletDamage({
        weapon: spec,
        targetArmor: target.armor,
        targetHasHelmet: target.hasHelmet,
        isHeadshot: actorHit.isHeadshot,
        penetratedWood,
        distanceMeters: hitDist,
      });

      target.armor = Math.max(0, target.armor - dmg.armorDamage);
      target.hp = Math.max(0, target.hp - dmg.hpDamage);

      if (target.hp <= 0) {
        this.eliminate(actor, target, spec.id, actorHit.isHeadshot, penetratedWood);
      }
    }

    this.callbacks?.onShotFx({
      shooterId: actor.id,
      shooterTeam: actor.team,
      weaponId: spec.id,
      start: origin,
      end: endPoint,
      hitActorId: actorHit ? actorHit.actor.id : null,
      headshot: actorHit ? actorHit.isHeadshot : false,
      wallbang: penetratedWood,
      mapHitPoint: !actorHit && mapTrace.finalHit ? mapTrace.finalHit.point : null,
      mapHitNormal: !actorHit && mapTrace.finalHit ? mapTrace.finalHit.normal : null,
    });
  }

  private eliminate(
    killer: ServerActor,
    victim: ServerActor,
    weaponId: WeaponId,
    headshot: boolean,
    wallbang: boolean
  ): void {
    victim.alive = false;
    victim.deaths++;
    killer.kills++;
    if (headshot) killer.headshots++;
    const reward = WEAPONS[weaponId]?.killAward ?? MATCH_CONSTANTS.KILL_REWARD_DEFAULT;
    killer.cash = clampCash(killer.cash + reward);

    if (victim.hasC4) {
      victim.hasC4 = false;
      this.bomb.status = 'dropped';
      this.bomb.x = victim.pos.x;
      this.bomb.z = victim.pos.z;
      this.bomb.carrierId = null;
    }

    this.killFeed.unshift({
      id: this.killFeedSeq++,
      killerName: killer.name,
      killerTeam: killer.team,
      victimName: victim.name,
      victimTeam: victim.team,
      weaponId,
      headshot,
      wallbang,
      timestamp: Date.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.length = 5;
  }

  public step(dt: number): void {
    if (this.status !== 'playing') return;

    if (this.buyTimeLeft > 0) {
      this.buyTimeLeft = Math.max(0, this.buyTimeLeft - dt);
      if (
        this.roundPhase === 'buy' &&
        this.buyTimeLeft <= MATCH_CONSTANTS.BUY_PHASE_SECONDS - MATCH_CONSTANTS.BUY_FREEZE_SECONDS
      ) {
        this.roundPhase = 'live';
      }
    }

    if (this.roundPhase === 'live' || this.roundPhase === 'buy') {
      this.phaseTimeLeft = Math.max(0, this.phaseTimeLeft - dt);
    } else if (this.roundPhase === 'planted') {
      this.bomb.fuseRemaining = Math.max(0, this.bomb.fuseRemaining - dt);
      this.phaseTimeLeft = this.bomb.fuseRemaining;
      if (this.bomb.fuseRemaining <= 0) {
        this.bomb.status = 'exploded';
      }
    } else if (this.roundPhase === 'roundEnd') {
      this.phaseTimeLeft = Math.max(0, this.phaseTimeLeft - dt);
      if (this.phaseTimeLeft <= 0) {
        const winner = checkMatchWinner(this.ctScore, this.tScore);
        if (winner) {
          this.matchWinner = winner;
          this.status = 'gameover';
          return;
        }
        this.roundNumber++;
        this.setupRound();
        return;
      }
    }

    for (const actor of this.actors) {
      if (!actor.alive) continue;
      if (actor.fireCooldown > 0) actor.fireCooldown = Math.max(0, actor.fireCooldown - dt);
      if (actor.recoilResetTimer > 0) {
        actor.recoilResetTimer = Math.max(0, actor.recoilResetTimer - dt);
        if (actor.recoilResetTimer <= 0) actor.consecutiveShots = 0;
      }
      if (actor.reloadTimer > 0) {
        actor.reloadTimer = Math.max(0, actor.reloadTimer - dt);
        if (actor.reloadTimer <= 0 && (actor.activeSlot === 'primary' || actor.activeSlot === 'secondary')) {
          const spec = this.getCurrentWeaponSpec(actor);
          const slot = actor.activeSlot;
          const needed = spec.magSize - actor.magAmmo[slot];
          const load = Math.min(needed, actor.reserveAmmo[slot]);
          actor.magAmmo[slot] += load;
          actor.reserveAmmo[slot] -= load;
        }
      }

      if (actor.isBot) {
        this.stepBot(actor, dt);
      }
    }

    if (this.roundPhase === 'live' || this.roundPhase === 'buy' || this.roundPhase === 'planted') {
      this.updateBombLogic(dt);
    }

    if (this.roundPhase !== 'roundEnd') {
      const ctAlive = this.actors.filter((a) => a.team === 'CT' && a.alive).length;
      const tAlive = this.actors.filter((a) => a.team === 'T' && a.alive).length;
      const outcome = evaluateRoundOutcome({
        ctAlive,
        tAlive,
        bombStatus: this.bomb.status,
        roundTimeLeft: this.phaseTimeLeft,
      });
      if (outcome.ended && outcome.winner) {
        this.finishRound(outcome.winner, outcome.reason || 'eliminated');
      }
    }
  }

  private stepBot(bot: ServerActor, dt: number): void {
    if (this.roundPhase === 'buy') return;

    const profile = BOT_DIFFICULTY_PROFILES[this.botDifficulty];
    const mapDef = getMapDef(this.mapId);
    const steering = computeBotSteering(
      bot,
      this.actors,
      this.bomb,
      this.roundPhase,
      dt,
      this.botDifficulty,
      this.mapId
    );
    const spec = this.getCurrentWeaponSpec(bot);

    if (steering.wantsFire && bot.reloadTimer <= 0 && bot.fireCooldown <= 0) {
      if (bot.activeSlot !== 'melee' && bot.magAmmo[bot.activeSlot as 'primary' | 'secondary'] <= 0) {
        this.handlePlayerReload(bot.id);
      } else {
        const horizSpeed = Math.hypot(bot.vel.x, bot.vel.z);
        const spread = computeShotSpread({
          weapon: spec,
          horizontalSpeed: horizSpeed,
          isGrounded: bot.grounded,
          isCrouching: bot.crouching,
          isScoped: false,
          consecutiveShots: bot.consecutiveShots,
        });
        const errYaw = (Math.random() - 0.5) * 2 * profile.aimErrorRad;
        const errPitch = (Math.random() - 0.5) * 2 * profile.aimErrorRad;
        const aimYaw = bot.yaw + errYaw + (Math.random() - 0.5) * 2 * spread;
        const aimPitch = bot.pitch + errPitch + (Math.random() - 0.5) * 2 * spread;
        const cp = Math.cos(aimPitch);
        const dir: Vec3 = {
          x: -Math.sin(aimYaw) * cp,
          y: Math.sin(aimPitch),
          z: -Math.cos(aimYaw) * cp,
        };
        const origin: Vec3 = { x: bot.pos.x, y: bot.pos.y + PLAYER_EYE_STAND, z: bot.pos.z };
        this.executeShot(bot, origin, dir);
      }
    }

    const targetSpeed = spec.moveSpeed * steering.speedMult;
    const blend = 1 - Math.exp(-10 * dt);
    bot.vel.x += (steering.moveX * targetSpeed - bot.vel.x) * blend;
    bot.vel.z += (steering.moveZ * targetSpeed - bot.vel.z) * blend;
    bot.vel.y -= 18.5 * dt;

    const resolved = resolvePlayerMovement(
      bot.pos,
      bot.vel,
      dt,
      PLAYER_RADIUS,
      PLAYER_HEIGHT_STAND,
      mapDef.boxes,
      mapDef.bounds
    );
    bot.pos = resolved.pos;
    bot.vel = resolved.vel;
    bot.grounded = resolved.grounded;
  }

  private updateBombLogic(dt: number): void {
    if (this.bomb.status === 'dropped') {
      for (const actor of this.actors) {
        if (actor.alive && actor.team === 'T') {
          if (Math.hypot(actor.pos.x - this.bomb.x, actor.pos.z - this.bomb.z) < 1.65) {
            actor.hasC4 = true;
            this.bomb.status = 'carried';
            this.bomb.carrierId = actor.id;
            break;
          }
        }
      }
    }

    if (this.bomb.status === 'carried' && this.bomb.carrierId) {
      const carrier = this.actorMap.get(this.bomb.carrierId);
      if (carrier && carrier.alive) {
        this.bomb.x = carrier.pos.x;
        this.bomb.z = carrier.pos.z;
      }
    }

    if (this.roundPhase === 'live' && (this.bomb.status === 'carried' || this.bomb.status === 'planting')) {
      const carrier = this.bomb.carrierId ? this.actorMap.get(this.bomb.carrierId) : null;
      if (carrier && carrier.alive) {
        const site = getBombsiteAt(carrier.pos.x, carrier.pos.z, this.mapId);
        const wantsPlant = carrier.isBot ? site !== null : carrier.useHeld;
        if (site && wantsPlant) {
          this.bomb.status = 'planting';
          this.bomb.site = site;
          this.bombActionTimer += dt;
          this.bomb.actionProgress = Math.min(1, this.bombActionTimer / MATCH_CONSTANTS.BOMB_PLANT_SECONDS);
          if (this.bombActionTimer >= MATCH_CONSTANTS.BOMB_PLANT_SECONDS) {
            carrier.hasC4 = false;
            carrier.cash = clampCash(carrier.cash + MATCH_CONSTANTS.BOMB_PLANT_BONUS);
            this.roundPhase = 'planted';
            this.bomb.status = 'planted';
            this.bomb.actionProgress = 0;
            this.bomb.fuseRemaining = MATCH_CONSTANTS.BOMB_FUSE_SECONDS;
            this.bomb.x = carrier.pos.x;
            this.bomb.z = carrier.pos.z;
            this.bomb.carrierId = null;
            this.bombActionTimer = 0;
          }
        } else {
          this.bomb.status = 'carried';
          this.bombActionTimer = 0;
          this.bomb.actionProgress = 0;
        }
      }
    }

    if (this.roundPhase === 'planted' && (this.bomb.status === 'planted' || this.bomb.status === 'defusing')) {
      let activeDefuser: ServerActor | null = null;
      for (const actor of this.actors) {
        if (!actor.alive || actor.team !== 'CT') continue;
        const dist = Math.hypot(actor.pos.x - this.bomb.x, actor.pos.z - this.bomb.z);
        if (dist <= 2.4 && (actor.isBot ? true : actor.useHeld)) {
          activeDefuser = actor;
          break;
        }
      }

      if (activeDefuser) {
        this.bomb.status = 'defusing';
        const needed = activeDefuser.hasDefuseKit
          ? MATCH_CONSTANTS.BOMB_DEFUSE_SECONDS_WITH_KIT
          : MATCH_CONSTANTS.BOMB_DEFUSE_SECONDS_NO_KIT;
        this.bombActionTimer += dt;
        this.bomb.actionProgress = Math.min(1, this.bombActionTimer / needed);
        if (this.bombActionTimer >= needed) {
          this.bomb.status = 'defused';
          activeDefuser.cash = clampCash(activeDefuser.cash + MATCH_CONSTANTS.BOMB_DEFUSE_BONUS);
          this.bombActionTimer = 0;
          this.bomb.actionProgress = 0;
        }
      } else {
        this.bomb.status = 'planted';
        this.bombActionTimer = 0;
        this.bomb.actionProgress = 0;
      }
    }
  }

  private finishRound(winner: Team, reason: string): void {
    this.roundPhase = 'roundEnd';
    this.phaseTimeLeft = MATCH_CONSTANTS.ROUND_END_SECONDS;
    this.roundWinner = winner;
    this.roundEndReason = reason;

    if (winner === 'CT') {
      this.ctScore++;
      this.ctLossStreak = 0;
      this.tLossStreak++;
    } else {
      this.tScore++;
      this.tLossStreak = 0;
      this.ctLossStreak++;
    }

    const winBonus =
      reason === 'exploded' || reason === 'defused'
        ? MATCH_CONSTANTS.ROUND_BOMB_WIN_REWARD
        : MATCH_CONSTANTS.ROUND_WIN_REWARD;

    for (const actor of this.actors) {
      if (actor.team === winner) {
        actor.cash = clampCash(actor.cash + winBonus);
      } else {
        const streak = actor.team === 'CT' ? this.ctLossStreak : this.tLossStreak;
        actor.cash = clampCash(actor.cash + getLossBonus(streak));
      }
    }

    this.callbacks?.onRoundEnd(winner, reason);
  }

  public getLobbyState(): LanLobbyState {
    const players: LanLobbyPlayer[] = Array.from(this.members.values()).map((m) => ({
      id: m.id,
      name: m.name,
      team: m.team,
      isHost: m.id === this.hostId,
      connected: m.connected,
    }));
    return {
      code: this.code,
      hostId: this.hostId,
      fillBots: this.fillBots,
      botDifficulty: this.botDifficulty,
      mapId: this.mapId,
      status: this.status,
      players,
    };
  }

  public getSummary(): LanRoomSummary {
    const host = this.members.get(this.hostId);
    let ctCount = 0;
    let tCount = 0;
    for (const m of this.members.values()) {
      if (m.team === 'CT') ctCount++;
      else tCount++;
    }
    return {
      code: this.code,
      hostName: host?.name || 'Host',
      humanCount: this.members.size,
      maxHumans: 10,
      fillBots: this.fillBots,
      mapId: this.mapId,
      ctCount,
      tCount,
      ctScore: this.ctScore,
      tScore: this.tScore,
      status: this.status,
    };
  }

  public getMatchSnapshot(): LanMatchSnapshot {
    const actors: LanActorSnapshot[] = this.actors.map((a) => {
      const heldId: WeaponId =
        a.activeSlot === 'primary' && a.primaryWeapon
          ? a.primaryWeapon
          : a.activeSlot === 'melee'
          ? 'knife'
          : a.secondaryWeapon;
      return {
        id: a.id,
        name: a.name,
        team: a.team,
        isPlayer: !a.isBot,
        isBot: a.isBot,
        alive: a.alive,
        hp: Math.round(a.hp),
        armor: Math.round(a.armor),
        hasHelmet: a.hasHelmet,
        hasDefuseKit: a.hasDefuseKit,
        kills: a.kills,
        deaths: a.deaths,
        assists: a.assists,
        cash: a.cash,
        weaponId: a.primaryWeapon || a.secondaryWeapon,
        skinId: a.equippedSkins[heldId] ?? null,
        x: a.pos.x,
        y: a.pos.y,
        z: a.pos.z,
        yaw: a.yaw,
        pitch: a.pitch,
        crouching: a.crouching,
        grounded: a.grounded,
        activeSlot: a.activeSlot,
        primaryWeapon: a.primaryWeapon,
        secondaryWeapon: a.secondaryWeapon,
        hasC4: a.hasC4,
        magAmmoPrimary: a.magAmmo.primary,
        magAmmoSecondary: a.magAmmo.secondary,
        reserveAmmoPrimary: a.reserveAmmo.primary,
        reserveAmmoSecondary: a.reserveAmmo.secondary,
        reloadTimer: a.reloadTimer,
        headshots: a.headshots,
        shotsFired: a.shotsFired,
        shotsHit: a.shotsHit,
      };
    });

    return {
      roomCode: this.code,
      mapId: this.mapId,
      status: this.status,
      ctScore: this.ctScore,
      tScore: this.tScore,
      roundNumber: this.roundNumber,
      maxRounds: MATCH_CONSTANTS.WIN_ROUNDS_TARGET,
      roundPhase: this.roundPhase,
      phaseTimeLeft: this.phaseTimeLeft,
      buyTimeLeft: this.buyTimeLeft,
      roundWinner: this.roundWinner,
      roundEndReason: this.roundEndReason,
      matchWinner: this.matchWinner,
      bomb: { ...this.bomb },
      killFeed: [...this.killFeed],
      actors,
    };
  }
}
