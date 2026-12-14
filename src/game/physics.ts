import { MAP_BOXES, MAP_BOUNDS, type MapBounds } from './mapData';
import type { MapBox, Vec3 } from './types';

export const PLAYER_RADIUS = 0.42;
export const PLAYER_HEIGHT_STAND = 1.78;
export const PLAYER_HEIGHT_CROUCH = 1.25;
export const PLAYER_EYE_STAND = 1.62;
export const PLAYER_EYE_CROUCH = 1.12;

export interface RayHit {
  distance: number;
  point: Vec3;
  normal: Vec3;
  box: MapBox;
}

/**
 * Resolves horizontal cylinder-vs-AABB collisions and vertical ground/crate landing.
 */
export function resolvePlayerMovement(
  pos: Vec3,
  vel: Vec3,
  dt: number,
  radius: number = PLAYER_RADIUS,
  height: number = PLAYER_HEIGHT_STAND,
  boxes: readonly MapBox[] = MAP_BOXES,
  bounds: MapBounds = MAP_BOUNDS
): { pos: Vec3; vel: Vec3; grounded: boolean } {
  let x = pos.x + vel.x * dt;
  let z = pos.z + vel.z * dt;
  let y = pos.y + vel.y * dt;
  let vx = vel.x;
  let vz = vel.z;
  let vy = vel.y;
  let grounded = false;

  // Resolve horizontal overlaps against boxes whose vertical span overlaps the actor
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const boxTop = b.y + b.h;
      const boxBottom = b.y;

      // Ignore if actor is cleanly above or below
      if (pos.y >= boxTop - 0.12 || y + height <= boxBottom) {
        continue;
      }

      const halfW = b.w * 0.5;
      const halfD = b.d * 0.5;
      const minX = b.x - halfW;
      const maxX = b.x + halfW;
      const minZ = b.z - halfD;
      const maxZ = b.z + halfD;

      const closestX = Math.max(minX, Math.min(x, maxX));
      const closestZ = Math.max(minZ, Math.min(z, maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          const nx = dx / dist;
          const nz = dz / dist;
          x += nx * overlap;
          z += nz * overlap;
          // Cancel inward velocity component
          const vn = vx * nx + vz * nz;
          if (vn < 0) {
            vx -= vn * nx;
            vz -= vn * nz;
          }
        } else {
          // Center inside AABB: push out along shallowest axis
          const penLeft = Math.abs(x - minX);
          const penRight = Math.abs(maxX - x);
          const penFront = Math.abs(z - minZ);
          const penBack = Math.abs(maxZ - z);
          const m = Math.min(penLeft, penRight, penFront, penBack);
          if (m === penLeft) {
            x = minX - radius;
            if (vx > 0) vx = 0;
          } else if (m === penRight) {
            x = maxX + radius;
            if (vx < 0) vx = 0;
          } else if (m === penFront) {
            z = minZ - radius;
            if (vz > 0) vz = 0;
          } else {
            z = maxZ + radius;
            if (vz < 0) vz = 0;
          }
        }
      }
    }
  }

  // Clamp within outer map bounds
  x = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, x));
  z = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, z));

  // Support surface check (floor or climbable crate top)
  let supportY = 0;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const boxTop = b.y + b.h;
    if (boxTop > 3.0) continue; // Tall walls are not standable roofs
    if (pos.y >= boxTop - 0.18 && y <= boxTop + 0.02) {
      const halfW = b.w * 0.5 + radius * 0.7;
      const halfD = b.d * 0.5 + radius * 0.7;
      if (Math.abs(x - b.x) <= halfW && Math.abs(z - b.z) <= halfD) {
        if (boxTop > supportY) supportY = boxTop;
      }
    }
  }

  if (y <= supportY) {
    y = supportY;
    if (vy < 0) vy = 0;
    grounded = true;
  }

  return {
    pos: { x, y, z },
    vel: { x: vx, y: vy, z: vz },
    grounded,
  };
}

/**
 * Slab method ray-vs-AABB intersection returning sorted hits along the ray.
 */
export function raycastMapBoxes(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  boxes: readonly MapBox[] = MAP_BOXES
): RayHit[] {
  const hits: RayHit[] = [];
  const invX = Math.abs(dir.x) > 1e-8 ? 1 / dir.x : 1e8;
  const invY = Math.abs(dir.y) > 1e-8 ? 1 / dir.y : 1e8;
  const invZ = Math.abs(dir.z) > 1e-8 ? 1 / dir.z : 1e8;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const minX = b.x - b.w * 0.5;
    const maxX = b.x + b.w * 0.5;
    const minY = b.y;
    const maxY = b.y + b.h;
    const minZ = b.z - b.d * 0.5;
    const maxZ = b.z + b.d * 0.5;

    const tx1 = (minX - origin.x) * invX;
    const tx2 = (maxX - origin.x) * invX;
    const tminX = Math.min(tx1, tx2);
    const tmaxX = Math.max(tx1, tx2);

    const ty1 = (minY - origin.y) * invY;
    const ty2 = (maxY - origin.y) * invY;
    const tminY = Math.min(ty1, ty2);
    const tmaxY = Math.max(ty1, ty2);

    const tz1 = (minZ - origin.z) * invZ;
    const tz2 = (maxZ - origin.z) * invZ;
    const tminZ = Math.min(tz1, tz2);
    const tmaxZ = Math.max(tz1, tz2);

    const tEnter = Math.max(tminX, tminY, tminZ);
    const tExit = Math.min(tmaxX, tmaxY, tmaxZ);

    if (tExit >= Math.max(0.01, tEnter) && tEnter <= maxDist) {
      const dist = tEnter > 0 ? tEnter : tExit;
      let nx = 0;
      let ny = 0;
      let nz = 0;
      if (tEnter === tminX) nx = dir.x > 0 ? -1 : 1;
      else if (tEnter === tminY) ny = dir.y > 0 ? -1 : 1;
      else nz = dir.z > 0 ? -1 : 1;

      hits.push({
        distance: dist,
        point: {
          x: origin.x + dir.x * dist,
          y: origin.y + dir.y * dist,
          z: origin.z + dir.z * dist,
        },
        normal: { x: nx, y: ny, z: nz },
        box: b,
      });
    }
  }

  hits.sort((a, b) => a.distance - b.distance);
  return hits;
}

/**
 * Evaluates bullet path against map geometry supporting wood wallbangs (max 1 penetrable surface).
 * Returns max travel distance before hitting an impenetrable surface, and whether it penetrated wood.
 */
export function traceBulletThroughMap(
  origin: Vec3,
  dir: Vec3,
  maxDist: number = 140,
  boxes: readonly MapBox[] = MAP_BOXES
): {
  stopDistance: number;
  wallbangThroughDist: number | null;
  firstHit: RayHit | null;
  finalHit: RayHit | null;
} {
  const hits = raycastMapBoxes(origin, dir, maxDist, boxes);
  if (hits.length === 0) {
    return { stopDistance: maxDist, wallbangThroughDist: null, firstHit: null, finalHit: null };
  }

  const first = hits[0];
  if (!first.box.penetrable) {
    return { stopDistance: first.distance, wallbangThroughDist: null, firstHit: first, finalHit: first };
  }

  // Penetrated one wood crate/door: bullet continues with wallbang penalty until next obstacle
  if (hits.length >= 2) {
    return {
      stopDistance: hits[1].distance,
      wallbangThroughDist: first.distance,
      firstHit: first,
      finalHit: hits[1],
    };
  }

  return {
    stopDistance: maxDist,
    wallbangThroughDist: first.distance,
    firstHit: first,
    finalHit: null,
  };
}

/**
 * Checks clear line of sight between two 3D points (used by bots and radar spotting).
 */
export function hasLineOfSight(
  from: Vec3,
  to: Vec3,
  boxes: readonly MapBox[] = MAP_BOXES
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < 0.05) return true;

  const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
  const hits = raycastMapBoxes(from, dir, dist - 0.1, boxes);
  for (let i = 0; i < hits.length; i++) {
    if (hits[i].distance < dist - 0.1) {
      return false;
    }
  }
  return true;
}
