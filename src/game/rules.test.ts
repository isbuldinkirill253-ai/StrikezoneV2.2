import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WEAPONS,
  computeShotSpread,
  getRecoilStep,
  computeBulletDamage,
} from './weapons';
import {
  MATCH_CONSTANTS,
  getLossBonus,
  buyWeapon,
  buyArmorHelmet,
  buyDefuseKit,
  evaluateRoundOutcome,
  checkMatchWinner,
  type LoadoutState,
} from './economy';
import {
  MAP_LIST,
  MAP_BOXES,
  getBombsiteAt,
  isPointInBuyZone,
} from './mapData';
import {
  PLAYER_EYE_STAND,
  raycastMapBoxes,
  traceBulletThroughMap,
  resolvePlayerMovement,
  hasLineOfSight,
} from './physics';
import { BOT_DIFFICULTY_PROFILES, computeBotSteering, type TacticalActorRef } from './botAi';
import {
  STARTER_CREDITS,
  WEAPON_CASES,
  WEAPON_SKINS,
  openCaseFromArmory,
  rollCaseDrop,
  sellInventorySkin,
  type ArmoryState,
} from './skins';
import { LanRoom } from '../server/LanRoom';

test('CS:GO shooting physics: movement, jump, and crouch affect spread accurately', () => {
  const ak = WEAPONS.ak47;
  const stillSpread = computeShotSpread({
    weapon: ak,
    horizontalSpeed: 0,
    isGrounded: true,
    isCrouching: false,
    isScoped: false,
    consecutiveShots: 0,
  });
  const crouchSpread = computeShotSpread({
    weapon: ak,
    horizontalSpeed: 0,
    isGrounded: true,
    isCrouching: true,
    isScoped: false,
    consecutiveShots: 0,
  });
  const runSpread = computeShotSpread({
    weapon: ak,
    horizontalSpeed: 5.5,
    isGrounded: true,
    isCrouching: false,
    isScoped: false,
    consecutiveShots: 0,
  });
  const airSpread = computeShotSpread({
    weapon: ak,
    horizontalSpeed: 3.0,
    isGrounded: false,
    isCrouching: false,
    isScoped: false,
    consecutiveShots: 0,
  });

  assert.ok(crouchSpread < stillSpread, 'crouching should tighten standing spread');
  assert.ok(runSpread > stillSpread * 4, 'running at full speed must bloom spread heavily');
  assert.ok(airSpread > runSpread, 'airborne inaccuracy must exceed running inaccuracy');
});

test('AWP scoped shot is laser-accurate compared to hipfire', () => {
  const awp = WEAPONS.awp;
  const hip = computeShotSpread({
    weapon: awp,
    horizontalSpeed: 0,
    isGrounded: true,
    isCrouching: false,
    isScoped: false,
    consecutiveShots: 0,
  });
  const scoped = computeShotSpread({
    weapon: awp,
    horizontalSpeed: 0,
    isGrounded: true,
    isCrouching: false,
    isScoped: true,
    consecutiveShots: 0,
  });
  assert.ok(scoped < 0.002);
  assert.ok(hip > scoped * 20);
});

test('Spray pattern steps produce non-zero vertical climb and horizontal sweep', () => {
  const ak = WEAPONS.ak47;
  const step0 = getRecoilStep(ak, 0);
  const step5 = getRecoilStep(ak, 5);
  const step10 = getRecoilStep(ak, 10);
  assert.ok(step0[0] > 0);
  assert.ok(step5[1] > 0, 'AK mid-spray sweeps right');
  assert.ok(step10[1] < 0, 'AK late-spray sweeps left');
});

test('Wallbangs through wood crates deal reduced damage compared to clean hits', () => {
  const ak = WEAPONS.ak47;
  const cleanHead = computeBulletDamage({
    weapon: ak,
    targetArmor: 100,
    targetHasHelmet: true,
    isHeadshot: true,
    penetratedWood: false,
    distanceMeters: 12,
  });
  const wallbangHead = computeBulletDamage({
    weapon: ak,
    targetArmor: 100,
    targetHasHelmet: true,
    isHeadshot: true,
    penetratedWood: true,
    distanceMeters: 12,
  });

  assert.ok(cleanHead.hpDamage >= 100, 'AK-47 clean headshot should 1-tap through helmet');
  assert.ok(wallbangHead.hpDamage < cleanHead.hpDamage);
  assert.ok(wallbangHead.hpDamage > 40);
});

test('Economy & buy rules enforce cash, team, and loss streak bonuses', () => {
  assert.equal(getLossBonus(1), 1400);
  assert.equal(getLossBonus(3), 2400);
  assert.equal(getLossBonus(10), 3400);

  let loadout: LoadoutState = {
    team: 'CT',
    cash: 4000,
    primaryWeapon: null,
    secondaryWeapon: 'usp',
    armor: 0,
    hasHelmet: false,
    hasDefuseKit: false,
  };

  const armorRes = buyArmorHelmet(loadout);
  assert.equal(armorRes.ok, true);
  loadout = armorRes.next;
  assert.equal(loadout.cash, 3000);
  assert.equal(loadout.armor, 100);
  assert.equal(loadout.hasHelmet, true);

  const kitRes = buyDefuseKit(loadout);
  assert.equal(kitRes.ok, true);
  loadout = kitRes.next;
  assert.equal(loadout.cash, 2600);
  assert.equal(loadout.hasDefuseKit, true);

  const tooExpensive = buyWeapon(loadout, 'm4a1');
  assert.equal(tooExpensive.ok, false);
  assert.equal(tooExpensive.reason, 'insufficient_funds');

  const smgRes = buyWeapon(loadout, 'mp9');
  assert.equal(smgRes.ok, true);
  assert.equal(smgRes.next.primaryWeapon, 'mp9');
  assert.equal(smgRes.next.cash, 1350);
});

test('Defusal round end & match win conditions follow CS rules', () => {
  // Even if all Ts are dead, CT must still defuse a planted bomb!
  const plantedAfterTDeath = evaluateRoundOutcome({
    ctAlive: 2,
    tAlive: 0,
    bombStatus: 'planted',
    roundTimeLeft: 0,
  });
  assert.equal(plantedAfterTDeath.ended, false);

  const defused = evaluateRoundOutcome({
    ctAlive: 1,
    tAlive: 2,
    bombStatus: 'defused',
    roundTimeLeft: 0,
  });
  assert.equal(defused.ended, true);
  assert.equal(defused.winner, 'CT');
  assert.equal(defused.reason, 'defused');

  const exploded = evaluateRoundOutcome({
    ctAlive: 3,
    tAlive: 0,
    bombStatus: 'exploded',
    roundTimeLeft: 0,
  });
  assert.equal(exploded.ended, true);
  assert.equal(exploded.winner, 'T');

  assert.equal(checkMatchWinner(6, 5), null);
  assert.equal(checkMatchWinner(MATCH_CONSTANTS.WIN_ROUNDS_TARGET, 4), 'CT');
});

test('All map spawns face clear sightlines and bombsites/buy zones resolve cleanly', () => {
  for (const mapDef of MAP_LIST) {
    for (const spawn of [...mapDef.ctSpawns, ...mapDef.tSpawns]) {
      const dir = { x: -Math.sin(spawn.yaw), y: 0, z: -Math.cos(spawn.yaw) };
      const hits = raycastMapBoxes(
        { x: spawn.x, y: PLAYER_EYE_STAND, z: spawn.z },
        dir,
        6.0,
        mapDef.boxes
      );
      assert.equal(
        hits.length,
        0,
        `[${mapDef.id}] Spawn at (${spawn.x}, ${spawn.z}) must have >= 6m clear space ahead`
      );
    }

    assert.equal(getBombsiteAt(mapDef.bombsites.A.x, mapDef.bombsites.A.z, mapDef.id), 'A');
    assert.equal(getBombsiteAt(mapDef.bombsites.B.x, mapDef.bombsites.B.z, mapDef.id), 'B');
    assert.equal(getBombsiteAt(0, 0, mapDef.id), null);
    assert.equal(isPointInBuyZone(mapDef.ctSpawns[0].x, mapDef.ctSpawns[0].z, 'CT', mapDef.id), true);
    assert.equal(isPointInBuyZone(mapDef.tSpawns[0].x, mapDef.tSpawns[0].z, 'T', mapDef.id), true);
  }
});

test('Wood doors allow wallbang trace while sandstone walls stop bullets', () => {
  // Trace through mid wood door (-2.9, 1.4, -4.2) along -Z
  const woodTrace = traceBulletThroughMap(
    { x: -2.9, y: 1.4, z: -1.0 },
    { x: 0, y: 0, z: -1 },
    60,
    MAP_BOXES
  );
  assert.ok(woodTrace.wallbangThroughDist !== null, 'Shot through mid wood door must register wallbang');
  assert.ok(woodTrace.stopDistance > 10, 'Bullet continues past thin wood door');

  // Trace directly into solid north outer wall
  const stoneTrace = traceBulletThroughMap(
    { x: 0, y: 1.4, z: -28 },
    { x: 0, y: 0, z: -1 },
    60,
    MAP_BOXES
  );
  assert.equal(stoneTrace.wallbangThroughDist, null);
  assert.ok(stoneTrace.stopDistance < 10);
});

test('Bot tactical waypoints connect cleanly without wall obstruction across all maps', () => {
  for (const mapDef of MAP_LIST) {
    for (const wp of Object.values(mapDef.waypoints)) {
      for (const neighborId of wp.neighbors) {
        const n = mapDef.waypoints[neighborId];
        assert.ok(n, `[${mapDef.id}] Missing neighbor ${neighborId}`);
        const clear = hasLineOfSight(
          { x: wp.x, y: 1.1, z: wp.z },
          { x: n.x, y: 1.1, z: n.z },
          mapDef.boxes
        );
        assert.equal(clear, true, `[${mapDef.id}] Waypoint link ${wp.id} -> ${n.id} is blocked by a wall`);
      }
    }
  }

  // Movement collision pushes player cleanly out of wall
  const res = resolvePlayerMovement(
    { x: 0, y: 0, z: -33.2 },
    { x: 0, y: 0, z: -5 },
    0.1
  );
  assert.ok(res.pos.z > -33.5);
});

test('Bot steering never stalls when waypointPath is empty or C4 is dropped', () => {
  const ctBot: TacticalActorRef = {
    id: 'ct_1',
    team: 'CT',
    alive: true,
    pos: { x: 20, y: 0, z: -12 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    crouching: false,
    hasC4: false,
    waypointPath: [],
    targetSite: 'A',
    aiReactionTimer: 0.2,
    aiStrafeDir: 1,
    aiStrafeTimer: 1,
    stuckTimer: 0,
    lastProgressPos: { x: 20, y: 0, z: -12 },
    patrolIndex: 0,
  };
  const hiddenTBot: TacticalActorRef = {
    ...ctBot,
    id: 't_1',
    team: 'T',
    pos: { x: -20, y: 0, z: -14 }, // Opposite site, blocked by walls (no LoS)
    hasC4: false,
  };

  const droppedBomb = {
    status: 'dropped' as const,
    site: null,
    fuseRemaining: 40,
    actionProgress: 0,
    x: 0,
    z: 0,
    carrierId: null,
  };

  // CT bot with empty path hunts toward hidden T bot instead of freezing
  const ctSteer = computeBotSteering(ctBot, [ctBot, hiddenTBot], droppedBomb, 'live', 0.05);
  assert.ok(Math.hypot(ctSteer.moveX, ctSteer.moveZ) > 0.1, 'CT bot must keep hunting when waypointPath ends');

  // T bot with empty path routes to recover dropped C4
  const tSteer = computeBotSteering(hiddenTBot, [ctBot, hiddenTBot], droppedBomb, 'live', 0.05);
  assert.ok(Math.hypot(tSteer.moveX, tSteer.moveZ) > 0.1, 'T bot must route to dropped C4');
});

test('Bots continue fighting and complete the round even after human player dies early', () => {
  const room = new LanRoom('TEST', 'human1', 'Tester', 'CT', true);
  const startRes = room.startMatch();
  assert.equal(startRes.ok, true);

  // Advance past 3s pre-round freeze
  for (let i = 0; i < 70; i++) {
    room.step(0.05);
  }
  let snap = room.getMatchSnapshot();
  assert.equal(snap.roundPhase, 'live', '3s freeze should transition to live round');

  // Simulate human player dying early at t=3.5s
  const human = snap.actors.find((a) => a.id === 'human1')!;
  const enemy = snap.actors.find((a) => a.team === 'T')!;
  room.handlePlayerFire(enemy.id, {
    origin: { x: human.x, y: 1.62, z: human.z - 2 },
    dir: { x: 0, y: 0, z: 1 },
    activeSlot: 'secondary',
    isScoped: false,
  });

  // Force kill human via repeated lethal hits if needed
  for (let k = 0; k < 4; k++) {
    room.handlePlayerFire(enemy.id, {
      origin: { x: human.x, y: 1.62, z: human.z - 1.5 },
      dir: { x: 0, y: 0, z: 1 },
      activeSlot: 'secondary',
      isScoped: false,
    });
  }

  // Simulate up to full 160s round (combat + plant/defuse/timer) of bot-only play after player death
  let roundCompleted = false;
  for (let step = 0; step < 3200; step++) {
    room.step(0.05);
    snap = room.getMatchSnapshot();
    if (snap.roundPhase === 'roundEnd' || snap.ctScore + snap.tScore >= 1) {
      roundCompleted = true;
      break;
    }
  }

  assert.equal(roundCompleted, true, 'Bots must actively fight/plant/defuse and complete round after player dies');
  assert.ok(snap.ctScore + snap.tScore >= 1, 'Score must advance cleanly');
});

test('LAN Room lobby joins, balances teams, and validates authoritative buys', () => {
  const room = new LanRoom('LAN9', 'host1', 'Host', 'CT', false);
  const join2 = room.addOrReconnectMember('guest2', 'Guest');
  assert.equal(join2.ok, true);

  const lobby = room.getLobbyState();
  assert.equal(lobby.players.length, 2);
  assert.equal(lobby.players.find((p) => p.id === 'host1')?.team, 'CT');
  assert.equal(lobby.players.find((p) => p.id === 'guest2')?.team, 'T');

  const started = room.startMatch();
  assert.equal(started.ok, true);

  // Authoritative buy in spawn ($800 starting cash -> Deagle costs $700)
  const bought = room.handlePlayerBuy('host1', 'deagle');
  assert.equal(bought, true);
  const snap = room.getMatchSnapshot();
  const hostActor = snap.actors.find((a) => a.id === 'host1')!;
  assert.equal(hostActor.cash, 100);
  assert.equal(hostActor.secondaryWeapon, 'deagle');
});

test('Bot difficulty profiles scale reaction, vision range, and aim error realistically', () => {
  const easy = BOT_DIFFICULTY_PROFILES.easy;
  const normal = BOT_DIFFICULTY_PROFILES.normal;
  const hard = BOT_DIFFICULTY_PROFILES.hard;

  assert.ok(easy.reactionMin > normal.reactionMin && normal.reactionMin > hard.reactionMin);
  assert.ok(easy.visionRange < normal.visionRange && normal.visionRange < hard.visionRange);
  assert.ok(easy.aimErrorRad > normal.aimErrorRad && normal.aimErrorRad > hard.aimErrorRad);
  assert.ok(normal.turnSpeedRad < 7, 'Normal bots turn at human-like angular velocity rather than instant snap');

  // Verify easy bots hold fire cleanly during reaction delay and burst pause
  const bot: TacticalActorRef = {
    id: 't_0',
    team: 'T',
    alive: true,
    pos: { x: 0, y: 0, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    crouching: false,
    hasC4: false,
    waypointPath: ['mid_center'],
    targetSite: 'A',
    aiReactionTimer: 0.6,
    aiStrafeDir: 1,
    aiStrafeTimer: 1,
    aiBurstShots: 0,
    aiBurstPauseTimer: 0,
    stuckTimer: 0,
    lastProgressPos: { x: 0, y: 0, z: 0 },
    patrolIndex: 0,
  };
  const enemy: TacticalActorRef = {
    ...bot,
    id: 'ct_0',
    team: 'CT',
    pos: { x: 0, y: 0, z: -12 }, // straight ahead along -Z
  };
  const bomb = {
    status: 'carried' as const,
    site: null,
    fuseRemaining: 40,
    actionProgress: 0,
    x: 0,
    z: 0,
    carrierId: 't_0',
  };

  // First 0.1s reaction timer not elapsed -> must NOT fire yet
  const early = computeBotSteering(bot, [bot, enemy], bomb, 'live', 0.1, 'easy');
  assert.equal(early.wantsFire, false);
});

test('Weapon cases drop valid skins, deduct credits, and support inventory sales', () => {
  const vanguard = WEAPON_CASES[0];
  let state: ArmoryState = {
    credits: STARTER_CREDITS,
    inventory: [],
    equipped: {},
  };

  const rolled = rollCaseDrop(vanguard, () => 0.15);
  assert.ok(WEAPON_SKINS[rolled.id], 'Rolled drop must exist in skin catalog');

  const opened = openCaseFromArmory(state, vanguard);
  assert.equal(opened.ok, true);
  assert.ok(opened.wonItem && opened.wonSkin);
  state = opened.nextState;
  assert.equal(state.credits, STARTER_CREDITS - vanguard.price);
  assert.equal(state.inventory.length, 1);

  // Equip then sell should refund credits and clear equipped slot
  const wonWeapon = opened.wonSkin.weaponId;
  state = {
    ...state,
    equipped: { ...state.equipped, [wonWeapon]: opened.wonSkin.id },
  };
  const afterSell = sellInventorySkin(state, opened.wonItem.instanceId);
  assert.equal(afterSell.inventory.length, 0);
  assert.equal(afterSell.credits, state.credits + opened.wonSkin.sellValue);
  assert.equal(afterSell.equipped[wonWeapon], undefined);

  // Insufficient credits check
  const broke = openCaseFromArmory({ credits: 10, inventory: [], equipped: {} }, vanguard);
  assert.equal(broke.ok, false);
  assert.equal(broke.error, 'insufficient_credits');
});

