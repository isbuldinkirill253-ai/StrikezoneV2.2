import type {
  BotDifficulty,
  LanLobbyState,
  LanMatchSnapshot,
  LanShotFxEvent,
  MapId,
  Team,
  Vec3,
  WeaponId,
  WeaponSlot,
} from '../game/types';

export type ClientToServerMessage =
  | { type: 'hello'; clientId: string; name: string; equippedSkins?: Partial<Record<WeaponId, string>> }
  | {
      type: 'room:create';
      name: string;
      team?: Team;
      fillBots?: boolean;
      botDifficulty?: BotDifficulty;
      mapId?: MapId;
      equippedSkins?: Partial<Record<WeaponId, string>>;
    }
  | { type: 'room:join'; code: string; name: string; equippedSkins?: Partial<Record<WeaponId, string>> }
  | { type: 'room:leave' }
  | { type: 'room:switchTeam'; team?: Team }
  | { type: 'room:setFillBots'; fillBots: boolean }
  | { type: 'room:setBotDifficulty'; botDifficulty: BotDifficulty }
  | { type: 'room:setMap'; mapId: MapId }
  | { type: 'room:start' }
  | {
      type: 'player:input';
      pos: Vec3;
      vel: Vec3;
      yaw: number;
      pitch: number;
      crouching: boolean;
      grounded: boolean;
      activeSlot: WeaponSlot | 'c4';
    }
  | {
      type: 'player:fire';
      origin: Vec3;
      dir: Vec3;
      activeSlot: WeaponSlot | 'c4';
      isScoped: boolean;
    }
  | { type: 'player:reload' }
  | { type: 'player:buy'; item: WeaponId | 'armor' | 'kit' }
  | { type: 'player:bombUse'; active: boolean }
  | { type: 'player:skins'; equippedSkins: Partial<Record<WeaponId, string>> };

export type ServerToClientMessage =
  | { type: 'welcome'; clientId: string }
  | { type: 'room:lobby'; lobby: LanLobbyState }
  | { type: 'room:left' }
  | { type: 'room:error'; message: string }
  | { type: 'match:snapshot'; snapshot: LanMatchSnapshot }
  | { type: 'fx:shot'; fx: LanShotFxEvent }
  | { type: 'fx:roundEnd'; winner: Team; reason: string };
