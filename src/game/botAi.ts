import { getBombsiteAt, getMapDef } from './mapData';
import {
  PLAYER_EYE_CROUCH,
  PLAYER_EYE_STAND,
  PLAYER_HEIGHT_CROUCH,
  PLAYER_HEIGHT_STAND,
  hasLineOfSight,
} from './physics';
import type { BombHudState, BotDifficulty, MapId, RoundPhase, Team, Vec3 } from './types';

export interface BotDifficultyProfile {
  visionRange: number;
  reactionMin: number;
  reactionMax: number;
  turnSpeedRad: number;
  aimErrorRad: number;
  burstMaxShots: number;
  burstPauseSec: number;
  aimChestOffset: number; // height offset below head toward center mass
  moveSpeedScale: number;
}

export const BOT_DIFFICULTY_PROFILES: Record<BotDifficulty, BotDifficultyProfile> = {
  easy: {
    visionRange: 25,
    reactionMin: 0.68,
    reactionMax: 1.08,
    turnSpeedRad: 3.6,
    aimErrorRad: 0.088,
    burstMaxShots: 2,
    burstPauseSec: 0.42,
    aimChestOffset: 0.44,
    moveSpeedScale: 0.78,
  },
  normal: {
    visionRange: 33,
    reactionMin: 0.42,
    reactionMax: 0.72,
    turnSpeedRad: 5.5,
    aimErrorRad: 0.052,
    burstMaxShots: 3,
    burstPauseSec: 0.26,
    aimChestOffset: 0.36,
    moveSpeedScale: 0.86,
  },
  hard: {
    visionRange: 42,
    reactionMin: 0.24,
    reactionMax: 0.42,
    turnSpeedRad: 8.6,
    aimErrorRad: 0.025,
    burstMaxShots: 5,
    burstPauseSec: 0.14,
    aimChestOffset: 0.28,
    moveSpeedScale: 0.94,
  },
};

export interface TacticalActorRef {
  id: string;
  team: Team;
  alive: boolean;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  crouching: boolean;
  hasC4: boolean;
  waypointPath: string[];
  targetSite: 'A' | 'B';
  aiReactionTimer: number;
  aiStrafeDir: number;
  aiStrafeTimer: number;
  aiBurstShots?: number;
  aiBurstPauseTimer?: number;
  stuckTimer: number;
  lastProgressPos: Vec3;
  patrolIndex: number;
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function turnTowardAngle(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return normalizeAngle(current + Math.sign(diff) * maxStep);
}

export function findWaypointPath(
  startId: string,
  goalId: string,
  mapId: MapId = 'sandstorm'
): string[] {
  if (startId === goalId) return [goalId];
  const waypoints = getMapDef(mapId).waypoints;
  const queue: string[][] = [[startId]];
  const visited = new Set<string>([startId]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    const wp = waypoints[last];
    if (!wp) continue;
    for (const nextId of wp.neighbors) {
      if (nextId === goalId) {
        return [...path, nextId];
      }
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push([...path, nextId]);
      }
    }
  }
  return [goalId];
}

export function nearestWaypointId(x: number, z: number, mapId: MapId = 'sandstorm'): string {
  const waypoints = getMapDef(mapId).waypoints;
  let bestId = 'mid_center';
  let bestDist = Infinity;
  for (const wp of Object.values(waypoints)) {
    const d = (wp.x - x) ** 2 + (wp.z - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestId = wp.id;
    }
  }
  return bestId;
}

export function intersectRaySphere(
  origin: Vec3,
  dir: Vec3,
  center: Vec3,
  radius: number
): number | null {
  const ox = origin.x - center.x;
  const oy = origin.y - center.y;
  const oz = origin.z - center.z;
  const b = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0.05 ? t : null;
}

export function intersectRayCylinder(
  origin: Vec3,
  dir: Vec3,
  cx: number,
  minY: number,
  maxY: number,
  cz: number,
  radius: number
): number | null {
  const dx = dir.x;
  const dz = dir.z;
  const ox = origin.x - cx;
  const oz = origin.z - cz;
  const a = dx * dx + dz * dz;
  if (a < 1e-6) return null;
  const b = ox * dx + oz * dz;
  const c = ox * ox + oz * oz - radius * radius;
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0.05) return null;
  const hitY = origin.y + dir.y * t;
  if (hitY < minY || hitY > maxY) return null;
  return t;
}

export interface RayActorHit<T extends { alive: boolean; team: Team; pos: Vec3; crouching: boolean }> {
  actor: T;
  distance: number;
  isHeadshot: boolean;
}

export function raycastOpposingActors<
  T extends { alive: boolean; team: Team; pos: Vec3; crouching: boolean }
>(
  origin: Vec3,
  dir: Vec3,
  shooterTeam: Team,
  maxDist: number,
  actors: readonly T[]
): RayActorHit<T> | null {
  let hitActor: T | null = null;
  let hitDist = maxDist;
  let isHeadshot = false;

  for (const target of actors) {
    if (!target.alive || target.team === shooterTeam) continue;
    const tHeight = target.crouching ? PLAYER_HEIGHT_CROUCH : PLAYER_HEIGHT_STAND;
    const headY = target.pos.y + tHeight - 0.22;

    const headHit = intersectRaySphere(
      origin,
      dir,
      { x: target.pos.x, y: headY, z: target.pos.z },
      0.23
    );
    if (headHit !== null && headHit < hitDist) {
      hitDist = headHit;
      hitActor = target;
      isHeadshot = true;
      continue;
    }

    const bodyHit = intersectRayCylinder(
      origin,
      dir,
      target.pos.x,
      target.pos.y,
      target.pos.y + tHeight - 0.32,
      target.pos.z,
      0.36
    );
    if (bodyHit !== null && bodyHit < hitDist) {
      hitDist = bodyHit;
      hitActor = target;
      isHeadshot = false;
    }
  }

  return hitActor ? { actor: hitActor, distance: hitDist, isHeadshot } : null;
}

export interface BotSteeringResult {
  moveX: number;
  moveZ: number;
  speedMult: number;
  wantsFire: boolean;
  enemyVisible: boolean;
}

/**
 * Computes human-paced, difficulty-aware tactical steering & engagement for a bot.
 * Bots never stall when paths empty, recover dropped C4, aim toward center mass with finite turn rates,
 * and fire controlled bursts instead of cross-map laser beams.
 */
export function computeBotSteering(
  bot: TacticalActorRef,
  allActors: readonly TacticalActorRef[],
  bomb: BombHudState,
  roundPhase: RoundPhase,
  dt: number,
  difficulty: BotDifficulty = 'normal',
  mapId: MapId = 'sandstorm'
): BotSteeringResult {
  const mapDef = getMapDef(mapId);
  const profile = BOT_DIFFICULTY_PROFILES[difficulty];
  let closestVisibleEnemy: TacticalActorRef | null = null;
  let closestVisibleDist = Infinity;
  let closestAnyEnemy: TacticalActorRef | null = null;
  let closestAnyDist = Infinity;

  const botEye: Vec3 = { x: bot.pos.x, y: bot.pos.y + PLAYER_EYE_STAND, z: bot.pos.z };
  for (const other of allActors) {
    if (!other.alive || other.team === bot.team) continue;
    const dx = other.pos.x - bot.pos.x;
    const dz = other.pos.z - bot.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < closestAnyDist) {
      closestAnyDist = dist;
      closestAnyEnemy = other;
    }

    if (dist < profile.visionRange && dist < closestVisibleDist) {
      const targetEye: Vec3 = {
        x: other.pos.x,
        y: other.pos.y + (other.crouching ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND),
        z: other.pos.z,
      };
      if (hasLineOfSight(botEye, targetEye, mapDef.boxes)) {
        closestVisibleEnemy = other;
        closestVisibleDist = dist;
      }
    }
  }

  let moveX = 0;
  let moveZ = 0;
  let speedMult = profile.moveSpeedScale;
  let wantsFire = false;

  if (closestVisibleEnemy) {
    const dx = closestVisibleEnemy.pos.x - bot.pos.x;
    const dz = closestVisibleEnemy.pos.z - bot.pos.z;
    const desiredYaw = Math.atan2(-dx, -dz);
    const maxTurn = profile.turnSpeedRad * Math.max(0.016, dt);
    bot.yaw = turnTowardAngle(bot.yaw, desiredYaw, maxTurn);

    const targetAimY =
      closestVisibleEnemy.pos.y +
      (closestVisibleEnemy.crouching ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND) -
      profile.aimChestOffset;
    const dy = targetAimY - (bot.pos.y + PLAYER_EYE_STAND);
    const desiredPitch = Math.atan2(dy, Math.max(0.5, closestVisibleDist));
    bot.pitch = turnTowardAngle(bot.pitch, desiredPitch, maxTurn * 0.85);

    bot.aiStrafeTimer -= dt;
    if (bot.aiStrafeTimer <= 0) {
      bot.aiStrafeDir = -bot.aiStrafeDir;
      bot.aiStrafeTimer = 0.65 + Math.random() * 0.85;
    }

    if (closestVisibleDist > 7.5) {
      moveX = Math.cos(bot.yaw) * bot.aiStrafeDir * 0.58;
      moveZ = -Math.sin(bot.yaw) * bot.aiStrafeDir * 0.58;
      speedMult = 0.55;
    }

    if ((bot.aiBurstPauseTimer ?? 0) > 0) {
      bot.aiBurstPauseTimer = Math.max(0, (bot.aiBurstPauseTimer ?? 0) - dt);
    } else {
      bot.aiReactionTimer -= dt;
      const yawOff = Math.abs(normalizeAngle(desiredYaw - bot.yaw));
      if (bot.aiReactionTimer <= 0 && yawOff < 0.35) {
        wantsFire = true;
        bot.aiBurstShots = (bot.aiBurstShots ?? 0) + 1;
        if (bot.aiBurstShots >= profile.burstMaxShots) {
          bot.aiBurstShots = 0;
          bot.aiBurstPauseTimer = profile.burstPauseSec * (0.85 + Math.random() * 0.45);
        }
      }
    }

    bot.stuckTimer = 0;
    bot.lastProgressPos = { ...bot.pos };
    return { moveX, moveZ, speedMult, wantsFire, enemyVisible: true };
  }

  bot.aiBurstShots = 0;
  bot.aiBurstPauseTimer = 0;
  bot.aiReactionTimer =
    profile.reactionMin + Math.random() * (profile.reactionMax - profile.reactionMin);

  // 2. Objective priority steering
  const distToBomb = Math.hypot(bomb.x - bot.pos.x, bomb.z - bot.pos.z);

  if (bot.team === 'CT' && (roundPhase === 'planted' || bomb.status === 'planted' || bomb.status === 'defusing')) {
    if (distToBomb <= 1.8) {
      bot.yaw = Math.atan2(-(bomb.x - bot.pos.x), -(bomb.z - bot.pos.z));
      return { moveX: 0, moveZ: 0, speedMult: 0, wantsFire: false, enemyVisible: false };
    }
    const siteWp = bomb.site === 'B' ? 'b_site' : 'a_site';
    if (bot.waypointPath.length === 0) {
      if (getBombsiteAt(bot.pos.x, bot.pos.z, mapId) === bomb.site || distToBomb < 8.5) {
        moveX = (bomb.x - bot.pos.x) / Math.max(0.01, distToBomb);
        moveZ = (bomb.z - bot.pos.z) / Math.max(0.01, distToBomb);
        bot.yaw = Math.atan2(-moveX, -moveZ);
        return { moveX, moveZ, speedMult: 0.92, wantsFire: false, enemyVisible: false };
      }
      bot.waypointPath = findWaypointPath(nearestWaypointId(bot.pos.x, bot.pos.z, mapId), siteWp, mapId);
    } else if (bot.waypointPath[bot.waypointPath.length - 1] !== siteWp) {
      bot.waypointPath = findWaypointPath(nearestWaypointId(bot.pos.x, bot.pos.z, mapId), siteWp, mapId);
    }
  } else if (bot.team === 'T' && bot.hasC4 && roundPhase === 'live') {
    if (getBombsiteAt(bot.pos.x, bot.pos.z, mapId) !== null) {
      return { moveX: 0, moveZ: 0, speedMult: 0, wantsFire: false, enemyVisible: false };
    }
    const goalWp = bot.targetSite === 'B' ? 'b_site' : 'a_site';
    if (bot.waypointPath.length === 0 || bot.waypointPath[bot.waypointPath.length - 1] !== goalWp) {
      bot.waypointPath = findWaypointPath(nearestWaypointId(bot.pos.x, bot.pos.z, mapId), goalWp, mapId);
    }
  } else if (bot.team === 'T' && bomb.status === 'dropped' && roundPhase === 'live') {
    if (distToBomb < 7.5) {
      moveX = (bomb.x - bot.pos.x) / Math.max(0.01, distToBomb);
      moveZ = (bomb.z - bot.pos.z) / Math.max(0.01, distToBomb);
      bot.yaw = Math.atan2(-moveX, -moveZ);
      return { moveX, moveZ, speedMult: 0.95, wantsFire: false, enemyVisible: false };
    }
    const bombWp = nearestWaypointId(bomb.x, bomb.z, mapId);
    if (bot.waypointPath.length === 0 || bot.waypointPath[bot.waypointPath.length - 1] !== bombWp) {
      bot.waypointPath = findWaypointPath(nearestWaypointId(bot.pos.x, bot.pos.z, mapId), bombWp, mapId);
    }
  } else if (bot.team === 'T' && roundPhase === 'planted' && bomb.site) {
    const siteWp = bomb.site === 'B' ? 'b_site' : 'a_site';
    if (bot.waypointPath.length === 0) {
      if (distToBomb > 9.5) {
        bot.waypointPath = findWaypointPath(nearestWaypointId(bot.pos.x, bot.pos.z, mapId), siteWp, mapId);
      } else if (closestAnyEnemy && closestAnyDist < 18) {
        const enemyWp = nearestWaypointId(closestAnyEnemy.pos.x, closestAnyEnemy.pos.z, mapId);
        bot.waypointPath = findWaypointPath(nearestWaypointId(bot.pos.x, bot.pos.z, mapId), enemyWp, mapId);
      }
    }
  }

  // 3. Fallback search-and-destroy when waypoint path completes
  if (bot.waypointPath.length === 0) {
    if (closestAnyEnemy) {
      const enemyWp = nearestWaypointId(closestAnyEnemy.pos.x, closestAnyEnemy.pos.z, mapId);
      const myWp = nearestWaypointId(bot.pos.x, bot.pos.z, mapId);
      if (enemyWp !== myWp) {
        bot.waypointPath = findWaypointPath(myWp, enemyWp, mapId);
      } else {
        const dx = closestAnyEnemy.pos.x - bot.pos.x;
        const dz = closestAnyEnemy.pos.z - bot.pos.z;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        moveX = dx / d;
        moveZ = dz / d;
        bot.yaw = Math.atan2(-moveX, -moveZ);
        return { moveX, moveZ, speedMult: 0.88, wantsFire: false, enemyVisible: false };
      }
    } else {
      const patrolList = mapDef.patrolWaypoints;
      const patrolGoal = patrolList[bot.patrolIndex % patrolList.length];
      bot.patrolIndex++;
      bot.waypointPath = findWaypointPath(nearestWaypointId(bot.pos.x, bot.pos.z, mapId), patrolGoal, mapId);
    }
  }

  // 4. Follow active waypoint path + stuck detection
  if (bot.waypointPath.length > 0) {
    const nextWp = mapDef.waypoints[bot.waypointPath[0]];
    if (nextWp) {
      const dx = nextWp.x - bot.pos.x;
      const dz = nextWp.z - bot.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.45) {
        bot.waypointPath.shift();
      } else {
        moveX = dx / dist;
        moveZ = dz / dist;
        bot.yaw = turnTowardAngle(bot.yaw, Math.atan2(-moveX, -moveZ), profile.turnSpeedRad * Math.max(0.016, dt));
      }
    } else {
      bot.waypointPath.shift();
    }
  }

  const movedSinceCheck = Math.hypot(
    bot.pos.x - bot.lastProgressPos.x,
    bot.pos.z - bot.lastProgressPos.z
  );
  if (Math.hypot(moveX, moveZ) > 0.1 && movedSinceCheck < 0.22) {
    bot.stuckTimer += dt;
    if (bot.stuckTimer > 0.9) {
      const perpX = -moveZ * bot.aiStrafeDir;
      const perpZ = moveX * bot.aiStrafeDir;
      moveX = perpX;
      moveZ = perpZ;
      if (bot.stuckTimer > 1.6) {
        bot.aiStrafeDir = -bot.aiStrafeDir;
        bot.stuckTimer = 0;
        if (bot.waypointPath.length > 1) {
          bot.waypointPath.shift();
        } else {
          bot.waypointPath = [];
        }
      }
    }
  } else {
    bot.stuckTimer = 0;
    bot.lastProgressPos = { ...bot.pos };
  }

  return { moveX, moveZ, speedMult, wantsFire, enemyVisible: false };
}
