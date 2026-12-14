import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getBombsiteAt,
  getMapDef,
  isPointInBuyZone,
} from '../game/mapData';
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
  PLAYER_EYE_CROUCH,
  PLAYER_EYE_STAND,
  PLAYER_HEIGHT_CROUCH,
  PLAYER_HEIGHT_STAND,
  PLAYER_RADIUS,
  raycastMapBoxes,
  resolvePlayerMovement,
  traceBulletThroughMap,
} from '../game/physics';
import {
  WEAPONS,
  computeBulletDamage,
  computeShotSpread,
  getRecoilStep,
} from '../game/weapons';
import type {
  BombHudState,
  BotDifficulty,
  CombatantStats,
  GameScreenState,
  KillFeedItem,
  LanMatchSnapshot,
  LanShotFxEvent,
  MapId,
  MatchHudSnapshot,
  RoundPhase,
  Team,
  Vec3,
  WeaponId,
  WeaponSlot,
} from '../game/types';
import type { LanClient } from '../network/lanClient';
import { TacticalAudio } from './audio';
import {
  buildOperatorModel,
  buildPlantedC4Prop,
  buildViewmodelWeapon,
  setOperatorWeapon,
  type OperatorRig,
} from './models';
import { createMaterialPalette, type MaterialPalette } from './textures';

interface ActorEntity extends TacticalActorRef {
  name: string;
  isPlayer: boolean;
  isBot: boolean;
  grounded: boolean;
  hp: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  cash: number;
  kills: number;
  deaths: number;
  assists: number;
  primaryWeapon: WeaponId | null;
  secondaryWeapon: WeaponId;
  activeSlot: WeaponSlot | 'c4';
  magAmmo: Record<'primary' | 'secondary', number>;
  reserveAmmo: Record<'primary' | 'secondary', number>;
  fireCooldown: number;
  reloadTimer: number;
  consecutiveShots: number;
  recoilResetTimer: number;
  rig?: OperatorRig;
  skinId?: string | null;
  koTimer: number;
  aiBurstTimer: number;
  aiMuzzleTimer: number;
  walkPhase: number;
  // Network interpolation target (for LAN remote actors)
  netTargetPos?: Vec3;
  netTargetYaw?: number;
}

interface TracerSlot {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface SparkSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _dummy = new THREE.Object3D();

const CT_BOT_NAMES = ['Ghost', 'Vanguard', 'Atlas', 'Kestrel', 'Cipher'];
const T_BOT_NAMES = ['Viper', 'Mirage', 'Jackal', 'Cinder', 'Raptor'];

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private palette: MaterialPalette;
  private audio = new TacticalAudio();
  private isSoftwareGl: boolean;

  private onSnapshot: (snap: MatchHudSnapshot) => void;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private hudEmitAccum = 0;
  private titleElapsed = 0;

  // Viewmodel rig attached to camera
  private viewmodelRoot = new THREE.Group();
  private viewmodels = new Map<
    WeaponId | 'c4',
    { group: THREE.Group; muzzleTip: THREE.Object3D; flashMesh: THREE.Mesh }
  >();
  private activeViewmodelKey: WeaponId | 'c4' = 'usp';
  private vmRecoilOffset = 0;
  private vmFlashTimer = 0;
  private muzzleLight!: THREE.PointLight;

  // Pooled FX
  private tracers: TracerSlot[] = [];
  private sparks: SparkSlot[] = [];
  private sparkInstanced: THREE.InstancedMesh;
  private decals: THREE.Mesh[] = [];
  private decalIndex = 0;
  private plantedC4Prop: { group: THREE.Group; ledMesh: THREE.Mesh };
  private bombBeepTimer = 0;

  // Raycast hitboxes for actors
  private botHitboxes: THREE.Object3D[] = [];
  private actorMap = new Map<string, ActorEntity>();

  // Match & Round state
  private screen: GameScreenState = 'title';
  private currentMapId: MapId = 'sandstorm';
  private envSceneGroup = new THREE.Group();
  private mapSceneGroup = new THREE.Group();
  private playerTeam: Team = 'CT';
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
  private killFeed: KillFeedItem[] = [];
  private killFeedSeq = 1;

  private bomb: BombHudState = {
    status: 'carried',
    site: null,
    fuseRemaining: MATCH_CONSTANTS.BOMB_FUSE_SECONDS,
    actionProgress: 0,
    x: 0,
    z: 0,
    carrierId: null,
  };
  private bombActionTimer = 0;

  // Player state & input
  private actors: ActorEntity[] = [];
  private player!: ActorEntity;
  private keysPressed = new Set<string>();
  private fireHeld = false;
  private fireJustPressed = false;
  private useHeld = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private isScoped = false;
  private currentEyeHeight = PLAYER_EYE_STAND;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private cameraShake = 0;
  private footstepAccum = 0;
  private hitmarkerTimer = 0;
  private hitmarkerHeadshot = false;
  private damageFlashTimer = 0;
  private damageDirectionAngle: number | null = null;
  private playerHeadshots = 0;
  private playerShotsFired = 0;
  private playerShotsHit = 0;
  private pointerLocked = false;
  private pointerLockEnabled = true;
  private pointerLockGraceUntil = 0;
  private sensitivity = 1.0;
  private spectateTargetId: string | null = null;

  // LAN Multiplayer mode state
  private gameMode: 'offline' | 'lan' = 'offline';
  private lanClient: LanClient | null = null;
  private lanInputAccum = 0;
  private lastSentUseHeld = false;
  private lastLanRoundNumber = 0;
  private lastLanRoundPhase: RoundPhase = 'buy';
  private lastLanPlayerKills = 0;
  private lastLanPlayerHeadshots = 0;

  // Bot difficulty, skins, inspect & credit rewards
  private botDifficulty: BotDifficulty = 'normal';
  private equippedSkins: Partial<Record<WeaponId, string>> = {};
  private inspectTimer = 0;
  private onCreditReward?: (delta: number, reason: string) => void;

  constructor(container: HTMLElement, onSnapshot: (snap: MatchHudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8bb8dc);
    this.scene.fog = new THREE.FogExp2(0xdec7a4, 0.0078);

    const initW = container.clientWidth || window.innerWidth;
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    const initAspect = initW / initH;
    this.camera = new THREE.PerspectiveCamera(
      this.computeBaseFov(initAspect),
      initAspect,
      0.08,
      260
    );
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.palette = createMaterialPalette(this.renderer, this.currentMapId);
    this.scene.add(this.envSceneGroup);
    this.scene.add(this.mapSceneGroup);
    this.muzzleLight = new THREE.PointLight(0xffb85c, 0, 8, 2);
    this.muzzleLight.position.set(0.18, -0.08, -0.75);
    this.camera.add(this.muzzleLight);
    this.rebuildMapEnvironment(this.currentMapId);
    this.setupViewmodels();

    // Pooled Tracers
    const tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6);
    tracerGeo.rotateX(Math.PI * 0.5);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffe29a,
      transparent: true,
      opacity: 0.85,
    });
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(tracerGeo, tracerMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracers.push({ mesh, life: 0, maxLife: 0.08 });
    }

    // Pooled Sparks (InstancedMesh)
    const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffb74d });
    this.sparkInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, 96);
    this.sparkInstanced.frustumCulled = false;
    for (let i = 0; i < 96; i++) {
      this.sparks.push({ active: false, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.25 });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.sparkInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.scene.add(this.sparkInstanced);

    // Pooled Bullet Impact Decals
    const decalGeo = new THREE.PlaneGeometry(0.14, 0.14);
    const decalMat = new THREE.MeshBasicMaterial({
      color: 0x161618,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    for (let i = 0; i < 32; i++) {
      const m = new THREE.Mesh(decalGeo, decalMat);
      m.visible = false;
      this.scene.add(m);
      this.decals.push(m);
    }

    this.plantedC4Prop = buildPlantedC4Prop();
    this.plantedC4Prop.group.visible = false;
    this.scene.add(this.plantedC4Prop.group);

    this.initMatch('CT', false);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  private clearGroupDisposables(group: THREE.Group): void {
    const keepMats = new Set<THREE.Material>([
      this.palette.sandstone,
      this.palette.sandFloor,
      this.palette.concrete,
      this.palette.wood,
      this.palette.woodDoor,
      this.palette.metal,
      this.palette.skyDome,
      this.palette.tarpWarm,
      this.palette.tarpCool,
      this.palette.siteDecalA,
      this.palette.siteDecalB,
      this.palette.signA,
      this.palette.signB,
      this.palette.wallAo,
      this.palette.contactShadow,
    ]);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !keepMats.has(m)) {
            m.dispose();
          }
        }
      }
    });
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private rebuildMapEnvironment(mapId: MapId): void {
    this.currentMapId = mapId;
    this.clearGroupDisposables(this.envSceneGroup);
    this.clearGroupDisposables(this.mapSceneGroup);
    this.palette.dispose();
    this.palette = createMaterialPalette(this.renderer, mapId);

    if (mapId === 'depot') {
      this.scene.background = new THREE.Color(0x88a4be);
      this.scene.fog = new THREE.FogExp2(0x9cb1c4, 0.0068);
    } else if (mapId === 'arctic') {
      this.scene.background = new THREE.Color(0xb6d6eb);
      this.scene.fog = new THREE.FogExp2(0xd2e5f2, 0.0062);
    } else {
      this.scene.background = new THREE.Color(0x8bb8dc);
      this.scene.fog = new THREE.FogExp2(0xdec7a4, 0.0078);
    }

    // Reset decals on map swap
    for (const d of this.decals) {
      d.visible = false;
    }

    this.setupLightingAndEnvironment();
    this.buildTacticalMapMeshes();
  }

  public setPreviewMap(mapId: MapId): void {
    if (this.currentMapId === mapId) return;
    if (this.screen === 'title') {
      this.initMatch(this.playerTeam, false, mapId);
    }
  }

  private setupLightingAndEnvironment(): void {
    const mapId = this.currentMapId;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(195, 24, 16), this.palette.skyDome);
    skyDome.rotation.y = 0.65;
    this.envSceneGroup.add(skyDome);

    const hemiColors: Record<MapId, [number, number, number]> = {
      sandstorm: [0xaad5f7, 0x876742, 0.72],
      depot: [0xbcd2e6, 0x525a64, 0.78],
      arctic: [0xdcf0ff, 0x89a2b8, 0.85],
    };
    const [skyCol, groundCol, hemiInt] = hemiColors[mapId];
    const hemi = new THREE.HemisphereLight(skyCol, groundCol, hemiInt);
    this.envSceneGroup.add(hemi);

    const sunColor =
      mapId === 'arctic' ? 0xf2f8ff : mapId === 'depot' ? 0xfff5e6 : 0xffe9c2;
    const sunInt = mapId === 'arctic' ? 1.85 : mapId === 'depot' ? 1.8 : 2.05;
    const sun = new THREE.DirectionalLight(sunColor, sunInt);
    sun.position.set(mapId === 'arctic' ? -28 : 32, 48, 24);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 115;
    const d = 46;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.envSceneGroup.add(sun);

    const rim = new THREE.DirectionalLight(
      mapId === 'arctic' ? 0x8ec5f5 : 0x9bc4f2,
      mapId === 'arctic' ? 0.56 : 0.44
    );
    rim.position.set(-28, 22, -30);
    this.envSceneGroup.add(rim);

    const bounce = new THREE.DirectionalLight(
      mapId === 'arctic' ? 0xcde2f2 : mapId === 'depot' ? 0x768291 : 0xe5c391,
      0.26
    );
    bounce.position.set(0, -10, 0);
    this.envSceneGroup.add(bounce);
  }

  private buildTacticalMapMeshes(): void {
    const mapId = this.currentMapId;
    const mapDef = getMapDef(mapId);

    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      this.palette.sandFloor
    );
    outerGround.rotation.x = -Math.PI * 0.5;
    outerGround.position.y = 0;
    outerGround.receiveShadow = true;
    this.mapSceneGroup.add(outerGround);

    const skylineDarkMat = new THREE.MeshStandardMaterial({
      color: mapId === 'arctic' ? 0x5c7185 : mapId === 'depot' ? 0x3b424c : 0x8d7252,
      roughness: 0.9,
      metalness: 0.08,
    });

    if (mapId === 'sandstorm') {
      const duneMat = new THREE.MeshStandardMaterial({ color: 0xc2a278, roughness: 0.96, metalness: 0 });
      const skylineMat = new THREE.MeshStandardMaterial({ color: 0xc6a982, roughness: 0.92, metalness: 0.02 });
      const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2d, roughness: 0.9 });
      const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x456938, roughness: 0.82, side: THREE.DoubleSide });

      const ridgeCoords = [
        [0, -72, 160, 14, 34],
        [0, 72, 160, 12, 34],
        [-74, 0, 32, 16, 160],
        [74, 0, 32, 15, 160],
      ];
      for (const [rx, rz, rw, rh, rd] of ridgeCoords) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), duneMat);
        m.position.set(rx, rh * 0.5 - 1, rz);
        this.mapSceneGroup.add(m);
      }

      const skylineBlocks: Array<[number, number, number, number, number]> = [
        [-28, -46, 14, 11, 10],
        [-6, -48, 18, 13.5, 10],
        [22, -46, 15, 10.5, 11],
        [-26, 46, 16, 10, 10],
        [18, 47, 18, 12, 10],
        [48, -22, 11, 13, 16],
        [48, 16, 11, 11, 18],
        [-48, -18, 11, 14, 16],
        [-48, 18, 11, 10.5, 16],
      ];
      for (const [bx, bz, bw, bh, bd] of skylineBlocks) {
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), skylineMat);
        bldg.position.set(bx, bh * 0.5, bz);
        this.mapSceneGroup.add(bldg);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.45, bd + 0.4), skylineDarkMat);
        cap.position.set(bx, bh + 0.22, bz);
        this.mapSceneGroup.add(cap);
        const unit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 2.2), this.palette.metal);
        unit.position.set(bx + bw * 0.2, bh + 0.7, bz);
        this.mapSceneGroup.add(unit);
      }

      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 21, 10), skylineMat);
      tower.position.set(8, 10.5, -52);
      const towerDome = new THREE.Mesh(new THREE.SphereGeometry(1.85, 12, 10), this.palette.concrete);
      towerDome.position.set(8, 21.4, -52);
      this.mapSceneGroup.add(tower, towerDome);

      for (const [px, pz] of [[-31, -39], [31, -39], [-32, 39], [32, 39]]) {
        const pGroup = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 9.5, 8), palmTrunkMat);
        trunk.position.y = 4.75;
        pGroup.add(trunk);
        for (let f = 0; f < 6; f++) {
          const frond = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.8, 4), palmLeafMat);
          frond.scale.set(0.35, 1, 0.12);
          const a = (f / 6) * Math.PI * 2;
          frond.position.set(Math.cos(a) * 1.35, 9.2, Math.sin(a) * 1.35);
          frond.rotation.z = -Math.PI * 0.38;
          frond.rotation.y = -a;
          pGroup.add(frond);
        }
        pGroup.position.set(px, 0, pz);
        this.mapSceneGroup.add(pGroup);
      }
    } else if (mapId === 'depot') {
      const dockMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85, metalness: 0.25 });
      const craneYellowMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.45 });
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.2, metalness: 0.5 });

      const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 64), waterMat);
      sea.rotation.x = -Math.PI * 0.5;
      sea.position.set(0, 0.02, -74);
      this.mapSceneGroup.add(sea);

      // Dockyard warehouse silhouettes & stacked shipping containers beyond walls
      const warehouseSpots: Array<[number, number, number, number, number]> = [
        [-48, -14, 12, 13, 24],
        [-48, 22, 12, 11, 20],
        [48, -14, 12, 14, 24],
        [48, 22, 12, 11, 20],
        [-22, 49, 24, 12, 12],
        [22, 49, 24, 12, 12],
      ];
      for (const [wx, wz, ww, wh, wd] of warehouseSpots) {
        const whMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), dockMat);
        whMesh.position.set(wx, wh * 0.5, wz);
        this.mapSceneGroup.add(whMesh);
      }
      // Twin port gantry cranes overlooking north harbor
      for (const cx of [-20, 20]) {
        const legL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 22, 1.4), craneYellowMat);
        legL.position.set(cx - 4, 11, -46);
        const legR = legL.clone();
        legR.position.set(cx + 4, 11, -46);
        const boom = new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, 26), craneYellowMat);
        boom.position.set(cx, 21.5, -42);
        this.mapSceneGroup.add(legL, legR, boom);
      }
    } else {
      // Arctic snow ridges, research radar dome & frosted pines
      const snowRidgeMat = new THREE.MeshStandardMaterial({ color: 0xdbe8f4, roughness: 0.85, metalness: 0.02 });
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x2a453a, roughness: 0.85 });
      const domeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.3 });

      for (const [rx, rz, rw, rh, rd] of [
        [0, -72, 170, 18, 34],
        [0, 72, 170, 14, 34],
        [-74, 0, 34, 18, 170],
        [74, 0, 34, 16, 170],
      ]) {
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), snowRidgeMat);
        ridge.position.set(rx, rh * 0.5 - 1, rz);
        this.mapSceneGroup.add(ridge);
      }

      const radarBase = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.4, 9, 12), this.palette.concrete);
      radarBase.position.set(0, 4.5, -49);
      const radome = new THREE.Mesh(new THREE.SphereGeometry(5.2, 16, 14), domeMat);
      radome.position.set(0, 11.2, -49);
      this.mapSceneGroup.add(radarBase, radome);

      for (const [tx, tz] of [[-42, -40], [42, -40], [-44, 42], [44, 42], [-44, 4], [44, -4]]) {
        const tree = new THREE.Group();
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6.5, 7), pineMat);
        c1.position.y = 4.2;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 5.2, 7), snowRidgeMat);
        c2.position.y = 7.2;
        tree.add(c1, c2);
        tree.position.set(tx, 0, tz);
        this.mapSceneGroup.add(tree);
      }
    }

    // Build tactical walls, crates, and containers from active mapDef.boxes
    for (const b of mapDef.boxes) {
      const mat =
        b.id === 'mid_wood_door_l' || b.id === 'mid_wood_door_r'
          ? this.palette.woodDoor
          : b.material === 'wood'
          ? this.palette.wood
          : b.material === 'concrete'
          ? this.palette.concrete
          : b.material === 'metal'
          ? this.palette.metal
          : this.palette.sandstone;

      const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(b.x, b.y + b.h * 0.5, b.z);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      this.mapSceneGroup.add(mesh);

      if (b.y === 0) {
        const aoPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(b.w + 0.9, b.d + 0.9),
          this.palette.contactShadow
        );
        aoPlane.rotation.x = -Math.PI * 0.5;
        aoPlane.position.set(b.x, 0.011, b.z);
        this.mapSceneGroup.add(aoPlane);
      }

      if ((b.material === 'sandstone' || b.material === 'concrete') && b.h >= 4.0) {
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(b.w + 0.22, 0.28, b.d + 0.22),
          this.palette.concrete
        );
        trim.position.set(b.x, b.y + b.h + 0.14, b.z);
        this.mapSceneGroup.add(trim);

        const plinth = new THREE.Mesh(
          new THREE.BoxGeometry(b.w + 0.12, 0.36, b.d + 0.12),
          skylineDarkMat
        );
        plinth.position.set(b.x, 0.18, b.z);
        this.mapSceneGroup.add(plinth);
      }

      if (b.material === 'concrete' && b.h < 2.0) {
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(b.w * 0.92, 0.14, b.d * 0.72),
          this.palette.concrete
        );
        cap.position.set(b.x, b.y + b.h + 0.07, b.z);
        this.mapSceneGroup.add(cap);
      }

      if (b.id === 'mid_wood_door_l' || b.id === 'mid_wood_door_r') {
        const strapMat = new THREE.MeshStandardMaterial({ color: 0x20252b, roughness: 0.4, metalness: 0.8 });
        for (const sy of [0.7, 2.3]) {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.04, 0.14, b.d + 0.06), strapMat);
          strap.position.set(b.x, sy, b.z);
          this.mapSceneGroup.add(strap);
        }
      }
    }

    if (mapId === 'sandstorm') {
      const woodBeamMat = new THREE.MeshStandardMaterial({ color: 0x5c3c1e, roughness: 0.85 });
      const midArchTop = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.9, 1.4), this.palette.sandstone);
      midArchTop.position.set(0, 4.9, -3.7);
      this.mapSceneGroup.add(midArchTop);

      const pergolaSpots: Array<{ x: number; z: number; w: number; d: number; warm: boolean }> = [
        { x: 0, z: 10, w: 16, d: 6.5, warm: true },
        { x: 0, z: -12, w: 16, d: 5.5, warm: false },
        { x: 20, z: -12, w: 11, d: 5.2, warm: true },
        { x: -20, z: -14, w: 11, d: 5.2, warm: false },
      ];
      for (const p of pergolaSpots) {
        for (let i = -2; i <= 2; i++) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.18, 0.22), woodBeamMat);
          beam.position.set(p.x, 4.65, p.z + i * (p.d * 0.22));
          this.mapSceneGroup.add(beam);
        }
        const tarp = new THREE.Mesh(
          new THREE.PlaneGeometry(p.w * 0.84, p.d * 0.78),
          p.warm ? this.palette.tarpWarm : this.palette.tarpCool
        );
        tarp.rotation.x = -Math.PI * 0.5;
        tarp.position.set(p.x, 4.78, p.z);
        this.mapSceneGroup.add(tarp);
      }

      const signAFront = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), this.palette.signA);
      signAFront.position.set(9.5, 2.6, 16.05);
      const signBFront = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), this.palette.signB);
      signBFront.position.set(-9.5, 2.6, 16.05);
      const signASite = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), this.palette.signA);
      signASite.position.set(17, 2.9, 0.0);
      signASite.rotation.y = Math.PI;
      const signBSite = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), this.palette.signB);
      signBSite.position.set(-17, 2.9, 0.0);
      signBSite.rotation.y = Math.PI;
      this.mapSceneGroup.add(signAFront, signBFront, signASite, signBSite);
    } else {
      // Tactical directional wall signs for Depot and Arctic
      const signA = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), this.palette.signA);
      signA.position.set(11, 2.8, 15.1);
      const signB = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), this.palette.signB);
      signB.position.set(-11, 2.8, 15.1);
      this.mapSceneGroup.add(signA, signB);
    }

    // Composite grounded military fuel barrels near bombsites
    const barrelBodyMat = new THREE.MeshStandardMaterial({
      color: mapId === 'arctic' ? 0xc2412d : mapId === 'depot' ? 0x1d4ed8 : 0x3b634b,
      roughness: 0.42,
      metalness: 0.58,
    });
    const barrelRimMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.35, metalness: 0.85 });
    const barrelSpots =
      mapId === 'depot'
        ? [[26, -7], [-26, -7], [5.5, 4.2], [-5.5, 4.2], [18, -17]]
        : mapId === 'arctic'
        ? [[25, -13], [-25, -13], [6, 5.5], [-6, 5.5], [16, -15]]
        : [[25.6, -12.8], [-25.6, -14.8], [4.5, 4.5], [15.8, -14.5], [-15.8, -19.2]];
    for (const [bx, bz] of barrelSpots) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 14), barrelBodyMat);
      body.position.y = 0.525;
      body.castShadow = !this.isSoftwareGl;
      const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 8, 16), barrelRimMat);
      topRim.rotation.x = Math.PI * 0.5;
      topRim.position.y = 1.04;
      const midBand = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.08, 14), barrelRimMat);
      midBand.position.y = 0.55;
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12), this.palette.contactShadow);
      shadow.rotation.x = -Math.PI * 0.5;
      shadow.position.y = 0.015;
      g.add(body, topRim, midBand, shadow);
      g.position.set(bx, 0, bz);
      this.mapSceneGroup.add(g);
    }

    // Bombsite A & B painted ground decals
    const decalA = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), this.palette.siteDecalA);
    decalA.rotation.x = -Math.PI * 0.5;
    decalA.position.set(mapDef.bombsites.A.x, 0.025, mapDef.bombsites.A.z);
    this.mapSceneGroup.add(decalA);

    const decalB = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), this.palette.siteDecalB);
    decalB.rotation.x = -Math.PI * 0.5;
    decalB.position.set(mapDef.bombsites.B.x, 0.025, mapDef.bombsites.B.z);
    this.mapSceneGroup.add(decalB);
  }

  private setupViewmodels(): void {
    this.viewmodelRoot.position.set(0.19, -0.175, -0.27);
    this.camera.add(this.viewmodelRoot);
    this.rebuildViewmodels();
  }

  private rebuildViewmodels(): void {
    for (const vm of this.viewmodels.values()) {
      this.viewmodelRoot.remove(vm.group);
      vm.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose());
          } else if (mat) {
            mat.dispose();
          }
        }
      });
    }
    this.viewmodels.clear();

    const keys: (WeaponId | 'c4')[] = [
      'usp',
      'glock',
      'deagle',
      'mp9',
      'p90',
      'ak47',
      'm4a1',
      'awp',
      'knife',
      'c4',
    ];
    for (const key of keys) {
      const skinId = key === 'c4' ? null : (this.equippedSkins[key] ?? null);
      const vm = buildViewmodelWeapon(key, skinId, { team: this.playerTeam });
      vm.group.visible = false;
      this.viewmodelRoot.add(vm.group);
      this.viewmodels.set(key, vm);
    }
    this.syncActiveViewmodel();
  }

  public setBotDifficulty(diff: BotDifficulty): void {
    this.botDifficulty = diff;
  }

  public setEquippedSkins(skins: Partial<Record<WeaponId, string>>): void {
    this.equippedSkins = { ...skins };
    this.rebuildViewmodels();
  }

  public setCreditRewardHandler(cb: ((delta: number, reason: string) => void) | undefined): void {
    this.onCreditReward = cb;
  }

  public playCaseTick(): void {
    this.audio.playCaseTick();
  }

  public playCaseWin(): void {
    this.audio.playCaseWin();
  }

  public triggerInspect(): void {
    if (this.screen !== 'playing' || !this.player?.alive || this.isScoped || this.player.reloadTimer > 0) return;
    this.inspectTimer = 1.75;
  }

  private getActorHeldWeapon(actor: ActorEntity): WeaponId {
    if (actor.activeSlot === 'primary' && actor.primaryWeapon) return actor.primaryWeapon;
    if (actor.activeSlot === 'melee') return 'knife';
    return actor.secondaryWeapon;
  }

  private syncActiveViewmodel(): void {
    if (!this.player) return;
    const key: WeaponId | 'c4' =
      this.player.activeSlot === 'c4'
        ? 'c4'
        : this.player.activeSlot === 'primary' && this.player.primaryWeapon
        ? this.player.primaryWeapon
        : this.player.activeSlot === 'secondary'
        ? this.player.secondaryWeapon
        : 'knife';

    if (this.activeViewmodelKey !== key) {
      const prev = this.viewmodels.get(this.activeViewmodelKey);
      if (prev) prev.group.visible = false;
      this.activeViewmodelKey = key;
    }
    const cur = this.viewmodels.get(key);
    if (cur) {
      cur.group.visible = this.screen !== 'title' && this.player.alive && !this.isScoped;
    }
  }

  public setLanClient(client: LanClient | null): void {
    this.lanClient = client;
  }

  public exitLanMatch(): void {
    this.gameMode = 'offline';
    this.initMatch(this.playerTeam, false, this.currentMapId);
  }

  public initMatch(team: Team, startImmediately: boolean, mapId?: MapId): void {
    this.gameMode = 'offline';
    this.spectateTargetId = null;
    if (mapId && mapId !== this.currentMapId) {
      this.rebuildMapEnvironment(mapId);
    }
    const mapDef = getMapDef(this.currentMapId);
    const teamChanged = this.playerTeam !== team;
    this.playerTeam = team;
    if (teamChanged) {
      this.rebuildViewmodels();
    }
    this.ctScore = 0;
    this.tScore = 0;
    this.ctLossStreak = 0;
    this.tLossStreak = 0;
    this.roundNumber = 1;
    this.matchWinner = null;
    this.killFeed = [];
    this.playerHeadshots = 0;
    this.playerShotsFired = 0;
    this.playerShotsHit = 0;

    // Dispose old bot rigs
    for (const actor of this.actors) {
      if (actor.rig) {
        this.scene.remove(actor.rig.root);
      }
    }
    this.actors = [];
    this.actorMap.clear();
    this.botHitboxes = [];

    // Create 5 CT and 5 T actors
    let ctIdx = 0;
    let tIdx = 0;

    const createActor = (
      id: string,
      name: string,
      actorTeam: Team,
      isPlayer: boolean,
      spawnIdx: number
    ): ActorEntity => {
      const spawn = actorTeam === 'CT' ? mapDef.ctSpawns[spawnIdx] : mapDef.tSpawns[spawnIdx];
      const pistol = getDefaultPistol(actorTeam);
      const spec = WEAPONS[pistol];
      const actor: ActorEntity = {
        id,
        name,
        team: actorTeam,
        isPlayer,
        isBot: !isPlayer,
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
        primaryWeapon: null,
        secondaryWeapon: pistol,
        activeSlot: 'secondary',
        hasC4: false,
        magAmmo: { primary: 0, secondary: spec.magSize },
        reserveAmmo: { primary: 0, secondary: spec.reserveMax },
        fireCooldown: 0,
        reloadTimer: 0,
        consecutiveShots: 0,
        recoilResetTimer: 0,
        koTimer: 0,
        waypointPath: [],
        targetSite: spawnIdx % 2 === 0 ? 'A' : 'B',
        aiReactionTimer: 0.45,
        aiBurstTimer: 0,
        aiStrafeDir: spawnIdx % 2 === 0 ? 1 : -1,
        aiStrafeTimer: 1.2,
        aiBurstShots: 0,
        aiBurstPauseTimer: 0,
        aiMuzzleTimer: 0,
        walkPhase: 0,
        stuckTimer: 0,
        lastProgressPos: { x: spawn.x, y: spawn.y, z: spawn.z },
        patrolIndex: spawnIdx,
      };

      if (!isPlayer) {
        const rig = buildOperatorModel(actorTeam, id, this.palette.contactShadow);
        rig.root.position.set(spawn.x, spawn.y, spawn.z);
        this.scene.add(rig.root);
        actor.rig = rig;
        this.botHitboxes.push(...rig.hitboxes);
        setOperatorWeapon(rig, this.getActorHeldWeapon(actor));
      }

      this.actorMap.set(id, actor);
      this.actors.push(actor);
      return actor;
    };

    // Slot 0 of playerTeam is the human player
    if (team === 'CT') {
      this.player = createActor('player', 'You', 'CT', true, ctIdx++);
    } else {
      this.player = createActor('player', 'You', 'T', true, tIdx++);
    }

    while (ctIdx < 5) {
      createActor(`ct_${ctIdx}`, CT_BOT_NAMES[ctIdx], 'CT', false, ctIdx);
      ctIdx++;
    }
    while (tIdx < 5) {
      createActor(`t_${tIdx}`, T_BOT_NAMES[tIdx], 'T', false, tIdx);
      tIdx++;
    }

    this.setupRound();

    if (startImmediately) {
      this.setScreen('playing');
    } else {
      this.setScreen('title');
    }
    this.emitHudSnapshot();
  }

  public applyLanSnapshot(snap: LanMatchSnapshot, localClientId: string): void {
    const localSnap = snap.actors.find((a) => a.id === localClientId);
    if (!localSnap) return;

    if (snap.mapId && snap.mapId !== this.currentMapId) {
      this.rebuildMapEnvironment(snap.mapId);
    }

    const isFreshMatch =
      this.gameMode !== 'lan' ||
      this.actors.length !== snap.actors.length ||
      this.actors.some((a, idx) => a.id !== snap.actors[idx]?.id);

    const isNewRound =
      isFreshMatch ||
      snap.roundNumber !== this.lastLanRoundNumber ||
      (this.lastLanRoundPhase === 'roundEnd' && snap.roundPhase !== 'roundEnd');

    this.gameMode = 'lan';
    const teamChanged = this.playerTeam !== localSnap.team;
    this.playerTeam = localSnap.team;
    if (teamChanged) {
      this.rebuildViewmodels();
    }
    this.ctScore = snap.ctScore;
    this.tScore = snap.tScore;
    this.roundNumber = snap.roundNumber;
    this.roundPhase = snap.roundPhase;
    this.phaseTimeLeft = snap.phaseTimeLeft;
    this.buyTimeLeft = snap.buyTimeLeft;
    this.roundWinner = snap.roundWinner;
    this.roundEndReason = snap.roundEndReason;
    const prevMatchWinner = this.matchWinner;
    this.matchWinner = snap.matchWinner;
    if (!prevMatchWinner && snap.matchWinner && snap.matchWinner === this.playerTeam) {
      this.onCreditReward?.(300, 'match_win');
    }
    this.bomb = { ...snap.bomb };
    this.killFeed = [...snap.killFeed];
    this.lastLanRoundNumber = snap.roundNumber;
    this.lastLanRoundPhase = snap.roundPhase;

    if (isFreshMatch) {
      this.lastLanPlayerKills = localSnap.kills;
      this.lastLanPlayerHeadshots = localSnap.headshots;
      for (const actor of this.actors) {
        if (actor.rig) this.scene.remove(actor.rig.root);
      }
      this.actors = [];
      this.actorMap.clear();
      this.botHitboxes = [];

      for (const a of snap.actors) {
        const isLocal = a.id === localClientId;
        const entity: ActorEntity = {
          id: a.id,
          name: a.name,
          team: a.team,
          isPlayer: isLocal,
          isBot: Boolean(a.isBot),
          alive: a.alive,
          pos: { x: a.x, y: a.y, z: a.z },
          vel: { x: 0, y: 0, z: 0 },
          yaw: a.yaw,
          pitch: a.pitch,
          grounded: a.grounded,
          crouching: a.crouching,
          hp: a.hp,
          armor: a.armor,
          hasHelmet: a.hasHelmet,
          hasDefuseKit: a.hasDefuseKit,
          cash: a.cash,
          kills: a.kills,
          deaths: a.deaths,
          assists: a.assists,
          primaryWeapon: a.primaryWeapon,
          secondaryWeapon: a.secondaryWeapon,
          activeSlot: a.activeSlot,
          skinId: a.skinId ?? null,
          hasC4: a.hasC4,
          magAmmo: { primary: a.magAmmoPrimary, secondary: a.magAmmoSecondary },
          reserveAmmo: { primary: a.reserveAmmoPrimary, secondary: a.reserveAmmoSecondary },
          fireCooldown: 0,
          reloadTimer: a.reloadTimer,
          consecutiveShots: 0,
          recoilResetTimer: 0,
          koTimer: a.alive ? 0 : 1,
          waypointPath: [],
          targetSite: 'A',
          aiReactionTimer: 0.45,
          aiBurstTimer: 0,
          aiStrafeDir: 1,
          aiStrafeTimer: 1,
          aiMuzzleTimer: 0,
          walkPhase: 0,
          stuckTimer: 0,
          lastProgressPos: { x: a.x, y: a.y, z: a.z },
          patrolIndex: 0,
          netTargetPos: { x: a.x, y: a.y, z: a.z },
          netTargetYaw: a.yaw,
        };
        if (!isLocal) {
          const rig = buildOperatorModel(a.team, a.id, this.palette.contactShadow);
          rig.root.position.set(a.x, a.y, a.z);
          rig.root.rotation.y = a.yaw + Math.PI;
          this.scene.add(rig.root);
          entity.rig = rig;
          this.botHitboxes.push(...rig.hitboxes);
          setOperatorWeapon(rig, this.getActorHeldWeapon(entity), entity.skinId);
        } else {
          this.player = entity;
        }
        this.actors.push(entity);
        this.actorMap.set(entity.id, entity);
      }
      this.spectateTargetId = null;
      this.syncActiveViewmodel();
      this.syncCameraToPlayer(0);
    } else {
      for (const a of snap.actors) {
        const entity = this.actorMap.get(a.id);
        if (!entity) continue;

        const wasAlive = entity.alive;
        entity.alive = a.alive;
        entity.hp = a.hp;
        entity.armor = a.armor;
        entity.hasHelmet = a.hasHelmet;
        entity.hasDefuseKit = a.hasDefuseKit;
        entity.cash = a.cash;
        entity.kills = a.kills;
        entity.deaths = a.deaths;
        entity.assists = a.assists;
        entity.primaryWeapon = a.primaryWeapon;
        entity.secondaryWeapon = a.secondaryWeapon;
        entity.skinId = a.skinId ?? null;
        entity.hasC4 = a.hasC4;
        entity.magAmmo.primary = a.magAmmoPrimary;
        entity.magAmmo.secondary = a.magAmmoSecondary;
        entity.reserveAmmo.primary = a.reserveAmmoPrimary;
        entity.reserveAmmo.secondary = a.reserveAmmoSecondary;

        if (entity.isPlayer) {
          if (a.kills > this.lastLanPlayerKills) {
            const dk = a.kills - this.lastLanPlayerKills;
            const dhs = Math.max(0, a.headshots - this.lastLanPlayerHeadshots);
            this.onCreditReward?.(dk * 50 + dhs * 25, dhs > 0 ? 'hs_kill' : 'kill');
          }
          this.lastLanPlayerKills = a.kills;
          this.lastLanPlayerHeadshots = a.headshots;
          this.playerHeadshots = a.headshots;
          this.playerShotsFired = a.shotsFired;
          this.playerShotsHit = a.shotsHit;
          if (isNewRound) {
            entity.pos = { x: a.x, y: a.y, z: a.z };
            entity.vel = { x: 0, y: 0, z: 0 };
            entity.yaw = a.yaw;
            entity.pitch = a.pitch;
            entity.activeSlot = a.activeSlot;
            entity.crouching = false;
            entity.reloadTimer = 0;
            this.isScoped = false;
            this.inspectTimer = 0;
            this.recoilPitch = 0;
            this.recoilYaw = 0;
            this.spectateTargetId = null;
            this.camera.fov = this.computeBaseFov(this.camera.aspect);
            this.camera.updateProjectionMatrix();
            this.syncActiveViewmodel();
          } else {
            // Sync activeSlot if buy changed primary/secondary
            if (entity.activeSlot !== a.activeSlot && a.primaryWeapon && this.buyTimeLeft > 0) {
              entity.activeSlot = a.activeSlot;
              this.syncActiveViewmodel();
            }
            if (wasAlive && !entity.alive) {
              this.onLocalPlayerDied();
            }
          }
        } else {
          entity.crouching = a.crouching;
          entity.activeSlot = a.activeSlot;
          entity.netTargetPos = { x: a.x, y: a.y, z: a.z };
          entity.netTargetYaw = a.yaw;
          entity.pitch = a.pitch;
          if (entity.rig) {
            setOperatorWeapon(entity.rig, this.getActorHeldWeapon(entity), entity.skinId);
          }
          if (isNewRound) {
            entity.pos = { x: a.x, y: a.y, z: a.z };
            entity.yaw = a.yaw;
            entity.koTimer = 0;
            if (entity.rig) {
              entity.rig.root.visible = true;
              entity.rig.bodyGroup.rotation.set(0, 0, 0);
              entity.rig.bodyGroup.position.set(0, 0, 0);
              entity.rig.root.position.set(a.x, a.y, a.z);
              entity.rig.root.rotation.y = a.yaw + Math.PI;
            }
          }
        }
      }
    }

    // Sync planted/dropped C4 3D prop
    if (
      this.bomb.status === 'dropped' ||
      this.bomb.status === 'planted' ||
      this.bomb.status === 'defusing'
    ) {
      this.plantedC4Prop.group.position.set(this.bomb.x, 0, this.bomb.z);
      this.plantedC4Prop.group.visible = true;
    } else {
      this.plantedC4Prop.group.visible = false;
    }

    if (snap.status === 'gameover') {
      if (this.screen !== 'gameover') this.setScreen('gameover');
    } else if (snap.status === 'playing') {
      if (this.screen === 'title' || this.screen === 'gameover') {
        this.setScreen('playing');
      }
    }
    this.emitHudSnapshot();
  }

  public applyLanShotFx(fx: LanShotFxEvent): void {
    if (this.gameMode !== 'lan') return;
    const shooter = this.actorMap.get(fx.shooterId);
    const spec = WEAPONS[fx.weaponId];

    if (shooter && !shooter.isPlayer) {
      if (shooter.rig && spec.slot !== 'melee') {
        shooter.rig.muzzleFlash.visible = true;
        shooter.aiMuzzleTimer = 0.05;
      }
      const refPos = this.getCameraReferencePos();
      const dist = Math.hypot(shooter.pos.x - refPos.x, shooter.pos.z - refPos.z);
      this.audio.playShot(fx.weaponId, Math.max(0.08, 1 - dist / 45));
      if (spec.slot !== 'melee') {
        let start = fx.start;
        if (shooter.rig) {
          shooter.rig.muzzleFlash.getWorldPosition(_v2);
          start = { x: _v2.x, y: _v2.y, z: _v2.z };
        }
        this.spawnTracer(start, fx.end);
      }
    } else if (shooter && shooter.isPlayer && spec.slot !== 'melee') {
      const vm = this.viewmodels.get(this.activeViewmodelKey);
      let start = fx.start;
      if (vm && !this.isScoped) {
        vm.muzzleTip.getWorldPosition(_v2);
        start = { x: _v2.x, y: _v2.y, z: _v2.z };
      }
      this.spawnTracer(start, fx.end);
    }

    if (fx.hitActorId) {
      this.spawnSparks(
        fx.end,
        {
          x: -(fx.end.x - fx.start.x),
          y: 0.5,
          z: -(fx.end.z - fx.start.z),
        },
        8
      );
      if (this.player && fx.shooterId === this.player.id) {
        this.hitmarkerTimer = 0.16;
        this.hitmarkerHeadshot = fx.headshot;
        this.audio.playHitmarker(fx.headshot);
      }
      if (this.player && fx.hitActorId === this.player.id) {
        this.damageFlashTimer = 0.35;
        this.cameraShake = Math.min(0.45, this.cameraShake + 0.18);
        if (shooter) {
          this.damageDirectionAngle =
            Math.atan2(shooter.pos.x - this.player.pos.x, shooter.pos.z - this.player.pos.z) -
            this.player.yaw;
        }
      }
    } else if (fx.mapHitPoint && fx.mapHitNormal) {
      this.spawnSparks(fx.mapHitPoint, fx.mapHitNormal, 5);
      this.spawnDecal(fx.mapHitPoint, fx.mapHitNormal);
    }
  }

  public applyLanRoundEnd(winner: Team): void {
    this.audio.playRoundEnd(winner === this.playerTeam);
    if (winner === this.playerTeam) {
      this.onCreditReward?.(150, 'round_win');
    }
  }

  private setupRound(): void {
    this.roundPhase = 'buy';
    this.buyTimeLeft = MATCH_CONSTANTS.BUY_PHASE_SECONDS;
    this.phaseTimeLeft = MATCH_CONSTANTS.ROUND_LIVE_SECONDS;
    this.roundWinner = null;
    this.roundEndReason = null;
    this.isScoped = false;
    this.spectateTargetId = null;
    this.camera.fov = this.computeBaseFov(this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.bombActionTimer = 0;
    this.plantedC4Prop.group.visible = false;

    let ctSlot = 0;
    let tSlot = 0;
    const tActors: ActorEntity[] = [];
    const mapDef = getMapDef(this.currentMapId);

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
      actor.koTimer = 0;
      actor.hasC4 = false;
      actor.stuckTimer = 0;
      actor.lastProgressPos = { x: spawn.x, y: spawn.y, z: spawn.z };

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

      if (actor.rig) {
        actor.rig.root.visible = true;
        actor.rig.bodyGroup.rotation.set(0, 0, 0);
        actor.rig.bodyGroup.position.set(0, 0, 0);
        actor.rig.root.position.set(actor.pos.x, actor.pos.y, actor.pos.z);
        actor.rig.root.rotation.y = actor.yaw + Math.PI;
      }

      if (actor.team === 'T') {
        tActors.push(actor);
      } else {
        this.botAutoBuy(actor);
        if (actor.rig) setOperatorWeapon(actor.rig, this.getActorHeldWeapon(actor));
      }
    }

    // Assign C4 to a T actor
    if (tActors.length > 0) {
      const carrier =
        this.player.team === 'T' ? this.player : tActors[this.roundNumber % tActors.length];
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
      this.botAutoBuy(tActor);
      if (tActor.rig) setOperatorWeapon(tActor.rig, this.getActorHeldWeapon(tActor));
    }

    // Plan initial bot tactical routes
    const tRushSite: 'A' | 'B' = this.roundNumber % 2 === 1 ? 'A' : 'B';
    for (const actor of this.actors) {
      if (actor.isPlayer) continue;
      if (actor.team === 'T') {
        actor.targetSite = actor.hasC4 || Math.random() < 0.7 ? tRushSite : tRushSite === 'A' ? 'B' : 'A';
        const goalWp = actor.targetSite === 'A' ? 'a_site' : 'b_site';
        actor.waypointPath = findWaypointPath(
          nearestWaypointId(actor.pos.x, actor.pos.z, this.currentMapId),
          goalWp,
          this.currentMapId
        );
      } else {
        const idx = parseInt(actor.id.split('_')[1] || '0', 10);
        actor.targetSite = idx % 2 === 0 ? 'A' : 'B';
        const goalWp = idx === 2 ? 'ct_mid' : actor.targetSite === 'A' ? 'a_site' : 'b_site';
        actor.waypointPath = findWaypointPath(
          nearestWaypointId(actor.pos.x, actor.pos.z, this.currentMapId),
          goalWp,
          this.currentMapId
        );
      }
    }

    this.syncActiveViewmodel();
    this.syncCameraToPlayer(0);
  }

  private botAutoBuy(actor: ActorEntity): void {
    if (actor.isPlayer) return;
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

  public setScreen(next: GameScreenState): void {
    this.screen = next;
    document.body.dataset.state = next;
    if (next !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    if (next !== 'playing') {
      this.keysPressed.clear();
      this.fireHeld = false;
      this.useHeld = false;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    }
    this.syncActiveViewmodel();
    this.emitHudSnapshot();
  }

  public getScreen(): GameScreenState {
    return this.screen;
  }

  public setSensitivity(val: number): void {
    this.sensitivity = Math.max(0.3, Math.min(2.5, val));
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public setPointerLockEnabled(enabled: boolean): void {
    this.pointerLockEnabled = enabled;
    if (!enabled && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  public requestPointerLock(): void {
    if (
      this.pointerLockEnabled &&
      this.screen === 'playing' &&
      this.renderer.domElement.requestPointerLock
    ) {
      try {
        this.renderer.domElement.requestPointerLock();
      } catch {
        // Ignore browser pointer lock rejections
      }
    }
  }

  public setTouchMove(nx: number, ny: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, nx));
    this.touchMoveY = Math.max(-1, Math.min(1, ny));
  }

  public addTouchLookDelta(dx: number, dy: number): void {
    if (this.screen !== 'playing' || !this.player?.alive) return;
    const scopeScale = this.isScoped ? 0.42 : 1.0;
    const sens = 0.0042 * this.sensitivity * scopeScale;
    this.player.yaw -= dx * sens;
    this.player.pitch = Math.max(
      -Math.PI * 0.46,
      Math.min(Math.PI * 0.46, this.player.pitch - dy * sens)
    );
  }

  public setTouchAction(action: 'fire' | 'crouch' | 'jump' | 'reload' | 'scope' | 'switch' | 'use', active: boolean): void {
    if (this.screen !== 'playing') return;
    if (action === 'fire') {
      if (active && !this.fireHeld) this.fireJustPressed = true;
      this.fireHeld = active;
    } else if (action === 'crouch') {
      if (active) this.player.crouching = !this.player.crouching;
    } else if (action === 'jump' && active) {
      this.tryJump(this.player);
    } else if (action === 'reload' && active) {
      this.tryReload(this.player);
    } else if (action === 'scope' && active) {
      this.toggleScope();
    } else if (action === 'switch' && active) {
      this.cycleWeapon();
    } else if (action === 'use') {
      this.useHeld = active;
    }
  }

  public selectSlot(slot: WeaponSlot | 'c4'): void {
    if (!this.player?.alive) return;
    if (slot === 'primary' && !this.player.primaryWeapon) return;
    if (slot === 'c4' && !this.player.hasC4) return;
    if (this.player.activeSlot !== slot) {
      this.player.activeSlot = slot;
      this.player.reloadTimer = 0;
      this.inspectTimer = 0;
      this.isScoped = false;
      this.camera.fov = this.computeBaseFov(this.camera.aspect);
      this.camera.updateProjectionMatrix();
      this.syncActiveViewmodel();
      this.emitHudSnapshot();
    }
  }

  public cycleWeapon(): void {
    if (!this.player?.alive) return;
    const order: (WeaponSlot | 'c4')[] = [];
    if (this.player.primaryWeapon) order.push('primary');
    order.push('secondary', 'melee');
    if (this.player.hasC4) order.push('c4');
    const idx = order.indexOf(this.player.activeSlot);
    const next = order[(idx + 1) % order.length];
    this.selectSlot(next);
  }

  public buyItemForPlayer(item: WeaponId | 'armor' | 'kit'): boolean {
    if (!this.player || !this.player.alive) return false;
    if (
      this.buyTimeLeft <= 0 ||
      !isPointInBuyZone(this.player.pos.x, this.player.pos.z, this.player.team, this.currentMapId)
    ) {
      return false;
    }

    if (this.gameMode === 'lan' && this.lanClient) {
      this.lanClient.sendBuy(item);
      return true;
    }

    let loadout: LoadoutState = {
      team: this.player.team,
      cash: this.player.cash,
      primaryWeapon: this.player.primaryWeapon,
      secondaryWeapon: this.player.secondaryWeapon,
      armor: this.player.armor,
      hasHelmet: this.player.hasHelmet,
      hasDefuseKit: this.player.hasDefuseKit,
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
        this.player.primaryWeapon = item;
        this.player.magAmmo.primary = spec.magSize;
        this.player.reserveAmmo.primary = spec.reserveMax;
        this.player.activeSlot = 'primary';
      } else if (spec.slot === 'secondary') {
        this.player.secondaryWeapon = item;
        this.player.magAmmo.secondary = spec.magSize;
        this.player.reserveAmmo.secondary = spec.reserveMax;
        this.player.activeSlot = 'secondary';
      }
    }

    this.player.cash = loadout.cash;
    this.player.armor = loadout.armor;
    this.player.hasHelmet = loadout.hasHelmet;
    this.player.hasDefuseKit = loadout.hasDefuseKit;
    this.isScoped = false;
    this.syncActiveViewmodel();
    this.emitHudSnapshot();
    return true;
  }

  private getCurrentWeaponSpec(actor: ActorEntity) {
    if (actor.activeSlot === 'primary' && actor.primaryWeapon) return WEAPONS[actor.primaryWeapon];
    if (actor.activeSlot === 'secondary') return WEAPONS[actor.secondaryWeapon];
    return WEAPONS.knife;
  }

  private computeBaseFov(aspect: number): number {
    // Keep comfortable horizontal framing on portrait mobile screens
    return aspect < 1 ? Math.min(98, Math.round(72 / Math.max(0.68, aspect))) : 72;
  }

  private toggleScope(): void {
    const spec = this.getCurrentWeaponSpec(this.player);
    if (!spec.hasScope || !this.player.alive) return;
    this.isScoped = !this.isScoped;
    this.camera.fov = this.isScoped ? 28 : this.computeBaseFov(this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.syncActiveViewmodel();
    this.emitHudSnapshot();
  }

  private tryJump(actor: ActorEntity): void {
    if (actor.alive && actor.grounded) {
      actor.vel.y = 6.2;
      actor.grounded = false;
    }
  }

  private tryReload(actor: ActorEntity): void {
    if (!actor.alive || actor.reloadTimer > 0) return;
    if (actor.activeSlot !== 'primary' && actor.activeSlot !== 'secondary') return;
    const spec = this.getCurrentWeaponSpec(actor);
    const slot = actor.activeSlot;
    if (actor.magAmmo[slot] >= spec.magSize || actor.reserveAmmo[slot] <= 0) return;

    actor.reloadTimer = spec.reloadTime;
    if (actor.isPlayer) {
      this.isScoped = false;
      this.inspectTimer = 0;
      this.camera.fov = this.computeBaseFov(this.camera.aspect);
      this.camera.updateProjectionMatrix();
      this.audio.playReload();
      this.syncActiveViewmodel();
      if (this.gameMode === 'lan') {
        this.lanClient?.sendReload();
      }
    }
  }

  public cycleSpectator(): void {
    if (!this.player || this.player.alive) return;
    const livingTeammates = this.actors.filter(
      (a) => a.alive && !a.isPlayer && a.team === this.playerTeam
    );
    const livingPool =
      livingTeammates.length > 0
        ? livingTeammates
        : this.actors.filter((a) => a.alive && !a.isPlayer);

    if (livingPool.length === 0) {
      this.spectateTargetId = null;
      return;
    }
    const curIdx = livingPool.findIndex((a) => a.id === this.spectateTargetId);
    const next = livingPool[(curIdx + 1) % livingPool.length];
    this.spectateTargetId = next.id;
    this.emitHudSnapshot();
  }

  private onLocalPlayerDied(): void {
    this.isScoped = false;
    this.fireHeld = false;
    this.useHeld = false;
    this.camera.fov = this.computeBaseFov(this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.syncActiveViewmodel();
    this.cycleSpectator();
  }

  private getCameraReferencePos(): Vec3 {
    if (this.player && !this.player.alive && this.spectateTargetId) {
      const target = this.actorMap.get(this.spectateTargetId);
      if (target && target.alive) return target.pos;
    }
    return this.player?.pos ?? { x: 0, y: 0, z: 0 };
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleWindowBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
  }

  public resizeToContainer(): void {
    this.handleResize();
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    if (!this.isScoped) {
      this.camera.fov = this.computeBaseFov(aspect);
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (locked && !this.pointerLocked) {
      this.pointerLockGraceUntil = performance.now() + 90;
    }
    this.pointerLocked = locked;
    this.emitHudSnapshot();
  };

  private handleWindowBlur = (): void => {
    this.keysPressed.clear();
    this.fireHeld = false;
    this.useHeld = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing') return;
    if (this.player && !this.player.alive) {
      if (e.button === 0) this.cycleSpectator();
      return;
    }
    if (!this.pointerLockEnabled) return;
    if (e.button === 0) {
      this.requestPointerLock();
      this.fireHeld = true;
      this.fireJustPressed = true;
    } else if (e.button === 2) {
      this.toggleScope();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.fireHeld = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || !this.player?.alive) return;
    if (!this.pointerLockEnabled) return;
    if (!this.pointerLocked && (e.buttons & 1) === 0) return;
    if (performance.now() < this.pointerLockGraceUntil) return;
    if (Math.abs(e.movementX) > 120 || Math.abs(e.movementY) > 120) return;

    const dx = Math.max(-55, Math.min(55, e.movementX));
    const dy = Math.max(-55, Math.min(55, e.movementY));
    const scopeScale = this.isScoped ? 0.42 : 1.0;
    const sens = 0.0022 * this.sensitivity * scopeScale;
    this.player.yaw -= dx * sens;
    this.player.pitch = Math.max(
      -Math.PI * 0.46,
      Math.min(Math.PI * 0.46, this.player.pitch - dy * sens)
    );
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keysPressed.add(e.code);
    if (this.screen !== 'playing') return;

    if (this.player && !this.player.alive) {
      if (e.code === 'Space') {
        e.preventDefault();
        this.cycleSpectator();
      }
      return;
    }

    if (e.code === 'Space') {
      this.tryJump(this.player);
    } else if (e.code === 'KeyR') {
      this.tryReload(this.player);
    } else if (e.code === 'Digit1') {
      this.selectSlot('primary');
    } else if (e.code === 'Digit2') {
      this.selectSlot('secondary');
    } else if (e.code === 'Digit3') {
      this.selectSlot('melee');
    } else if (e.code === 'Digit4') {
      this.selectSlot('c4');
    } else if (e.code === 'KeyQ') {
      this.cycleWeapon();
    } else if (e.code === 'ControlLeft' || e.code === 'KeyC') {
      this.player.crouching = true;
    } else if (e.code === 'KeyE') {
      this.useHeld = true;
    } else if (e.code === 'KeyF') {
      this.triggerInspect();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
    if (e.code === 'ControlLeft' || e.code === 'KeyC') {
      if (this.player) this.player.crouching = false;
    } else if (e.code === 'KeyE') {
      this.useHeld = false;
    }
  };

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.screen === 'title') {
      this.titleElapsed += dt;
      const fly = getMapDef(this.currentMapId).cameraFlyover;
      const angle = this.titleElapsed * 0.14;
      this.camera.position.set(
        Math.cos(angle) * fly.radius,
        fly.height + Math.sin(angle * 2) * 1.4,
        Math.sin(angle) * fly.radius
      );
      this.camera.lookAt(fly.lookAt.x, fly.lookAt.y, fly.lookAt.z);
      this.viewmodelRoot.visible = false;
    } else if (this.screen === 'playing') {
      this.viewmodelRoot.visible = Boolean(this.player?.alive);
      if (this.gameMode === 'lan') {
        this.stepLanSimulation(dt);
      } else {
        this.stepSimulation(dt);
      }
    }

    this.updateFX(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepLanSimulation(dt: number): void {
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 3.5);
    this.vmRecoilOffset = THREE.MathUtils.damp(this.vmRecoilOffset, 0, 14, dt);
    if (this.vmFlashTimer > 0) {
      this.vmFlashTimer -= dt;
      if (this.vmFlashTimer <= 0) {
        const cur = this.viewmodels.get(this.activeViewmodelKey);
        if (cur) cur.flashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    if (this.roundPhase === 'planted') {
      const urgency = 1 - this.bomb.fuseRemaining / MATCH_CONSTANTS.BOMB_FUSE_SECONDS;
      const beepInterval = Math.max(0.14, 0.95 - urgency * 0.8);
      this.bombBeepTimer += dt;
      if (this.bombBeepTimer >= beepInterval) {
        this.bombBeepTimer = 0;
        this.audio.playBombBeep(urgency);
        this.plantedC4Prop.ledMesh.visible = !this.plantedC4Prop.ledMesh.visible;
      }
    }

    // Update local player movement & send input packets at 25Hz
    if (this.player) {
      if (this.player.fireCooldown > 0) this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
      if (this.player.recoilResetTimer > 0) {
        this.player.recoilResetTimer = Math.max(0, this.player.recoilResetTimer - dt);
        if (this.player.recoilResetTimer <= 0) this.player.consecutiveShots = 0;
      }
      if (this.player.reloadTimer > 0) {
        this.player.reloadTimer = Math.max(0, this.player.reloadTimer - dt);
      }
      if (this.player.alive) {
        this.updatePlayer(this.player, dt);
        this.lanInputAccum += dt;
        if (this.lanInputAccum >= 0.04) {
          this.lanInputAccum = 0;
          this.lanClient?.sendInput({
            pos: this.player.pos,
            vel: this.player.vel,
            yaw: this.player.yaw,
            pitch: this.player.pitch,
            crouching: this.player.crouching,
            grounded: this.player.grounded,
            activeSlot: this.player.activeSlot,
          });
        }
        if (this.useHeld !== this.lastSentUseHeld) {
          this.lastSentUseHeld = this.useHeld;
          this.lanClient?.sendBombUse(this.useHeld);
        }
      }
    }

    // Smoothly interpolate all remote players & server bots
    for (const actor of this.actors) {
      if (actor.isPlayer) continue;
      if (actor.aiMuzzleTimer > 0) {
        actor.aiMuzzleTimer -= dt;
        if (actor.aiMuzzleTimer <= 0 && actor.rig) actor.rig.muzzleFlash.visible = false;
      }
      if (!actor.alive) {
        if (actor.rig && actor.koTimer < 1) {
          actor.koTimer = Math.min(1, actor.koTimer + dt * 3.2);
          actor.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.48, actor.koTimer);
          actor.rig.bodyGroup.position.y = THREE.MathUtils.lerp(0, 0.18, actor.koTimer);
        }
        continue;
      }
      if (actor.netTargetPos) {
        const blend = 1 - Math.exp(-16 * dt);
        const prevX = actor.pos.x;
        const prevZ = actor.pos.z;
        actor.pos.x += (actor.netTargetPos.x - actor.pos.x) * blend;
        actor.pos.y += (actor.netTargetPos.y - actor.pos.y) * blend;
        actor.pos.z += (actor.netTargetPos.z - actor.pos.z) * blend;
        const spd = Math.hypot(actor.pos.x - prevX, actor.pos.z - prevZ) / Math.max(0.001, dt);
        if (actor.netTargetYaw !== undefined) {
          let diff = actor.netTargetYaw - actor.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          actor.yaw += diff * blend;
        }
        if (actor.rig) {
          actor.rig.root.position.set(actor.pos.x, actor.pos.y, actor.pos.z);
          actor.rig.root.rotation.y = actor.yaw + Math.PI;
          if (spd > 0.3) {
            actor.walkPhase += spd * dt * 2.2;
            const swing = Math.sin(actor.walkPhase) * 0.36;
            actor.rig.leftLeg.rotation.x = swing;
            actor.rig.rightLeg.rotation.x = -swing;
          } else {
            actor.rig.leftLeg.rotation.x = 0;
            actor.rig.rightLeg.rotation.x = 0;
          }
        }
      }
    }

    this.syncCameraToPlayer(dt);
  }

  private stepSimulation(dt: number): void {
    // Decay feedback timers
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 3.5);
    this.vmRecoilOffset = THREE.MathUtils.damp(this.vmRecoilOffset, 0, 14, dt);
    if (this.vmFlashTimer > 0) {
      this.vmFlashTimer -= dt;
      if (this.vmFlashTimer <= 0) {
        const cur = this.viewmodels.get(this.activeViewmodelKey);
        if (cur) cur.flashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Buy window (15s) + 3s pre-round freeze so bots transition into 'live' immediately at t=3s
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
      const urgency = 1 - this.bomb.fuseRemaining / MATCH_CONSTANTS.BOMB_FUSE_SECONDS;
      const beepInterval = Math.max(0.14, 0.95 - urgency * 0.8);
      this.bombBeepTimer += dt;
      if (this.bombBeepTimer >= beepInterval) {
        this.bombBeepTimer = 0;
        this.audio.playBombBeep(urgency);
        this.plantedC4Prop.ledMesh.visible = !this.plantedC4Prop.ledMesh.visible;
      }
      if (this.bomb.fuseRemaining <= 0) {
        this.bomb.status = 'exploded';
        this.audio.playExplosion();
        this.cameraShake = 1.0;
      }
    } else if (this.roundPhase === 'roundEnd') {
      this.phaseTimeLeft = Math.max(0, this.phaseTimeLeft - dt);
      if (this.phaseTimeLeft <= 0) {
        const winner = checkMatchWinner(this.ctScore, this.tScore);
        if (winner) {
          this.matchWinner = winner;
          if (winner === this.playerTeam) {
            this.onCreditReward?.(300, 'match_win');
          }
          this.setScreen('gameover');
          return;
        }
        this.roundNumber++;
        this.setupRound();
        return;
      }
    }

    // Update all actors
    for (const actor of this.actors) {
      if (!actor.alive) {
        if (actor.rig && actor.koTimer < 1) {
          actor.koTimer = Math.min(1, actor.koTimer + dt * 3.2);
          actor.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.48, actor.koTimer);
          actor.rig.bodyGroup.position.y = THREE.MathUtils.lerp(0, 0.18, actor.koTimer);
        }
        continue;
      }

      if (actor.fireCooldown > 0) actor.fireCooldown = Math.max(0, actor.fireCooldown - dt);
      if (actor.recoilResetTimer > 0) {
        actor.recoilResetTimer = Math.max(0, actor.recoilResetTimer - dt);
        if (actor.recoilResetTimer <= 0) {
          actor.consecutiveShots = 0;
        }
      }
      if (actor.reloadTimer > 0) {
        actor.reloadTimer = Math.max(0, actor.reloadTimer - dt);
        if (actor.reloadTimer <= 0 && (actor.activeSlot === 'primary' || actor.activeSlot === 'secondary')) {
          const slot = actor.activeSlot;
          const spec = this.getCurrentWeaponSpec(actor);
          const needed = spec.magSize - actor.magAmmo[slot];
          const load = Math.min(needed, actor.reserveAmmo[slot]);
          actor.magAmmo[slot] += load;
          actor.reserveAmmo[slot] -= load;
        }
      }

      if (actor.isPlayer) {
        this.updatePlayer(actor, dt);
      } else {
        this.updateBot(actor, dt);
      }
    }

    // Handle C4 Plant / Defuse interactions
    if (this.roundPhase === 'live' || this.roundPhase === 'buy' || this.roundPhase === 'planted') {
      this.updateBombLogic(dt);
    }

    // Evaluate round win/loss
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

    this.syncCameraToPlayer(dt);
  }

  private updatePlayer(player: ActorEntity, dt: number): void {
    const spec = this.getCurrentWeaponSpec(player);
    const inPreRoundFreeze = this.roundPhase === 'buy';
    const walking = this.keysPressed.has('ShiftLeft') || this.keysPressed.has('ShiftRight');
    const maxSpeed = inPreRoundFreeze
      ? 0
      : (player.crouching ? 0.52 : walking ? 0.56 : 1.0) *
        (this.isScoped ? 0.55 : 1.0) *
        spec.moveSpeed;

    // Input direction in local XZ
    let forward = 0;
    let strafe = 0;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) forward += 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) forward -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) strafe += 1;
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) strafe -= 1;

    forward += -this.touchMoveY;
    strafe += this.touchMoveX;

    const len = Math.hypot(forward, strafe);
    if (len > 1) {
      forward /= len;
      strafe /= len;
    }

    // Forward vector from yaw: (-sin(yaw), -cos(yaw)), Right vector: (cos(yaw), -sin(yaw))
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    const wishX = -sinY * forward + cosY * strafe;
    const wishZ = -cosY * forward - sinY * strafe;

    const accel = player.grounded ? 14 : 4.5;
    player.vel.x = THREE.MathUtils.lerp(player.vel.x, wishX * maxSpeed, 1 - Math.exp(-accel * dt));
    player.vel.z = THREE.MathUtils.lerp(player.vel.z, wishZ * maxSpeed, 1 - Math.exp(-accel * dt));
    player.vel.y -= 18.5 * dt;

    const height = player.crouching ? PLAYER_HEIGHT_CROUCH : PLAYER_HEIGHT_STAND;
    const mapDef = getMapDef(this.currentMapId);
    const resolved = resolvePlayerMovement(
      player.pos,
      player.vel,
      dt,
      PLAYER_RADIUS,
      height,
      mapDef.boxes,
      mapDef.bounds
    );
    player.pos = resolved.pos;
    player.vel = resolved.vel;
    player.grounded = resolved.grounded;

    // Footstep cadence synced to distance traveled
    const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
    if (player.grounded && horizSpeed > 2.2 && !walking && !player.crouching) {
      this.footstepAccum += horizSpeed * dt;
      if (this.footstepAccum >= 2.25) {
        this.footstepAccum = 0;
        this.audio.playFootstep();
      }
    }

    // Recover camera recoil smoothly when not actively spraying
    if (!this.fireHeld || player.fireCooldown <= 0) {
      this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, spec.recoilDecayRate, dt);
      this.recoilYaw = THREE.MathUtils.damp(this.recoilYaw, 0, spec.recoilDecayRate, dt);
    }

    // Firing
    if (!inPreRoundFreeze && (this.fireJustPressed || (this.fireHeld && spec.automatic))) {
      this.fireJustPressed = false;
      this.attemptFire(player);
    }
    this.fireJustPressed = false;
  }

  private updateBot(bot: ActorEntity, dt: number): void {
    if (bot.aiMuzzleTimer > 0) {
      bot.aiMuzzleTimer -= dt;
      if (bot.aiMuzzleTimer <= 0 && bot.rig) {
        bot.rig.muzzleFlash.visible = false;
      }
    }

    // Brief 3s pre-round freeze while roundPhase === 'buy'
    if (this.roundPhase === 'buy') {
      return;
    }

    const mapDef = getMapDef(this.currentMapId);
    const steering = computeBotSteering(
      bot,
      this.actors,
      this.bomb,
      this.roundPhase,
      dt,
      this.botDifficulty,
      this.currentMapId
    );
    const spec = this.getCurrentWeaponSpec(bot);

    if (steering.wantsFire) {
      if (bot.activeSlot !== 'melee' && bot.magAmmo[bot.activeSlot as 'primary' | 'secondary'] <= 0) {
        this.tryReload(bot);
      } else {
        this.attemptFire(bot);
      }
    }

    const moveSpeed = spec.moveSpeed * steering.speedMult;
    bot.vel.x = THREE.MathUtils.lerp(bot.vel.x, steering.moveX * moveSpeed, 1 - Math.exp(-10 * dt));
    bot.vel.z = THREE.MathUtils.lerp(bot.vel.z, steering.moveZ * moveSpeed, 1 - Math.exp(-10 * dt));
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

    if (bot.rig) {
      bot.rig.root.position.set(bot.pos.x, bot.pos.y, bot.pos.z);
      // Note: OperatorRig faces +Z locally, while yaw=0 faces -Z; rotate by yaw + Math.PI
      bot.rig.root.rotation.y = bot.yaw + Math.PI;
      setOperatorWeapon(bot.rig, this.getActorHeldWeapon(bot));
      const spd = Math.hypot(bot.vel.x, bot.vel.z);
      if (spd > 0.3) {
        bot.walkPhase += spd * dt * 2.2;
        const swing = Math.sin(bot.walkPhase) * 0.36;
        bot.rig.leftLeg.rotation.x = swing;
        bot.rig.rightLeg.rotation.x = -swing;
      } else {
        bot.rig.leftLeg.rotation.x = 0;
        bot.rig.rightLeg.rotation.x = 0;
      }
    }
  }

  private attemptFire(actor: ActorEntity): void {
    if (actor.activeSlot === 'c4' || actor.reloadTimer > 0 || actor.fireCooldown > 0) return;
    const spec = this.getCurrentWeaponSpec(actor);
    if (spec.slot !== 'melee') {
      const slot = spec.slot;
      if (actor.magAmmo[slot] <= 0) {
        if (actor.isPlayer) this.tryReload(actor);
        return;
      }
      actor.magAmmo[slot]--;
    }

    if (actor.isPlayer) {
      this.inspectTimer = 0;
    }

    actor.fireCooldown = 1 / spec.fireRate;
    const shotIdx = actor.consecutiveShots;
    actor.consecutiveShots++;
    actor.recoilResetTimer = 0.34;

    const horizSpeed = Math.hypot(actor.vel.x, actor.vel.z);
    const spread = computeShotSpread({
      weapon: spec,
      horizontalSpeed: horizSpeed,
      isGrounded: actor.grounded,
      isCrouching: actor.crouching,
      isScoped: actor.isPlayer && this.isScoped,
      consecutiveShots: shotIdx,
    });

    // Apply CS:GO spray pattern kick
    const [stepPitch, stepYaw] = getRecoilStep(spec, shotIdx);
    if (actor.isPlayer) {
      this.recoilPitch += stepPitch;
      this.recoilYaw += stepYaw;
      this.vmRecoilOffset = Math.min(0.14, this.vmRecoilOffset + 0.065);
      this.cameraShake = Math.min(0.4, this.cameraShake + (spec.id === 'awp' ? 0.3 : 0.08));
      this.playerShotsFired++;

      const vm = this.viewmodels.get(this.activeViewmodelKey);
      if (vm && spec.slot !== 'melee') {
        vm.flashMesh.visible = true;
        vm.flashMesh.rotation.z = Math.random() * Math.PI;
        this.vmFlashTimer = 0.045;
        if (!this.isSoftwareGl) {
          this.muzzleLight.intensity = 3.2;
        }
      }
      this.audio.playShot(spec.id, 1.0);
    } else {
      if (actor.rig && spec.slot !== 'melee') {
        actor.rig.muzzleFlash.visible = true;
        actor.aiMuzzleTimer = 0.05;
      }
      const refPos = this.getCameraReferencePos();
      const distToPlayer = Math.hypot(actor.pos.x - refPos.x, actor.pos.z - refPos.z);
      this.audio.playShot(spec.id, Math.max(0.08, 1 - distToPlayer / 45));
    }

    const eyeY = actor.pos.y + (actor.crouching ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND);
    const origin: Vec3 = { x: actor.pos.x, y: eyeY, z: actor.pos.z };

    // Calculate direction including recoil, spread, & human-like bot accuracy error
    const botProfile = BOT_DIFFICULTY_PROFILES[this.botDifficulty];
    const botYawError = actor.isPlayer ? 0 : (Math.random() - 0.5) * 2 * botProfile.aimErrorRad;
    const botPitchError = actor.isPlayer ? 0 : (Math.random() - 0.5) * 2 * botProfile.aimErrorRad;
    const aimYaw =
      actor.yaw + (actor.isPlayer ? this.recoilYaw : botYawError) + (Math.random() - 0.5) * 2 * spread;
    const aimPitch =
      actor.pitch + (actor.isPlayer ? this.recoilPitch : botPitchError) + (Math.random() - 0.5) * 2 * spread;

    _euler.set(aimPitch, aimYaw, 0, 'YXZ');
    _v1.set(0, 0, -1).applyEuler(_euler).normalize();
    const dir: Vec3 = { x: _v1.x, y: _v1.y, z: _v1.z };

    if (this.gameMode === 'lan' && actor.isPlayer && this.lanClient) {
      this.lanClient.sendFire({
        origin,
        dir,
        activeSlot: actor.activeSlot,
        isScoped: this.isScoped,
      });
      return;
    }

    const maxRange = spec.slot === 'melee' ? 2.4 : 135;
    const mapTrace = traceBulletThroughMap(origin, dir, maxRange, getMapDef(this.currentMapId).boxes);

    // Check ray against opposing actors' head & body cylinders
    const actorHit = raycastOpposingActors(origin, dir, actor.team, mapTrace.stopDistance, this.actors);
    const hitActor = actorHit?.actor ?? null;
    const hitDist = actorHit ? actorHit.distance : mapTrace.stopDistance;
    const isHeadshot = actorHit?.isHeadshot ?? false;

    const endPoint: Vec3 = {
      x: origin.x + dir.x * hitDist,
      y: origin.y + dir.y * hitDist,
      z: origin.z + dir.z * hitDist,
    };

    if (spec.slot !== 'melee') {
      // Visual tracer from muzzle
      let tracerStart = origin;
      if (actor.isPlayer) {
        const vm = this.viewmodels.get(this.activeViewmodelKey);
        if (vm && !this.isScoped) {
          vm.muzzleTip.getWorldPosition(_v2);
          tracerStart = { x: _v2.x, y: _v2.y, z: _v2.z };
        }
      } else if (actor.rig) {
        actor.rig.muzzleFlash.getWorldPosition(_v2);
        tracerStart = { x: _v2.x, y: _v2.y, z: _v2.z };
      }
      this.spawnTracer(tracerStart, endPoint);
    }

    if (hitActor) {
      const penetratedWood =
        mapTrace.wallbangThroughDist !== null && hitDist > mapTrace.wallbangThroughDist;
      const dmg = computeBulletDamage({
        weapon: spec,
        targetArmor: hitActor.armor,
        targetHasHelmet: hitActor.hasHelmet,
        isHeadshot,
        penetratedWood,
        distanceMeters: hitDist,
      });

      hitActor.armor = Math.max(0, hitActor.armor - dmg.armorDamage);
      hitActor.hp = Math.max(0, hitActor.hp - dmg.hpDamage);
      this.spawnSparks(endPoint, { x: -dir.x, y: 0.5, z: -dir.z }, 8);

      if (actor.isPlayer) {
        this.playerShotsHit++;
        this.hitmarkerTimer = 0.16;
        this.hitmarkerHeadshot = isHeadshot;
        this.audio.playHitmarker(isHeadshot);
      }

      if (hitActor.isPlayer) {
        this.damageFlashTimer = 0.35;
        this.cameraShake = Math.min(0.45, this.cameraShake + 0.18);
        this.damageDirectionAngle = Math.atan2(actor.pos.x - hitActor.pos.x, actor.pos.z - hitActor.pos.z) - hitActor.yaw;
      }

      if (hitActor.hp <= 0) {
        this.handleElimination(actor, hitActor, spec.id, isHeadshot, penetratedWood);
      }
    } else if (mapTrace.finalHit) {
      this.spawnSparks(mapTrace.finalHit.point, mapTrace.finalHit.normal, 5);
      this.spawnDecal(mapTrace.finalHit.point, mapTrace.finalHit.normal);
    }
  }

  private handleElimination(
    killer: ActorEntity,
    victim: ActorEntity,
    weaponId: WeaponId,
    headshot: boolean,
    wallbang: boolean
  ): void {
    victim.alive = false;
    victim.deaths++;
    victim.koTimer = 0;
    killer.kills++;
    if (killer.isPlayer && headshot) this.playerHeadshots++;
    if (killer.isPlayer && victim.team !== killer.team) {
      this.onCreditReward?.(headshot ? 75 : 50, headshot ? 'hs_kill' : 'kill');
    }

    const reward = WEAPONS[weaponId]?.killAward ?? MATCH_CONSTANTS.KILL_REWARD_DEFAULT;
    killer.cash = clampCash(killer.cash + reward);

    // Drop C4 on the ground if carrier dies
    if (victim.hasC4) {
      victim.hasC4 = false;
      this.bomb.status = 'dropped';
      this.bomb.x = victim.pos.x;
      this.bomb.z = victim.pos.z;
      this.bomb.carrierId = null;
      this.plantedC4Prop.group.position.set(victim.pos.x, 0, victim.pos.z);
      this.plantedC4Prop.group.visible = true;
    }

    if (victim.isPlayer) {
      this.onLocalPlayerDied();
    } else if (this.spectateTargetId === victim.id) {
      this.cycleSpectator();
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
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.length = 5;
  }

  private updateBombLogic(dt: number): void {
    // Allow T actors to pick up dropped C4
    if (this.bomb.status === 'dropped') {
      for (const actor of this.actors) {
        if (actor.alive && actor.team === 'T') {
          if (Math.hypot(actor.pos.x - this.bomb.x, actor.pos.z - this.bomb.z) < 1.5) {
            actor.hasC4 = true;
            this.bomb.status = 'carried';
            this.bomb.carrierId = actor.id;
            this.plantedC4Prop.group.visible = false;
            break;
          }
        }
      }
    }

    // Track carrier position
    if (this.bomb.status === 'carried' && this.bomb.carrierId) {
      const carrier = this.actorMap.get(this.bomb.carrierId);
      if (carrier && carrier.alive) {
        this.bomb.x = carrier.pos.x;
        this.bomb.z = carrier.pos.z;
      }
    }

    // Planting logic (Player holding E/Use on site with C4, or T Bot with C4 on site)
    if (this.roundPhase === 'live' && (this.bomb.status === 'carried' || this.bomb.status === 'planting')) {
      const carrier = this.bomb.carrierId ? this.actorMap.get(this.bomb.carrierId) : null;
      if (carrier && carrier.alive) {
        const site = getBombsiteAt(carrier.pos.x, carrier.pos.z, this.currentMapId);
        const wantsPlant = carrier.isPlayer ? this.useHeld : site !== null;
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
            this.plantedC4Prop.group.position.set(this.bomb.x, 0, this.bomb.z);
            this.plantedC4Prop.group.visible = true;
            this.bombActionTimer = 0;
            this.audio.playBombBeep(0.2);
          }
        } else {
          this.bomb.status = 'carried';
          this.bombActionTimer = 0;
          this.bomb.actionProgress = 0;
        }
      }
    }

    // Defusing logic
    if (this.roundPhase === 'planted' && (this.bomb.status === 'planted' || this.bomb.status === 'defusing')) {
      let activeDefuser: ActorEntity | null = null;
      for (const actor of this.actors) {
        if (!actor.alive || actor.team !== 'CT') continue;
        const dist = Math.hypot(actor.pos.x - this.bomb.x, actor.pos.z - this.bomb.z);
        if (dist <= 2.4 && (actor.isPlayer ? this.useHeld : true)) {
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

    this.audio.playRoundEnd(winner === this.playerTeam);
    if (winner === this.playerTeam) {
      this.onCreditReward?.(150, 'round_win');
    }
    this.emitHudSnapshot();
  }

  private syncCameraToPlayer(dt: number): void {
    if (!this.player) return;

    if (!this.player.alive) {
      // Tactical 3rd-person spectator camera over living teammate / survivor
      let target = this.spectateTargetId ? this.actorMap.get(this.spectateTargetId) : undefined;
      if (!target || !target.alive) {
        this.cycleSpectator();
        target = this.spectateTargetId ? this.actorMap.get(this.spectateTargetId) : undefined;
      }

      if (target && target.alive) {
        const backX = Math.sin(target.yaw);
        const backZ = Math.cos(target.yaw);
        const origin = { x: target.pos.x, y: target.pos.y + 1.85, z: target.pos.z };
        const dir = { x: backX * 0.92, y: 0.24, z: backZ * 0.92 };
        const hits = raycastMapBoxes(origin, dir, 3.3, getMapDef(this.currentMapId).boxes);
        const dist = hits.length > 0 ? Math.max(0.7, hits[0].distance - 0.35) : 3.2;

        const desiredX = origin.x + dir.x * dist;
        const desiredY = origin.y + dir.y * dist;
        const desiredZ = origin.z + dir.z * dist;
        const blend = dt > 0 ? 1 - Math.exp(-10 * dt) : 1;
        this.camera.position.lerp(_v3.set(desiredX, desiredY, desiredZ), blend);
        this.camera.lookAt(
          target.pos.x - backX * 4,
          target.pos.y + 1.45,
          target.pos.z - backZ * 4
        );
      } else {
        // Fallback overview cam above corpse if no survivor left yet
        this.camera.position.set(this.player.pos.x, this.player.pos.y + 3.2, this.player.pos.z + 2.5);
        this.camera.lookAt(this.player.pos.x, this.player.pos.y + 0.5, this.player.pos.z);
      }
      return;
    }

    const targetEye = this.player.crouching ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND;
    this.currentEyeHeight = dt > 0 ? THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 16, dt) : targetEye;

    const shakeAmt = this.cameraShake * this.cameraShake;
    const shakeX = (Math.random() - 0.5) * 0.05 * shakeAmt;
    const shakeY = (Math.random() - 0.5) * 0.05 * shakeAmt;

    this.camera.position.set(
      this.player.pos.x + shakeX,
      this.player.pos.y + this.currentEyeHeight + shakeY,
      this.player.pos.z
    );

    _euler.set(this.player.pitch + this.recoilPitch, this.player.yaw + this.recoilYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Subtle weapon sway, recoil kick, & [F] inspect showcase on viewmodel
    const spd = Math.hypot(this.player.vel.x, this.player.vel.z);
    const bob = this.player.grounded && spd > 0.5 ? Math.sin(performance.now() * 0.011) * Math.min(0.014, spd * 0.0022) : 0;
    const reloadDip = this.player.reloadTimer > 0 ? Math.sin(this.player.reloadTimer * Math.PI * 2) * 0.09 - 0.08 : 0;
    const inspEnv = this.inspectTimer > 0 ? Math.sin(Math.min(1, this.inspectTimer / 1.75) * Math.PI) : 0;
    const vmX = this.camera.aspect < 1 ? 0.14 : 0.19;
    this.viewmodelRoot.position.set(
      vmX + bob * 0.6 - inspEnv * 0.055,
      -0.175 + bob + reloadDip + inspEnv * 0.04,
      -0.27 + this.vmRecoilOffset - inspEnv * 0.03
    );
    this.viewmodelRoot.rotation.set(
      this.vmRecoilOffset * 1.4 + inspEnv * 0.14,
      inspEnv * 0.68,
      -inspEnv * 0.42
    );
  }

  private spawnTracer(start: Vec3, end: Vec3): void {
    const slot = this.tracers.find((t) => t.life <= 0);
    if (!slot) return;
    _v1.set(start.x, start.y, start.z);
    _v2.set(end.x, end.y, end.z);
    const dist = _v1.distanceTo(_v2);
    if (dist < 0.4) return;
    slot.mesh.position.copy(_v1).lerp(_v2, 0.5);
    slot.mesh.scale.set(1, 1, Math.min(dist, 18));
    slot.mesh.lookAt(_v2);
    slot.mesh.visible = true;
    slot.life = slot.maxLife;
  }

  private spawnSparks(pos: Vec3, normal: Vec3, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const s = this.sparks[i];
      if (!s.active) {
        s.active = true;
        s.x = pos.x;
        s.y = pos.y;
        s.z = pos.z;
        s.vx = normal.x * 3.5 + (Math.random() - 0.5) * 4.5;
        s.vy = normal.y * 3.5 + Math.random() * 3.5;
        s.vz = normal.z * 3.5 + (Math.random() - 0.5) * 4.5;
        s.life = 0.24;
        s.maxLife = 0.24;
        spawned++;
      }
    }
  }

  private spawnDecal(pos: Vec3, normal: Vec3): void {
    const mesh = this.decals[this.decalIndex % this.decals.length];
    this.decalIndex++;
    mesh.position.set(pos.x + normal.x * 0.015, pos.y + normal.y * 0.015, pos.z + normal.z * 0.015);
    _v3.set(pos.x + normal.x, pos.y + normal.y, pos.z + normal.z);
    mesh.lookAt(_v3);
    mesh.visible = true;
  }

  private updateFX(dt: number): void {
    for (const t of this.tracers) {
      if (t.life > 0) {
        t.life -= dt;
        if (t.life <= 0) t.mesh.visible = false;
      }
    }

    let dirtySparks = false;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      dirtySparks = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.sparkInstanced.setMatrixAt(i, _dummy.matrix);
      } else {
        s.vy -= 14 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        _dummy.position.set(s.x, s.y, s.z);
        _dummy.scale.setScalar((s.life / s.maxLife) * 1.1);
        _dummy.updateMatrix();
        this.sparkInstanced.setMatrixAt(i, _dummy.matrix);
      }
    }
    if (dirtySparks) {
      this.sparkInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  public emitHudSnapshot(): void {
    if (!this.player) return;
    const spec = this.getCurrentWeaponSpec(this.player);
    const activeSlot = this.player.activeSlot;
    const magAmmo =
      activeSlot === 'primary' || activeSlot === 'secondary' ? this.player.magAmmo[activeSlot] : 0;
    const reserveAmmo =
      activeSlot === 'primary' || activeSlot === 'secondary' ? this.player.reserveAmmo[activeSlot] : 0;

    const spreadRad = computeShotSpread({
      weapon: spec,
      horizontalSpeed: Math.hypot(this.player.vel.x, this.player.vel.z),
      isGrounded: this.player.grounded,
      isCrouching: this.player.crouching,
      isScoped: this.isScoped,
      consecutiveShots: this.player.consecutiveShots,
    });
    const spreadRadiusPx = Math.min(48, Math.max(4, Math.round(spreadRad * 780)));

    const inBombSite = getBombsiteAt(this.player.pos.x, this.player.pos.z, this.currentMapId);
    const canPlant =
      this.player.alive &&
      this.player.team === 'T' &&
      this.player.hasC4 &&
      inBombSite !== null &&
      this.roundPhase === 'live';

    const distToBomb = Math.hypot(this.player.pos.x - this.bomb.x, this.player.pos.z - this.bomb.z);
    const canDefuse =
      this.player.alive &&
      this.player.team === 'CT' &&
      this.roundPhase === 'planted' &&
      distToBomb <= 2.4;

    const combatants: CombatantStats[] = this.actors.map((a) => ({
      id: a.id,
      name: a.name,
      team: a.team,
      isPlayer: a.isPlayer,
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
      skinId: a.isPlayer ? (this.equippedSkins[this.getActorHeldWeapon(a)] ?? null) : (a.skinId ?? null),
      x: a.pos.x,
      y: a.pos.y,
      z: a.pos.z,
      yaw: a.yaw,
    }));

    const specActor =
      !this.player.alive && this.spectateTargetId
        ? this.actorMap.get(this.spectateTargetId)
        : null;

    this.onSnapshot({
      screen: this.screen,
      mapId: this.currentMapId,
      playerTeam: this.playerTeam,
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
      player: {
        alive: this.player.alive,
        hp: Math.round(this.player.hp),
        armor: Math.round(this.player.armor),
        hasHelmet: this.player.hasHelmet,
        hasDefuseKit: this.player.hasDefuseKit,
        cash: this.player.cash,
        activeSlot: this.player.activeSlot,
        primaryWeapon: this.player.primaryWeapon,
        secondaryWeapon: this.player.secondaryWeapon,
        hasC4: this.player.hasC4,
        magAmmo,
        reserveAmmo,
        isReloading: this.player.reloadTimer > 0,
        reloadProgress:
          this.player.reloadTimer > 0 && spec.reloadTime > 0
            ? 1 - this.player.reloadTimer / spec.reloadTime
            : 0,
        isScoped: this.isScoped,
        isCrouching: this.player.crouching,
        inBuyZone: isPointInBuyZone(
          this.player.pos.x,
          this.player.pos.z,
          this.player.team,
          this.currentMapId
        ),
        inBombSite,
        canPlant,
        canDefuse,
        spreadRadiusPx,
        hitmarkerTimer: this.hitmarkerTimer,
        hitmarkerHeadshot: this.hitmarkerHeadshot,
        damageFlashTimer: this.damageFlashTimer,
        damageDirectionAngle: this.damageDirectionAngle,
        playerX: specActor && specActor.alive ? specActor.pos.x : this.player.pos.x,
        playerZ: specActor && specActor.alive ? specActor.pos.z : this.player.pos.z,
        playerYaw: specActor && specActor.alive ? specActor.yaw : this.player.yaw,
        kills: this.player.kills,
        deaths: this.player.deaths,
        headshots: this.playerHeadshots,
        shotsFired: this.playerShotsFired,
        shotsHit: this.playerShotsHit,
        spectatingId: specActor && specActor.alive ? specActor.id : null,
        spectatingName: specActor && specActor.alive ? specActor.name : null,
      },
      combatants,
      killFeed: [...this.killFeed],
      pointerLocked: this.pointerLocked,
      isLanMode: this.gameMode === 'lan',
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleWindowBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);

    this.palette.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
