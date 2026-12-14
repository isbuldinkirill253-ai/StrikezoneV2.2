import type { BombsiteZone, MapBox, MapId, Vec3 } from './types';

export interface SpawnSlot {
  x: number;
  y: number;
  z: number;
  yaw: number; // 0 = -Z (North, toward CT); Math.PI = +Z (South, toward T)
}

export interface Waypoint {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

export interface MapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TacticalMapDef {
  id: MapId;
  nameRu: string;
  nameEn: string;
  subtitleRu: string;
  subtitleEn: string;
  tagRu: string;
  tagEn: string;
  accentHex: string;
  bounds: MapBounds;
  bombsites: Record<'A' | 'B', BombsiteZone>;
  buyZones: {
    CT: { x: number; z: number; radius: number };
    T: { x: number; z: number; radius: number };
  };
  ctSpawns: readonly SpawnSlot[];
  tSpawns: readonly SpawnSlot[];
  waypoints: Record<string, Waypoint>;
  patrolWaypoints: readonly string[];
  boxes: readonly MapBox[];
  cameraFlyover: {
    radius: number;
    height: number;
    lookAt: Vec3;
  };
  coverOffsets: {
    A: readonly Vec3[];
    B: readonly Vec3[];
  };
}

// ============================================================================
// MAP 1: SANDSTORM (Classic Desert Compound — Dust2 / Mirage Inspired)
// ============================================================================
const SANDSTORM_MAP: TacticalMapDef = {
  id: 'sandstorm',
  nameRu: 'Песчаная буря',
  nameEn: 'Sandstorm',
  subtitleRu: 'Классический ближневосточный сектор с мидом и двойными дверьми',
  subtitleEn: 'Sunlit sandstone compound with wooden mid doors and wide flank lanes',
  tagRu: 'Пустыня · Баланс',
  tagEn: 'Desert · Classic',
  accentHex: '#f59e0b',
  bounds: { minX: -36, maxX: 36, minZ: -34, maxZ: 34 },
  bombsites: {
    A: { id: 'A', name: 'A', x: 20, z: -12, radius: 5.5 },
    B: { id: 'B', name: 'B', x: -20, z: -14, radius: 5.5 },
  },
  buyZones: {
    CT: { x: 0, z: -26, radius: 10 },
    T: { x: 0, z: 26, radius: 10 },
  },
  ctSpawns: [
    { x: 0, y: 0, z: -26, yaw: Math.PI },
    { x: -4.2, y: 0, z: -26.5, yaw: Math.PI },
    { x: 4.2, y: 0, z: -26.5, yaw: Math.PI },
    { x: -7.0, y: 0, z: -25.0, yaw: Math.PI * 0.88 },
    { x: 7.0, y: 0, z: -25.0, yaw: -Math.PI * 0.88 },
  ],
  tSpawns: [
    { x: 0, y: 0, z: 26, yaw: 0 },
    { x: -4.2, y: 0, z: 26.5, yaw: 0 },
    { x: 4.2, y: 0, z: 26.5, yaw: 0 },
    { x: -7.0, y: 0, z: 25.0, yaw: 0.25 },
    { x: 7.0, y: 0, z: 25.0, yaw: -0.25 },
  ],
  waypoints: {
    t_spawn: { id: 't_spawn', x: 0, z: 24, neighbors: ['t_mid_entry', 'a_main_entry', 'b_tunnel_entry'] },
    t_mid_entry: { id: 't_mid_entry', x: 0, z: 13, neighbors: ['t_spawn', 'mid_center'] },
    mid_center: { id: 'mid_center', x: 0, z: 0, neighbors: ['t_mid_entry', 'ct_mid', 'a_short', 'b_short'] },
    ct_mid: { id: 'ct_mid', x: 0, z: -13, neighbors: ['mid_center', 'ct_spawn'] },
    ct_spawn: { id: 'ct_spawn', x: 0, z: -24, neighbors: ['ct_mid', 'a_site_ct', 'b_site_ct'] },

    a_main_entry: { id: 'a_main_entry', x: 18, z: 16, neighbors: ['t_spawn', 'a_main'] },
    a_main: { id: 'a_main', x: 25.5, z: 4, neighbors: ['a_main_entry', 'a_site_front'] },
    a_site_front: { id: 'a_site_front', x: 24.0, z: -7.5, neighbors: ['a_main', 'a_site'] },
    a_short: { id: 'a_short', x: 11, z: -4, neighbors: ['mid_center', 'a_site'] },
    a_site: { id: 'a_site', x: 15.5, z: -9.5, neighbors: ['a_site_front', 'a_short', 'a_site_ct'] },
    a_site_ct: { id: 'a_site_ct', x: 15.0, z: -23, neighbors: ['ct_spawn', 'a_site'] },

    b_tunnel_entry: { id: 'b_tunnel_entry', x: -18, z: 16, neighbors: ['t_spawn', 'b_tunnel'] },
    b_tunnel: { id: 'b_tunnel', x: -25.5, z: 2, neighbors: ['b_tunnel_entry', 'b_site_front'] },
    b_site_front: { id: 'b_site_front', x: -24.0, z: -7.5, neighbors: ['b_tunnel', 'b_site'] },
    b_short: { id: 'b_short', x: -11, z: -4, neighbors: ['mid_center', 'b_site'] },
    b_site: { id: 'b_site', x: -15.5, z: -9.5, neighbors: ['b_site_front', 'b_short', 'b_site_ct'] },
    b_site_ct: { id: 'b_site_ct', x: -15.0, z: -23, neighbors: ['ct_spawn', 'b_site'] },
  },
  patrolWaypoints: ['a_site', 'mid_center', 'b_site', 'ct_mid', 't_mid_entry'],
  boxes: [
    { id: 'wall_north', x: 0, y: 0, z: -34.5, w: 74, h: 6.5, d: 2, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'wall_south', x: 0, y: 0, z: 34.5, w: 74, h: 6.5, d: 2, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'wall_east', x: 36.5, y: 0, z: 0, w: 2, h: 6.5, d: 70, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'wall_west', x: -36.5, y: 0, z: 0, w: 2, h: 6.5, d: 70, material: 'sandstone', penetrable: false, blocksSight: true },

    { id: 'mid_east_wall_south', x: 9.5, y: 0, z: 10, w: 3, h: 4.8, d: 12, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'mid_west_wall_south', x: -9.5, y: 0, z: 10, w: 3, h: 4.8, d: 12, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'mid_east_wall_north', x: 9.5, y: 0, z: -12, w: 3, h: 4.8, d: 10, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'mid_west_wall_north', x: -9.5, y: 0, z: -12, w: 3, h: 4.8, d: 10, material: 'sandstone', penetrable: false, blocksSight: true },

    { id: 'mid_wood_door_l', x: -2.4, y: 0, z: -4.2, w: 3.4, h: 3.1, d: 0.45, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'mid_wood_door_r', x: 2.5, y: 0, z: -3.2, w: 3.4, h: 3.1, d: 0.45, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'mid_concrete_box', x: -2.2, y: 0, z: 4.5, w: 2.0, h: 1.35, d: 2.0, material: 'concrete', penetrable: false },
    { id: 'mid_wood_crate', x: 2.8, y: 0, z: 3.0, w: 1.7, h: 1.6, d: 1.7, material: 'wood', penetrable: true },

    { id: 't_spawn_cover_l', x: -6.0, y: 0, z: 18.2, w: 3.4, h: 1.25, d: 1.1, material: 'concrete', penetrable: false },
    { id: 't_spawn_cover_r', x: 6.0, y: 0, z: 18.2, w: 3.4, h: 1.25, d: 1.1, material: 'concrete', penetrable: false },
    { id: 'ct_spawn_cover_l', x: -6.0, y: 0, z: -18.2, w: 3.4, h: 1.25, d: 1.1, material: 'concrete', penetrable: false },
    { id: 'ct_spawn_cover_r', x: 6.0, y: 0, z: -18.2, w: 3.4, h: 1.25, d: 1.1, material: 'concrete', penetrable: false },

    { id: 'a_main_divider', x: 17, y: 0, z: -1.5, w: 6.5, h: 4.8, d: 2.8, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'a_outer_bunker', x: 30.5, y: 0, z: -2, w: 4.5, h: 4.5, d: 9, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'a_site_triple_1', x: 18.2, y: 0, z: -13.5, w: 2.1, h: 2.1, d: 2.1, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'a_site_triple_2', x: 20.5, y: 0, z: -13.5, w: 2.1, h: 1.35, d: 2.1, material: 'wood', penetrable: true },
    { id: 'a_site_default_crate', x: 23.8, y: 0, z: -10.0, w: 2.0, h: 1.85, d: 2.0, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'a_site_metal_container', x: 28.5, y: 0, z: -19.5, w: 6.0, h: 2.7, d: 2.6, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'a_ct_pillar', x: 19.5, y: 0, z: -23.5, w: 2.6, h: 4.2, d: 2.6, material: 'concrete', penetrable: false, blocksSight: true },

    { id: 'b_tunnel_divider', x: -17, y: 0, z: -1.5, w: 6.5, h: 4.8, d: 2.8, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'b_outer_bunker', x: -30.5, y: 0, z: -2, w: 4.5, h: 4.5, d: 9, material: 'sandstone', penetrable: false, blocksSight: true },
    { id: 'b_site_pillar', x: -20.5, y: 0, z: -14.5, w: 2.4, h: 4.4, d: 2.4, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'b_site_wood_box_1', x: -24.0, y: 0, z: -11.5, w: 1.9, h: 1.8, d: 1.9, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'b_site_wood_box_2', x: -16.8, y: 0, z: -17.5, w: 2.0, h: 1.45, d: 2.0, material: 'wood', penetrable: true },
    { id: 'b_site_metal_container', x: -28.5, y: 0, z: -20.5, w: 6.0, h: 2.7, d: 2.6, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'b_ct_pillar', x: -19.5, y: 0, z: -23.5, w: 2.6, h: 4.2, d: 2.6, material: 'concrete', penetrable: false, blocksSight: true },
  ],
  cameraFlyover: { radius: 25, height: 10.5, lookAt: { x: 6, y: 1.5, z: -6 } },
  coverOffsets: {
    A: [
      { x: 21.5, y: 0, z: -11.2 },
      { x: 16.5, y: 0, z: -15.5 },
      { x: 25.0, y: 0, z: -15.0 },
      { x: 18.0, y: 0, z: -8.5 },
    ],
    B: [
      { x: -18.2, y: 0, z: -12.0 },
      { x: -23.0, y: 0, z: -16.5 },
      { x: -16.5, y: 0, z: -15.0 },
      { x: -22.5, y: 0, z: -9.5 },
    ],
  },
};

// ============================================================================
// MAP 2: CARGO DEPOT (Industrial Freight Port & Container Yard)
// ============================================================================
const DEPOT_MAP: TacticalMapDef = {
  id: 'depot',
  nameRu: 'Грузовой порт',
  nameEn: 'Cargo Depot',
  subtitleRu: 'Промзона с морскими контейнерами, ангарами и узкими прострелами',
  subtitleEn: 'Industrial freight terminal with steel containers and warehouse lanes',
  tagRu: 'Порт · Контейнеры',
  tagEn: 'Industrial · CQB',
  accentHex: '#38bdf8',
  bounds: { minX: -38, maxX: 38, minZ: -36, maxZ: 36 },
  bombsites: {
    A: { id: 'A', name: 'A', x: 22, z: -10, radius: 5.5 },
    B: { id: 'B', name: 'B', x: -22, z: -10, radius: 5.5 },
  },
  buyZones: {
    CT: { x: 0, z: -28, radius: 11 },
    T: { x: 0, z: 28, radius: 11 },
  },
  ctSpawns: [
    { x: 0, y: 0, z: -28, yaw: Math.PI },
    { x: -4.5, y: 0, z: -28.5, yaw: Math.PI },
    { x: 4.5, y: 0, z: -28.5, yaw: Math.PI },
    { x: -8.0, y: 0, z: -27.0, yaw: Math.PI * 0.9 },
    { x: 8.0, y: 0, z: -27.0, yaw: -Math.PI * 0.9 },
  ],
  tSpawns: [
    { x: 0, y: 0, z: 28, yaw: 0 },
    { x: -4.5, y: 0, z: 28.5, yaw: 0 },
    { x: 4.5, y: 0, z: 28.5, yaw: 0 },
    { x: -8.0, y: 0, z: 27.0, yaw: 0.22 },
    { x: 8.0, y: 0, z: 27.0, yaw: -0.22 },
  ],
  waypoints: {
    t_spawn: { id: 't_spawn', x: 0, z: 26, neighbors: ['t_mid_entry', 'a_main_entry', 'b_main_entry'] },
    t_mid_entry: { id: 't_mid_entry', x: 0, z: 12, neighbors: ['t_spawn', 'mid_w_s', 'mid_e_s'] },
    mid_w_s: { id: 'mid_w_s', x: -6.5, z: 10, neighbors: ['t_mid_entry', 'mid_w'] },
    mid_e_s: { id: 'mid_e_s', x: 6.5, z: 10, neighbors: ['t_mid_entry', 'mid_e'] },
    mid_w: { id: 'mid_w', x: -6.5, z: 0, neighbors: ['mid_w_s', 'mid_w_n', 'b_short'] },
    mid_e: { id: 'mid_e', x: 6.5, z: 0, neighbors: ['mid_e_s', 'mid_e_n', 'a_short'] },
    mid_w_n: { id: 'mid_w_n', x: -6.5, z: -10, neighbors: ['mid_w', 'ct_mid'] },
    mid_e_n: { id: 'mid_e_n', x: 6.5, z: -10, neighbors: ['mid_e', 'ct_mid'] },
    ct_mid: { id: 'ct_mid', x: 0, z: -12, neighbors: ['mid_w_n', 'mid_e_n', 'ct_spawn'] },
    ct_spawn: { id: 'ct_spawn', x: 0, z: -26, neighbors: ['ct_mid', 'a_site_ct', 'b_site_ct'] },

    a_main_entry: { id: 'a_main_entry', x: 22, z: 20, neighbors: ['t_spawn', 'a_main'] },
    a_main: { id: 'a_main', x: 31, z: 4, neighbors: ['a_main_entry', 'a_site_front'] },
    a_site_front: { id: 'a_site_front', x: 24, z: -4, neighbors: ['a_main', 'a_short', 'a_site'] },
    a_short: { id: 'a_short', x: 14, z: -2, neighbors: ['mid_e', 'a_site_front'] },
    a_site: { id: 'a_site', x: 18.5, z: -9.5, neighbors: ['a_site_front', 'a_site_ct'] },
    a_site_ct: { id: 'a_site_ct', x: 16.5, z: -23, neighbors: ['ct_spawn', 'a_site'] },

    b_main_entry: { id: 'b_main_entry', x: -22, z: 20, neighbors: ['t_spawn', 'b_main'] },
    b_main: { id: 'b_main', x: -31, z: 4, neighbors: ['b_main_entry', 'b_site_front'] },
    b_site_front: { id: 'b_site_front', x: -24, z: -4, neighbors: ['b_main', 'b_short', 'b_site'] },
    b_short: { id: 'b_short', x: -14, z: -2, neighbors: ['mid_w', 'b_site_front'] },
    b_site: { id: 'b_site', x: -18.5, z: -9.5, neighbors: ['b_site_front', 'b_site_ct'] },
    b_site_ct: { id: 'b_site_ct', x: -16.5, z: -23, neighbors: ['ct_spawn', 'b_site'] },
  },
  patrolWaypoints: ['a_site', 'mid_e', 'b_site', 'mid_w', 'ct_mid'],
  boxes: [
    // Perimeter warehouse walls
    { id: 'wall_north', x: 0, y: 0, z: -36.5, w: 78, h: 6.8, d: 2, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'wall_south', x: 0, y: 0, z: 36.5, w: 78, h: 6.8, d: 2, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'wall_east', x: 38.5, y: 0, z: 0, w: 2, h: 6.8, d: 74, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'wall_west', x: -38.5, y: 0, z: 0, w: 2, h: 6.8, d: 74, material: 'concrete', penetrable: false, blocksSight: true },

    // Mid corridor steel bulkheads
    { id: 'depot_mid_e_s', x: 11, y: 0, z: 8, w: 3, h: 4.5, d: 14, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'depot_mid_w_s', x: -11, y: 0, z: 8, w: 3, h: 4.5, d: 14, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'depot_mid_e_n', x: 11, y: 0, z: -12, w: 3, h: 4.5, d: 12, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'depot_mid_w_n', x: -11, y: 0, z: -12, w: 3, h: 4.5, d: 12, material: 'concrete', penetrable: false, blocksSight: true },

    // Central shipping container + penetrable cargo crates
    { id: 'depot_mid_container_c', x: 0, y: 0, z: -2, w: 5.2, h: 2.75, d: 2.4, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'depot_mid_crate_w', x: -2.2, y: 0, z: 5.5, w: 1.8, h: 1.75, d: 1.8, material: 'wood', penetrable: true },
    { id: 'depot_mid_crate_e', x: 2.2, y: 0, z: 5.5, w: 1.8, h: 1.75, d: 1.8, material: 'wood', penetrable: true },
    { id: 'depot_mid_crate_n', x: 0, y: 0, z: -6.8, w: 2.2, h: 1.35, d: 1.6, material: 'wood', penetrable: true },

    // Spawn jersey barriers (keep center clear)
    { id: 'depot_t_cover_l', x: -6.5, y: 0, z: 18, w: 3.4, h: 1.25, d: 1.3, material: 'concrete', penetrable: false },
    { id: 'depot_t_cover_r', x: 6.5, y: 0, z: 18, w: 3.4, h: 1.25, d: 1.3, material: 'concrete', penetrable: false },
    { id: 'depot_ct_cover_l', x: -6.5, y: 0, z: -18, w: 3.4, h: 1.25, d: 1.3, material: 'concrete', penetrable: false },
    { id: 'depot_ct_cover_r', x: 6.5, y: 0, z: -18, w: 3.4, h: 1.25, d: 1.3, material: 'concrete', penetrable: false },

    // East Wing — Bombsite A Container Yard
    { id: 'depot_a_wall_s', x: 21, y: 0, z: 2, w: 6.5, h: 4.5, d: 2.6, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'depot_a_container_1', x: 28.5, y: 0, z: -11, w: 2.6, h: 2.8, d: 6.2, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'depot_a_crate_1', x: 22.5, y: 0, z: -13.5, w: 2.1, h: 1.95, d: 2.1, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'depot_a_crate_2', x: 24.8, y: 0, z: -13.5, w: 2.0, h: 1.35, d: 2.0, material: 'wood', penetrable: true },
    { id: 'depot_a_crate_3', x: 25.5, y: 0, z: -6.5, w: 2.0, h: 1.65, d: 2.0, material: 'wood', penetrable: true },
    { id: 'depot_a_ct_container', x: 25, y: 0, z: -24, w: 6.2, h: 2.8, d: 2.6, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'depot_a_outer_dock', x: 35, y: 0, z: -2, w: 4.0, h: 3.8, d: 9.0, material: 'concrete', penetrable: false, blocksSight: true },

    // West Wing — Bombsite B Loading Bay
    { id: 'depot_b_wall_s', x: -21, y: 0, z: 2, w: 6.5, h: 4.5, d: 2.6, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'depot_b_container_1', x: -28.5, y: 0, z: -11, w: 2.6, h: 2.8, d: 6.2, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'depot_b_crate_1', x: -22.5, y: 0, z: -13.5, w: 2.1, h: 1.95, d: 2.1, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'depot_b_crate_2', x: -24.8, y: 0, z: -13.5, w: 2.0, h: 1.35, d: 2.0, material: 'wood', penetrable: true },
    { id: 'depot_b_crate_3', x: -25.5, y: 0, z: -6.5, w: 2.0, h: 1.65, d: 2.0, material: 'wood', penetrable: true },
    { id: 'depot_b_ct_container', x: -25, y: 0, z: -24, w: 6.2, h: 2.8, d: 2.6, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'depot_b_outer_dock', x: -35, y: 0, z: -2, w: 4.0, h: 3.8, d: 9.0, material: 'concrete', penetrable: false, blocksSight: true },
  ],
  cameraFlyover: { radius: 27, height: 11.5, lookAt: { x: 0, y: 1.6, z: -4 } },
  coverOffsets: {
    A: [
      { x: 20.5, y: 0, z: -10.5 },
      { x: 24.5, y: 0, z: -10.5 },
      { x: 18.0, y: 0, z: -14.5 },
      { x: 25.0, y: 0, z: -16.5 },
    ],
    B: [
      { x: -20.5, y: 0, z: -10.5 },
      { x: -24.5, y: 0, z: -10.5 },
      { x: -18.0, y: 0, z: -14.5 },
      { x: -25.0, y: 0, z: -16.5 },
    ],
  },
};

// ============================================================================
// MAP 3: FROSTLINE OUTPOST (Arctic Research Bunker & Helipad)
// ============================================================================
const ARCTIC_MAP: TacticalMapDef = {
  id: 'arctic',
  nameRu: 'Полярная база',
  nameEn: 'Frostline',
  subtitleRu: 'Заснеженный аванпост с центральным бункером и четырьмя бастионами',
  subtitleEn: 'Snowbound concrete outpost with a central bastion hub and radar perimeter',
  tagRu: 'Арктика · Тактика',
  tagEn: 'Arctic · Tactical',
  accentHex: '#2dd4bf',
  bounds: { minX: -36, maxX: 36, minZ: -35, maxZ: 35 },
  bombsites: {
    A: { id: 'A', name: 'A', x: 21, z: -10, radius: 5.5 },
    B: { id: 'B', name: 'B', x: -21, z: -10, radius: 5.5 },
  },
  buyZones: {
    CT: { x: 0, z: -27, radius: 10 },
    T: { x: 0, z: 27, radius: 10 },
  },
  ctSpawns: [
    { x: 0, y: 0, z: -27, yaw: Math.PI },
    { x: -4.2, y: 0, z: -27.5, yaw: Math.PI },
    { x: 4.2, y: 0, z: -27.5, yaw: Math.PI },
    { x: -7.2, y: 0, z: -26.0, yaw: Math.PI * 0.88 },
    { x: 7.2, y: 0, z: -26.0, yaw: -Math.PI * 0.88 },
  ],
  tSpawns: [
    { x: 0, y: 0, z: 27, yaw: 0 },
    { x: -4.2, y: 0, z: 27.5, yaw: 0 },
    { x: 4.2, y: 0, z: 27.5, yaw: 0 },
    { x: -7.2, y: 0, z: 26.0, yaw: 0.24 },
    { x: 7.2, y: 0, z: 26.0, yaw: -0.24 },
  ],
  waypoints: {
    t_spawn: { id: 't_spawn', x: 0, z: 25, neighbors: ['t_mid_entry', 'a_main_entry', 'b_main_entry'] },
    t_mid_entry: { id: 't_mid_entry', x: 0, z: 14, neighbors: ['t_spawn', 'mid_center'] },
    mid_center: { id: 'mid_center', x: 0, z: 0, neighbors: ['t_mid_entry', 'ct_mid', 'a_short', 'b_short'] },
    ct_mid: { id: 'ct_mid', x: 0, z: -14, neighbors: ['mid_center', 'ct_spawn'] },
    ct_spawn: { id: 'ct_spawn', x: 0, z: -25, neighbors: ['ct_mid', 'a_site_ct', 'b_site_ct'] },

    a_main_entry: { id: 'a_main_entry', x: 21, z: 17, neighbors: ['t_spawn', 'a_main'] },
    a_main: { id: 'a_main', x: 22.5, z: 3, neighbors: ['a_main_entry', 'a_site'] },
    a_short: { id: 'a_short', x: 12, z: -2, neighbors: ['mid_center', 'a_short_exit'] },
    a_short_exit: { id: 'a_short_exit', x: 12, z: -8.5, neighbors: ['a_short', 'a_site'] },
    a_site: { id: 'a_site', x: 18.5, z: -9.5, neighbors: ['a_main', 'a_short_exit', 'a_site_ct'] },
    a_site_ct: { id: 'a_site_ct', x: 17.0, z: -23, neighbors: ['ct_spawn', 'a_site'] },

    b_main_entry: { id: 'b_main_entry', x: -21, z: 17, neighbors: ['t_spawn', 'b_main'] },
    b_main: { id: 'b_main', x: -22.5, z: 3, neighbors: ['b_main_entry', 'b_site'] },
    b_short: { id: 'b_short', x: -12, z: -2, neighbors: ['mid_center', 'b_short_exit'] },
    b_short_exit: { id: 'b_short_exit', x: -12, z: -8.5, neighbors: ['b_short', 'b_site'] },
    b_site: { id: 'b_site', x: -18.5, z: -9.5, neighbors: ['b_main', 'b_short_exit', 'b_site_ct'] },
    b_site_ct: { id: 'b_site_ct', x: -17.0, z: -23, neighbors: ['ct_spawn', 'b_site'] },
  },
  patrolWaypoints: ['a_site', 'mid_center', 'b_site', 'ct_mid', 't_mid_entry'],
  boxes: [
    // Perimeter reinforced walls
    { id: 'wall_north', x: 0, y: 0, z: -35.5, w: 74, h: 6.4, d: 2, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'wall_south', x: 0, y: 0, z: 35.5, w: 74, h: 6.4, d: 2, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'wall_east', x: 36.5, y: 0, z: 0, w: 2, h: 6.4, d: 72, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'wall_west', x: -36.5, y: 0, z: 0, w: 2, h: 6.4, d: 72, material: 'concrete', penetrable: false, blocksSight: true },

    // Four central bastion pillars forming crossfire hub
    { id: 'arc_hub_nw', x: -8.0, y: 0, z: -8.0, w: 3.6, h: 4.6, d: 3.6, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'arc_hub_ne', x: 8.0, y: 0, z: -8.0, w: 3.6, h: 4.6, d: 3.6, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'arc_hub_sw', x: -8.0, y: 0, z: 8.0, w: 3.6, h: 4.6, d: 3.6, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'arc_hub_se', x: 8.0, y: 0, z: 8.0, w: 3.6, h: 4.6, d: 3.6, material: 'concrete', penetrable: false, blocksSight: true },

    // Quadrant crates in Mid leaving N-S and E-W axes open
    { id: 'arc_mid_crate_nw', x: -3.8, y: 0, z: -3.4, w: 1.9, h: 1.9, d: 1.9, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'arc_mid_crate_se', x: 3.8, y: 0, z: 3.4, w: 1.9, h: 1.9, d: 1.9, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'arc_mid_crate_ne', x: 3.8, y: 0, z: -3.4, w: 1.8, h: 1.3, d: 1.8, material: 'wood', penetrable: true },
    { id: 'arc_mid_crate_sw', x: -3.8, y: 0, z: 3.4, w: 1.8, h: 1.3, d: 1.8, material: 'wood', penetrable: true },

    // Spawn snow-bunker cover
    { id: 'arc_ct_cover_l', x: -6.5, y: 0, z: -18.5, w: 3.6, h: 1.25, d: 1.2, material: 'concrete', penetrable: false },
    { id: 'arc_ct_cover_r', x: 6.5, y: 0, z: -18.5, w: 3.6, h: 1.25, d: 1.2, material: 'concrete', penetrable: false },
    { id: 'arc_t_cover_l', x: -6.5, y: 0, z: 18.5, w: 3.6, h: 1.25, d: 1.2, material: 'concrete', penetrable: false },
    { id: 'arc_t_cover_r', x: 6.5, y: 0, z: 18.5, w: 3.6, h: 1.25, d: 1.2, material: 'concrete', penetrable: false },

    // East Wing (Bombsite A)
    { id: 'arc_a_bunker_w', x: 16.0, y: 0, z: -1.5, w: 3.0, h: 4.5, d: 8.0, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'arc_a_bunker_e', x: 29.5, y: 0, z: -1.5, w: 5.0, h: 4.5, d: 8.5, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'arc_a_site_container', x: 27.5, y: 0, z: -17.0, w: 5.8, h: 2.7, d: 2.6, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'arc_a_site_crate_1', x: 21.5, y: 0, z: -14.2, w: 2.1, h: 2.0, d: 2.1, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'arc_a_site_crate_2', x: 24.0, y: 0, z: -9.5, w: 2.0, h: 1.45, d: 2.0, material: 'wood', penetrable: true },
    { id: 'arc_a_ct_pillar', x: 20.5, y: 0, z: -24.0, w: 2.6, h: 4.2, d: 2.6, material: 'concrete', penetrable: false, blocksSight: true },

    // West Wing (Bombsite B)
    { id: 'arc_b_bunker_e', x: -16.0, y: 0, z: -1.5, w: 3.0, h: 4.5, d: 8.0, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'arc_b_bunker_w', x: -29.5, y: 0, z: -1.5, w: 5.0, h: 4.5, d: 8.5, material: 'concrete', penetrable: false, blocksSight: true },
    { id: 'arc_b_site_container', x: -27.5, y: 0, z: -17.0, w: 5.8, h: 2.7, d: 2.6, material: 'metal', penetrable: false, blocksSight: true },
    { id: 'arc_b_site_crate_1', x: -21.5, y: 0, z: -14.2, w: 2.1, h: 2.0, d: 2.1, material: 'wood', penetrable: true, blocksSight: true },
    { id: 'arc_b_site_crate_2', x: -24.0, y: 0, z: -9.5, w: 2.0, h: 1.45, d: 2.0, material: 'wood', penetrable: true },
    { id: 'arc_b_ct_pillar', x: -20.5, y: 0, z: -24.0, w: 2.6, h: 4.2, d: 2.6, material: 'concrete', penetrable: false, blocksSight: true },
  ],
  cameraFlyover: { radius: 26, height: 11.0, lookAt: { x: 0, y: 1.6, z: -4 } },
  coverOffsets: {
    A: [
      { x: 20.0, y: 0, z: -10.5 },
      { x: 24.0, y: 0, z: -12.0 },
      { x: 18.0, y: 0, z: -15.0 },
      { x: 23.0, y: 0, z: -7.5 },
    ],
    B: [
      { x: -20.0, y: 0, z: -10.5 },
      { x: -24.0, y: 0, z: -12.0 },
      { x: -18.0, y: 0, z: -15.0 },
      { x: -23.0, y: 0, z: -7.5 },
    ],
  },
};

export const MAPS: Record<MapId, TacticalMapDef> = {
  sandstorm: SANDSTORM_MAP,
  depot: DEPOT_MAP,
  arctic: ARCTIC_MAP,
};

export const MAP_LIST: readonly TacticalMapDef[] = [SANDSTORM_MAP, DEPOT_MAP, ARCTIC_MAP];

export function getMapDef(mapId: MapId = 'sandstorm'): TacticalMapDef {
  return MAPS[mapId] ?? SANDSTORM_MAP;
}

// Backward-compatible default exports (Sandstorm)
export const MAP_BOUNDS = SANDSTORM_MAP.bounds;
export const BOMBSITES = SANDSTORM_MAP.bombsites;
export const BUY_ZONES = SANDSTORM_MAP.buyZones;
export const CT_SPAWNS = SANDSTORM_MAP.ctSpawns;
export const T_SPAWNS = SANDSTORM_MAP.tSpawns;
export const TACTICAL_WAYPOINTS = SANDSTORM_MAP.waypoints;
export const MAP_BOXES = SANDSTORM_MAP.boxes;

export function isPointInBuyZone(
  x: number,
  z: number,
  team: 'CT' | 'T',
  mapId: MapId = 'sandstorm'
): boolean {
  const zone = getMapDef(mapId).buyZones[team];
  const dx = x - zone.x;
  const dz = z - zone.z;
  return dx * dx + dz * dz <= zone.radius * zone.radius;
}

export function getBombsiteAt(
  x: number,
  z: number,
  mapId: MapId = 'sandstorm'
): 'A' | 'B' | null {
  const sites = getMapDef(mapId).bombsites;
  for (const siteKey of ['A', 'B'] as const) {
    const site = sites[siteKey];
    const dx = x - site.x;
    const dz = z - site.z;
    if (dx * dx + dz * dz <= site.radius * site.radius) {
      return siteKey;
    }
  }
  return null;
}

export function getFloorHeightAt(_x: number, _z: number): number {
  return 0;
}

export function getCoverPositionNearSite(
  siteId: 'A' | 'B',
  index: number,
  mapId: MapId = 'sandstorm'
): Vec3 {
  const offsets = getMapDef(mapId).coverOffsets[siteId];
  return offsets[index % offsets.length];
}
