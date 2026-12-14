import type {
  BotDifficulty,
  LanLobbyState,
  LanMatchSnapshot,
  LanNetworkInfo,
  LanRoomSummary,
  LanShotFxEvent,
  MapId,
  Team,
  Vec3,
  WeaponId,
  WeaponSlot,
} from '../game/types';
import type { ClientToServerMessage, ServerToClientMessage } from './protocol';

function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return 'local_client';
  const key = 'strikeops_client_id';
  let id = window.sessionStorage.getItem(key);
  if (!id) {
    id = `op_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, id);
  }
  return id;
}

export interface LanClientCallbacks {
  onConnectionChange?: (connected: boolean) => void;
  onLobbyState?: (lobby: LanLobbyState | null) => void;
  onMatchSnapshot?: (snapshot: LanMatchSnapshot) => void;
  onShotFx?: (fx: LanShotFxEvent) => void;
  onRoundEnd?: (winner: Team, reason: string) => void;
  onError?: (message: string) => void;
}

export class LanClient {
  private ws: WebSocket | null = null;
  private clientId = getOrCreateClientId();
  private callsign = 'Player';
  private equippedSkins: Partial<Record<WeaponId, string>> = {};
  private callbacks: LanClientCallbacks;
  private reconnectTimer: number | null = null;
  private closedByUser = false;

  constructor(callbacks: LanClientCallbacks) {
    this.callbacks = callbacks;
  }

  public getClientId(): string {
    return this.clientId;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public connect(callsign: string, equippedSkins?: Partial<Record<WeaponId, string>>): void {
    this.callsign = callsign.trim().slice(0, 18) || 'Player';
    if (equippedSkins) this.equippedSkins = equippedSkins;
    this.closedByUser = false;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'hello', clientId: this.clientId, name: this.callsign, equippedSkins: this.equippedSkins });
      }
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onConnectionChange?.(true);
      this.send({ type: 'hello', clientId: this.clientId, name: this.callsign, equippedSkins: this.equippedSkins });
    };

    ws.onmessage = (evt) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(evt.data)) as ServerToClientMessage;
      } catch {
        return;
      }
      if (msg.type === 'welcome') {
        this.clientId = msg.clientId;
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem('strikeops_client_id', msg.clientId);
        }
      } else if (msg.type === 'room:lobby') {
        this.callbacks.onLobbyState?.(msg.lobby);
      } else if (msg.type === 'room:left') {
        this.callbacks.onLobbyState?.(null);
      } else if (msg.type === 'room:error') {
        this.callbacks.onError?.(msg.message);
      } else if (msg.type === 'match:snapshot') {
        this.callbacks.onMatchSnapshot?.(msg.snapshot);
      } else if (msg.type === 'fx:shot') {
        this.callbacks.onShotFx?.(msg.fx);
      } else if (msg.type === 'fx:roundEnd') {
        this.callbacks.onRoundEnd?.(msg.winner, msg.reason);
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) this.ws = null;
      this.callbacks.onConnectionChange?.(false);
      if (!this.closedByUser) {
        if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          this.connect(this.callsign);
        }, 1500);
      }
    };

    ws.onerror = () => {
      // Handled via onclose
    };
  }

  public disconnect(): void {
    this.closedByUser = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  private send(msg: ClientToServerMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public createRoom(
    name: string,
    team: Team,
    fillBots: boolean,
    botDifficulty: BotDifficulty = 'normal',
    equippedSkins?: Partial<Record<WeaponId, string>>,
    mapId: MapId = 'sandstorm'
  ): void {
    this.callsign = name.trim().slice(0, 18) || 'Player';
    if (equippedSkins) this.equippedSkins = equippedSkins;
    this.send({
      type: 'room:create',
      name: this.callsign,
      team,
      fillBots,
      botDifficulty,
      mapId,
      equippedSkins: this.equippedSkins,
    });
  }

  public joinRoom(code: string, name: string, equippedSkins?: Partial<Record<WeaponId, string>>): void {
    this.callsign = name.trim().slice(0, 18) || 'Player';
    if (equippedSkins) this.equippedSkins = equippedSkins;
    this.send({
      type: 'room:join',
      code: code.trim().toUpperCase(),
      name: this.callsign,
      equippedSkins: this.equippedSkins,
    });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
  }

  public switchTeam(team?: Team): void {
    this.send({ type: 'room:switchTeam', team });
  }

  public setFillBots(fillBots: boolean): void {
    this.send({ type: 'room:setFillBots', fillBots });
  }

  public setBotDifficulty(botDifficulty: BotDifficulty): void {
    this.send({ type: 'room:setBotDifficulty', botDifficulty });
  }

  public setMap(mapId: MapId): void {
    this.send({ type: 'room:setMap', mapId });
  }

  public sendEquippedSkins(equippedSkins: Partial<Record<WeaponId, string>>): void {
    this.equippedSkins = equippedSkins;
    this.send({ type: 'player:skins', equippedSkins });
  }

  public startMatch(): void {
    this.send({ type: 'room:start' });
  }

  public sendInput(payload: {
    pos: Vec3;
    vel: Vec3;
    yaw: number;
    pitch: number;
    crouching: boolean;
    grounded: boolean;
    activeSlot: WeaponSlot | 'c4';
  }): void {
    this.send({ type: 'player:input', ...payload });
  }

  public sendFire(payload: {
    origin: Vec3;
    dir: Vec3;
    activeSlot: WeaponSlot | 'c4';
    isScoped: boolean;
  }): void {
    this.send({ type: 'player:fire', ...payload });
  }

  public sendReload(): void {
    this.send({ type: 'player:reload' });
  }

  public sendBuy(item: WeaponId | 'armor' | 'kit'): void {
    this.send({ type: 'player:buy', item });
  }

  public sendBombUse(active: boolean): void {
    this.send({ type: 'player:bombUse', active });
  }
}

export async function fetchLanNetworkInfo(): Promise<LanNetworkInfo> {
  const res = await fetch('/api/network-info');
  if (!res.ok) throw new Error('Network info failed');
  return (await res.json()) as LanNetworkInfo;
}

export async function fetchLanRooms(): Promise<LanRoomSummary[]> {
  const res = await fetch('/api/rooms');
  if (!res.ok) return [];
  const data = (await res.json()) as { rooms?: LanRoomSummary[] };
  return data.rooms ?? [];
}
