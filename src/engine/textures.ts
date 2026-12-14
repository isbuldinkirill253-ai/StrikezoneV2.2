import * as THREE from 'three';
import { WEAPON_SKINS } from '../game/skins';
import type { MapId } from '../game/types';

export interface MaterialPalette {
  sandstone: THREE.MeshStandardMaterial;
  sandFloor: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDoor: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  skyDome: THREE.MeshBasicMaterial;
  tarpWarm: THREE.MeshStandardMaterial;
  tarpCool: THREE.MeshStandardMaterial;
  siteDecalA: THREE.MeshBasicMaterial;
  siteDecalB: THREE.MeshBasicMaterial;
  signA: THREE.MeshBasicMaterial;
  signB: THREE.MeshBasicMaterial;
  wallAo: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export interface WeaponSkinMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeSkyDomeTexture(mapId: MapId): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 512);

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (mapId === 'depot') {
    grad.addColorStop(0.0, '#24476e');
    grad.addColorStop(0.28, '#4f7ba6');
    grad.addColorStop(0.47, '#99b6cf');
    grad.addColorStop(0.55, '#c4ced8');
    grad.addColorStop(0.65, '#8f9aa6');
    grad.addColorStop(1.0, '#5a636e');
  } else if (mapId === 'arctic') {
    grad.addColorStop(0.0, '#1c456b');
    grad.addColorStop(0.26, '#4c85b5');
    grad.addColorStop(0.46, '#b7daf2');
    grad.addColorStop(0.54, '#e6f1fa');
    grad.addColorStop(0.64, '#cddfeb');
    grad.addColorStop(1.0, '#9eb5c7');
  } else {
    grad.addColorStop(0.0, '#2e619e');
    grad.addColorStop(0.28, '#558ec7');
    grad.addColorStop(0.46, '#9dc4e2');
    grad.addColorStop(0.54, '#e5d4b7');
    grad.addColorStop(0.62, '#d5bc96');
    grad.addColorStop(1.0, '#b59467');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 36; i++) {
    const cx = (i * 89 + 40) % 512;
    const cy = 85 + ((i * 37) % 125);
    const rw = 44 + ((i * 23) % 58);
    const rh = 9 + ((i * 11) % 13);
    const cloud = ctx.createRadialGradient(cx, cy, 2, cx, cy, rw);
    const tint =
      mapId === 'depot'
        ? 'rgba(235, 242, 250,'
        : mapId === 'arctic'
        ? 'rgba(245, 252, 255,'
        : 'rgba(255, 249, 238,';
    cloud.addColorStop(0, `${tint} 0.44)`);
    cloud.addColorStop(0.55, `${tint} 0.16)`);
    cloud.addColorStop(1, `${tint} 0)`);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.arc(cx, cy, rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const sunX = mapId === 'arctic' ? 370 : 115;
  const sunY = mapId === 'arctic' ? 190 : 175;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 118);
  if (mapId === 'arctic') {
    sunGlow.addColorStop(0, 'rgba(248, 253, 255, 0.96)');
    sunGlow.addColorStop(0.16, 'rgba(205, 236, 255, 0.58)');
    sunGlow.addColorStop(0.48, 'rgba(175, 218, 250, 0.16)');
    sunGlow.addColorStop(1, 'rgba(175, 218, 250, 0)');
  } else if (mapId === 'depot') {
    sunGlow.addColorStop(0, 'rgba(255, 250, 240, 0.85)');
    sunGlow.addColorStop(0.18, 'rgba(230, 236, 244, 0.44)');
    sunGlow.addColorStop(0.5, 'rgba(205, 215, 230, 0.12)');
    sunGlow.addColorStop(1, 'rgba(205, 215, 230, 0)');
  } else {
    sunGlow.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
    sunGlow.addColorStop(0.14, 'rgba(255, 234, 180, 0.65)');
    sunGlow.addColorStop(0.45, 'rgba(255, 212, 145, 0.18)');
    sunGlow.addColorStop(1, 'rgba(255, 212, 145, 0)');
  }
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeSandstoneTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const [c, ctx] = createCanvas(512, 512);
  const [bc, bctx] = createCanvas(512, 512);
  const [rc, rctx] = createCanvas(512, 512);

  ctx.fillStyle = '#d3b384';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 5;
    const colW = 512 / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const hash = (r * 31 + col * 57 + 100) % 28;
      const baseR = 204 + hash - 14;
      const baseG = 174 + hash - 14;
      const baseB = 128 + Math.round(hash * 0.7) - 10;
      ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      const bumpVal = 128 + ((r * 13 + col * 29) % 24);
      bctx.fillStyle = `rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`;
      bctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      const roughVal = 205 + ((r * 7 + col * 19) % 32);
      rctx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
    }
    ctx.fillStyle = 'rgba(104, 79, 49, 0.45)';
    ctx.fillRect(0, y, 512, 3);
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, y, 512, 4);
  }

  for (let i = 0; i < 48; i++) {
    const sx = (i * 47) % 512;
    const sw = 18 + (i % 24);
    const sy = (i * 83) % 420;
    const sh = 40 + (i % 70);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(246, 232, 204, 0.14)' : 'rgba(122, 92, 58, 0.1)';
    ctx.fillRect(sx, sy, sw, sh);
  }

  for (let i = 0; i < 3200; i++) {
    const gx = (i * 73) % 512;
    const gy = (i * 139) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,246,225,0.08)' : 'rgba(85,62,36,0.09)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);
  bump.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);
  roughness.anisotropy = maxAniso;

  return { map, bump, roughness };
}

function makeFloorTexture(mapId: MapId, maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const [c, ctx] = createCanvas(512, 512);
  const [bc, bctx] = createCanvas(512, 512);
  const [rc, rctx] = createCanvas(512, 512);

  if (mapId === 'depot') {
    // Weathered industrial dock asphalt with concrete slabs & safety lane paint
    ctx.fillStyle = '#474e57';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#787878';
    bctx.fillRect(0, 0, 512, 512);
    rctx.fillStyle = '#c8c8c8';
    rctx.fillRect(0, 0, 512, 512);

    const grid = 4;
    const step = 512 / grid;
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const v = ((x * 23 + y * 41) % 16) - 8;
        ctx.fillStyle = `rgb(${76 + v}, ${83 + v}, ${92 + v})`;
        ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
        bctx.fillStyle = `rgb(${132 + v}, ${132 + v}, ${132 + v})`;
        bctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
        const rv = 178 + ((x * 19 + y * 29) % 38);
        rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
        rctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      }
    }
    // Subtle safety yellow lane stripe
    ctx.fillStyle = 'rgba(234, 179, 8, 0.42)';
    ctx.fillRect(0, 246, 512, 16);
    for (let i = 0; i < 4200; i++) {
      const px = (i * 97) % 512;
      const py = (i * 193) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(210,220,235,0.06)' : 'rgba(20,24,28,0.12)';
      ctx.fillRect(px, py, 2, 2);
    }
  } else if (mapId === 'arctic') {
    // Packed snow & frosted concrete helipad slabs with glossy ice glaze patches
    ctx.fillStyle = '#cfdce8';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#888888';
    bctx.fillRect(0, 0, 512, 512);
    rctx.fillStyle = '#d4d4d4';
    rctx.fillRect(0, 0, 512, 512);

    const grid = 4;
    const step = 512 / grid;
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const v = ((x * 17 + y * 37) % 14) - 7;
        ctx.fillStyle = `rgb(${210 + v}, ${222 + v}, ${235 + v})`;
        ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
        const rv = 115 + ((x * 31 + y * 13) % 70);
        rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
        rctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      }
    }
    // Wind-swept snowdrifts & ice veins
    for (let i = 0; i < 18; i++) {
      const sx = (i * 113) % 512;
      const sy = (i * 179) % 512;
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 74);
      g.addColorStop(0, 'rgba(248, 252, 255, 0.42)');
      g.addColorStop(1, 'rgba(248, 252, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 74, sy - 74, 148, 148);

      const rg = rctx.createRadialGradient(sx, sy, 4, sx, sy, 52);
      rg.addColorStop(0, 'rgba(60, 60, 60, 0.5)');
      rg.addColorStop(1, 'rgba(60, 60, 60, 0)');
      rctx.fillStyle = rg;
      rctx.fillRect(sx - 52, sy - 52, 104, 104);
    }
  } else {
    ctx.fillStyle = '#9c8058';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#606060';
    bctx.fillRect(0, 0, 512, 512);
    rctx.fillStyle = '#e8e8e8';
    rctx.fillRect(0, 0, 512, 512);

    const grid = 6;
    const step = 512 / grid;
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const v = ((x * 29 + y * 53) % 24) - 12;
        ctx.fillStyle = `rgb(${176 + v}, ${148 + v}, ${108 + v})`;
        ctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);

        ctx.fillStyle = 'rgba(255, 244, 222, 0.14)';
        ctx.fillRect(x * step + 3, y * step + 3, step - 6, 3);
        ctx.fillStyle = 'rgba(72, 54, 34, 0.18)';
        ctx.fillRect(x * step + 3, (y + 1) * step - 6, step - 6, 3);

        bctx.fillStyle = `rgb(${144 + v}, ${144 + v}, ${144 + v})`;
        bctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);

        const rv = 210 + ((x * 13 + y * 31) % 30);
        rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
        rctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);
      }
    }

    for (let i = 0; i < 16; i++) {
      const sx = (i * 113) % 512;
      const sy = (i * 179) % 512;
      const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, 64);
      g.addColorStop(0, 'rgba(224, 198, 152, 0.22)');
      g.addColorStop(1, 'rgba(224, 198, 152, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 64, sy - 64, 128, 128);
    }

    for (let i = 0; i < 4200; i++) {
      const px = (i * 97) % 512;
      const py = (i * 193) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(240,220,185,0.09)' : 'rgba(84,64,40,0.1)';
      ctx.fillRect(px, py, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(mapId === 'sandstorm' ? 18 : 14, mapId === 'sandstorm' ? 18 : 14);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(mapId === 'sandstorm' ? 18 : 14, mapId === 'sandstorm' ? 18 : 14);
  bump.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(mapId === 'sandstorm' ? 18 : 14, mapId === 'sandstorm' ? 18 : 14);
  roughness.anisotropy = maxAniso;

  return { map, bump, roughness };
}

function makeWoodCrateTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = createCanvas(512, 512);
  const [bc, bctx] = createCanvas(512, 512);

  ctx.fillStyle = '#916436';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#8a8a8a';
  bctx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const pH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * pH;
    const shade = (i % 3) * 10 - 10;
    ctx.fillStyle = `rgb(${152 + shade}, ${108 + shade}, ${62 + Math.round(shade * 0.6)})`;
    ctx.fillRect(0, y + 3, 512, pH - 6);

    for (let g = 0; g < 14; g++) {
      ctx.fillStyle = g % 2 === 0 ? 'rgba(62, 36, 14, 0.14)' : 'rgba(220, 178, 124, 0.08)';
      ctx.fillRect(0, y + 6 + g * 4, 512, 2);
    }

    ctx.fillStyle = '#3e2712';
    ctx.fillRect(0, y, 512, 4);
    bctx.fillStyle = '#2c2c2c';
    bctx.fillRect(0, y, 512, 5);
  }

  ctx.strokeStyle = '#6d4722';
  ctx.lineWidth = 44;
  ctx.strokeRect(22, 22, 468, 468);
  ctx.beginPath();
  ctx.moveTo(36, 476);
  ctx.lineTo(476, 36);
  ctx.lineWidth = 34;
  ctx.stroke();

  bctx.strokeStyle = '#d4d4d4';
  bctx.lineWidth = 44;
  bctx.strokeRect(22, 22, 468, 468);
  bctx.beginPath();
  bctx.moveTo(36, 476);
  bctx.lineTo(476, 36);
  bctx.lineWidth = 34;
  bctx.stroke();

  const corners = [
    [0, 0],
    [452, 0],
    [0, 452],
    [452, 452],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#30363d';
    ctx.fillRect(cx, cy, 60, 60);
    ctx.fillStyle = '#8b949e';
    ctx.fillRect(cx + 12, cy + 12, 8, 8);
    ctx.fillRect(cx + 40, cy + 12, 8, 8);
    ctx.fillRect(cx + 12, cy + 40, 8, 8);
    bctx.fillStyle = '#f0f0f0';
    bctx.fillRect(cx, cy, 60, 60);
  }

  ctx.fillStyle = 'rgba(22, 18, 14, 0.45)';
  ctx.fillRect(110, 226, 292, 58);
  ctx.fillStyle = 'rgba(235, 220, 190, 0.72)';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MIL-SPEC 04', 256, 256);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function makeWoodDoorTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = createCanvas(256, 512);
  const [bc, bctx] = createCanvas(256, 512);

  ctx.fillStyle = '#6b4523';
  ctx.fillRect(0, 0, 256, 512);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, 256, 512);

  const planks = 6;
  const pw = 256 / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    const tone = i % 2 === 0 ? '#784e28' : '#6b4422';
    ctx.fillStyle = tone;
    ctx.fillRect(x + 2, 0, pw - 4, 512);
    ctx.fillStyle = '#2d1b0c';
    ctx.fillRect(x, 0, 3, 512);
    bctx.fillStyle = '#323232';
    bctx.fillRect(x, 0, 4, 512);
  }

  ctx.fillStyle = '#4f3117';
  ctx.fillRect(0, 88, 256, 36);
  ctx.fillRect(0, 388, 256, 36);
  ctx.strokeStyle = '#3d2510';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 494);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  const bump = new THREE.CanvasTexture(bc);
  bump.anisotropy = maxAniso;
  return { map, bump };
}

function makeFabricTexture(baseHex: string, stripeHex: string, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = stripeHex;
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 12, 256);
  }
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeConcreteTexture(mapId: MapId, maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = createCanvas(512, 512);
  const [bc, bctx] = createCanvas(512, 512);

  ctx.fillStyle =
    mapId === 'arctic' ? '#8c99a8' : mapId === 'depot' ? '#636c76' : '#737b84';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(30, 36, 44, 0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.strokeRect(260, 4, 248, 248);
  ctx.strokeRect(4, 260, 248, 248);
  ctx.strokeRect(260, 260, 248, 248);

  if (mapId === 'depot') {
    // Yellow/black industrial caution band near base
    ctx.fillStyle = 'rgba(234, 179, 8, 0.5)';
    ctx.fillRect(0, 456, 512, 24);
    ctx.fillStyle = 'rgba(18, 20, 24, 0.55)';
    for (let x = 0; x < 512; x += 32) {
      ctx.fillRect(x, 456, 16, 24);
    }
  } else if (mapId === 'arctic') {
    // Snow frost rim along top & bottom of bunker walls
    const frostTop = ctx.createLinearGradient(0, 0, 0, 72);
    frostTop.addColorStop(0, 'rgba(238, 246, 255, 0.72)');
    frostTop.addColorStop(1, 'rgba(238, 246, 255, 0)');
    ctx.fillStyle = frostTop;
    ctx.fillRect(0, 0, 512, 72);

    const frostBot = ctx.createLinearGradient(0, 430, 0, 512);
    frostBot.addColorStop(0, 'rgba(220, 234, 248, 0)');
    frostBot.addColorStop(1, 'rgba(220, 234, 248, 0.55)');
    ctx.fillStyle = frostBot;
    ctx.fillRect(0, 430, 512, 82);
  }

  for (let i = 0; i < 4500; i++) {
    const x = (i * 59) % 512;
    const y = (i * 113) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(20,24,30,0.09)';
    ctx.fillRect(x, y, 3, 3);
    bctx.fillStyle = i % 2 === 0 ? 'rgba(210,210,210,0.14)' : 'rgba(60,60,60,0.14)';
    bctx.fillRect(x, y, 3, 3);
  }

  if (mapId !== 'arctic') {
    const grime = ctx.createLinearGradient(0, 380, 0, 512);
    grime.addColorStop(0, 'rgba(45, 40, 32, 0)');
    grime.addColorStop(1, 'rgba(45, 40, 32, 0.25)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 380, 512, 132);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function makeMetalContainerTexture(mapId: MapId, maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = createCanvas(512, 512);
  const [bc, bctx] = createCanvas(512, 512);

  ctx.fillStyle =
    mapId === 'depot' ? '#8c3b23' : mapId === 'arctic' ? '#2d586e' : '#324d61';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 24) {
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.fillRect(x, 0, 9, 512);
    ctx.fillStyle = 'rgba(10,16,22,0.28)';
    ctx.fillRect(x + 12, 0, 8, 512);

    bctx.fillStyle = '#dcdcdc';
    bctx.fillRect(x, 0, 9, 512);
    bctx.fillStyle = '#383838';
    bctx.fillRect(x + 12, 0, 8, 512);
  }

  ctx.fillStyle =
    mapId === 'depot' ? '#5e2514' : mapId === 'arctic' ? '#1c3b4d' : '#223645';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillRect(0, 486, 512, 26);

  ctx.fillStyle = 'rgba(245, 248, 252, 0.78)';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(
    mapId === 'depot' ? 'PORT-881' : mapId === 'arctic' ? 'ARC-09' : 'STRK-402',
    42,
    92
  );

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;
  return { map, bump };
}

function makeSiteDecalTexture(letter: 'A' | 'B', maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(218, 58, 38, 0.88)';
  ctx.lineWidth = 14;
  ctx.setLineDash([28, 12]);
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(218, 58, 38, 0.88)';
  ctx.font = '800 132px "Barlow Condensed", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeWallSignTexture(text: string, accent: string, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 128);
  ctx.fillStyle = 'rgba(18, 22, 28, 0.85)';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 68px "Barlow Condensed", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeWallAoTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(64, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(22, 16, 10, 0.48)');
  grad.addColorStop(0.35, 'rgba(22, 16, 10, 0.2)');
  grad.addColorStop(1, 'rgba(22, 16, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 12, 16, 0.58)');
  grad.addColorStop(0.65, 'rgba(10, 12, 16, 0.22)');
  grad.addColorStop(1, 'rgba(10, 12, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const skinMapsCache = new Map<string, WeaponSkinMaps>();
let cachedCtClothTex: THREE.CanvasTexture | null = null;
let cachedTClothTex: THREE.CanvasTexture | null = null;
let cachedKevlarBumpTex: THREE.CanvasTexture | null = null;
let cachedWatchDialTex: THREE.CanvasTexture | null = null;
let cachedBaseMetalBump: THREE.CanvasTexture | null = null;
let cachedBasePolymerBump: THREE.CanvasTexture | null = null;

export function getWeaponBasePbrMaps(): {
  metalBump: THREE.CanvasTexture;
  polymerBump: THREE.CanvasTexture;
} {
  if (!cachedBaseMetalBump) {
    const [c, ctx] = createCanvas(256, 128);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 128);
    // Fine brushed CNC machining streaks
    for (let y = 0; y < 128; y += 2) {
      const shade = 114 + ((y * 37) % 28);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    cachedBaseMetalBump = tex;
  }

  if (!cachedBasePolymerBump) {
    const [c, ctx] = createCanvas(128, 128);
    ctx.fillStyle = '#787878';
    ctx.fillRect(0, 0, 128, 128);
    // Tactile diamond grip stippling
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const v = ((x + y) / 4) % 2 === 0 ? 155 : 95;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    cachedBasePolymerBump = tex;
  }

  return {
    metalBump: cachedBaseMetalBump,
    polymerBump: cachedBasePolymerBump,
  };
}

export function getTacticalUniformTexture(team: 'CT' | 'T'): THREE.CanvasTexture {
  if (team === 'CT' && cachedCtClothTex) return cachedCtClothTex;
  if (team === 'T' && cachedTClothTex) return cachedTClothTex;

  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = team === 'CT' ? '#203347' : '#655139';
  ctx.fillRect(0, 0, 256, 256);

  const patches =
    team === 'CT'
      ? ['#172536', '#2b445e', '#121d2b']
      : ['#4d3c28', '#7a6244', '#3f3426'];
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = patches[i % patches.length];
    const x = (i * 71) % 240;
    const y = (i * 113) % 240;
    const w = 22 + ((i * 17) % 36);
    const h = 14 + ((i * 23) % 28);
    ctx.fillRect(x, y, w, h);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 256; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  if (team === 'CT') cachedCtClothTex = tex;
  else cachedTClothTex = tex;
  return tex;
}

export function getKevlarBumpTexture(): THREE.CanvasTexture {
  if (cachedKevlarBumpTex) return cachedKevlarBumpTex;
  const [c, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 6) {
    for (let x = 0; x < 128; x += 6) {
      ctx.fillStyle = ((x + y) / 6) % 2 === 0 ? '#b2b2b2' : '#4e4e4e';
      ctx.fillRect(x, y, 5, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cachedKevlarBumpTex = tex;
  return tex;
}

export function getWatchDialTexture(): THREE.CanvasTexture {
  if (cachedWatchDialTex) return cachedWatchDialTex;
  const [c, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('14:02', 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedWatchDialTex = tex;
  return tex;
}

export function getWeaponSkinMaps(skinId: string): WeaponSkinMaps | null {
  const spec = WEAPON_SKINS[skinId];
  if (!spec) return null;
  const cached = skinMapsCache.get(skinId);
  if (cached) return cached;

  const [c, ctx] = createCanvas(512, 256);
  const [bc, bctx] = createCanvas(512, 256);
  const [rc, rctx] = createCanvas(512, 256);

  ctx.fillStyle = spec.primaryHex;
  ctx.fillRect(0, 0, 512, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 256);
  const baseRough = Math.round(Math.min(255, Math.max(25, spec.roughness * 255)));
  rctx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  rctx.fillRect(0, 0, 512, 256);

  // Subtle machined grain across all skins for tactile PBR realism
  for (let y = 0; y < 256; y += 3) {
    const shade = 122 + ((y * 23) % 16);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.fillRect(0, y, 512, 1);
  }

  if (spec.pattern === 'asiimov') {
    ctx.fillStyle = spec.secondaryHex;
    ctx.beginPath();
    ctx.moveTo(0, 175);
    ctx.lineTo(260, 140);
    ctx.lineTo(340, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
    rctx.fillStyle = '#d0d0d0';
    rctx.beginPath();
    rctx.moveTo(0, 175);
    rctx.lineTo(260, 140);
    rctx.lineTo(340, 256);
    rctx.lineTo(0, 256);
    rctx.closePath();
    rctx.fill();

    ctx.fillStyle = spec.accentHex;
    ctx.beginPath();
    ctx.moveTo(70, 0);
    ctx.lineTo(150, 0);
    ctx.lineTo(255, 256);
    ctx.lineTo(185, 256);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(310, 28, 140, 24);
    ctx.fillRect(350, 66, 90, 12);
    ctx.fillStyle = spec.secondaryHex;
    ctx.fillRect(310, 56, 170, 8);
    // Panel seam grooves in bumpMap
    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 4;
    bctx.beginPath();
    bctx.moveTo(70, 0);
    bctx.lineTo(185, 256);
    bctx.moveTo(0, 175);
    bctx.lineTo(260, 140);
    bctx.stroke();
  } else if (spec.pattern === 'redline' || spec.pattern === 'carbon_gold') {
    // 3D twill carbon-fiber weave + sharp metallic pinstripes
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 512; x += 8) {
        const even = ((x + y) / 8) % 2 === 0;
        ctx.fillStyle = even ? spec.primaryHex : spec.secondaryHex;
        ctx.fillRect(x, y, 7, 7);
        bctx.fillStyle = even ? '#a8a8a8' : '#565656';
        bctx.fillRect(x, y, 7, 7);
        rctx.fillStyle = even ? '#686868' : '#b8b8b8';
        rctx.fillRect(x, y, 7, 7);
      }
    }
    ctx.fillStyle = spec.accentHex;
    ctx.fillRect(0, 108, 512, 10);
    ctx.fillRect(0, 124, 512, 4);
    ctx.beginPath();
    ctx.moveTo(310, 0);
    ctx.lineTo(352, 0);
    ctx.lineTo(250, 256);
    ctx.lineTo(212, 256);
    ctx.closePath();
    ctx.fill();

    rctx.fillStyle = '#242424';
    rctx.fillRect(0, 108, 512, 20);
  } else if (spec.pattern === 'vulcan') {
    ctx.fillStyle = spec.secondaryHex;
    ctx.fillRect(0, 140, 512, 116);
    ctx.fillStyle = spec.accentHex;
    for (let x = 20; x < 500; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 48, 0);
      ctx.lineTo(x + 18, 150);
      ctx.lineTo(x - 16, 150);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 134, 512, 8);
    bctx.fillStyle = '#dcdcdc';
    bctx.fillRect(0, 134, 512, 8);
  } else if (spec.pattern === 'fade' || spec.pattern === 'doppler' || spec.pattern === 'emerald') {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, spec.primaryHex);
    grad.addColorStop(0.52, spec.secondaryHex);
    grad.addColorStop(1, spec.accentHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    rctx.fillStyle = '#262626';
    rctx.fillRect(0, 0, 512, 256);
    if (spec.pattern === 'doppler' || spec.pattern === 'emerald') {
      for (let i = 0; i < 16; i++) {
        ctx.strokeStyle =
          spec.pattern === 'emerald' ? 'rgba(167,243,208,0.22)' : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(i * 46, 128 + Math.sin(i) * 48, 68, 0, Math.PI * 2);
        ctx.stroke();

        bctx.strokeStyle = '#a4a4a4';
        bctx.lineWidth = 6;
        bctx.beginPath();
        bctx.arc(i * 46, 128 + Math.sin(i) * 48, 68, 0, Math.PI * 2);
        bctx.stroke();
      }
    }
  } else if (spec.pattern === 'damascus') {
    // Forged folded Damascus steel waves with bump relief
    ctx.fillStyle = spec.secondaryHex;
    ctx.fillRect(0, 0, 512, 256);
    for (let row = -32; row < 288; row += 18) {
      ctx.strokeStyle = row % 36 === 0 ? spec.accentHex : spec.primaryHex;
      ctx.lineWidth = 7;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const wy = row + Math.sin(x * 0.035 + row * 0.12) * 14 + Math.cos(x * 0.08) * 5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      bctx.strokeStyle = row % 36 === 0 ? '#c4c4c4' : '#585858';
      bctx.lineWidth = 6;
      bctx.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const wy = row + Math.sin(x * 0.035 + row * 0.12) * 14 + Math.cos(x * 0.08) * 5;
        if (x === 0) bctx.moveTo(x, wy);
        else bctx.lineTo(x, wy);
      }
      bctx.stroke();
    }
    rctx.fillStyle = '#383838';
    rctx.fillRect(0, 0, 512, 256);
  } else if (spec.pattern === 'case_hardened') {
    // Heat-treated steel with mottled cobalt blue & amber gold quench blooms
    ctx.fillStyle = spec.primaryHex;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 22; i++) {
      const cx = (i * 97 + 30) % 512;
      const cy = (i * 61 + 20) % 256;
      const rad = 42 + ((i * 29) % 55);
      const isBlue = i % 3 !== 0;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      g.addColorStop(0, isBlue ? spec.secondaryHex : spec.accentHex);
      g.addColorStop(0.55, isBlue ? 'rgba(59,130,246,0.65)' : 'rgba(234,179,8,0.55)');
      g.addColorStop(1, 'rgba(148,163,184,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    rctx.fillStyle = '#343434';
    rctx.fillRect(0, 0, 512, 256);
  } else if (spec.pattern === 'tiger_tooth') {
    const baseGrad = ctx.createLinearGradient(0, 0, 512, 256);
    baseGrad.addColorStop(0, '#d97706');
    baseGrad.addColorStop(0.5, '#fbbf24');
    baseGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = spec.secondaryHex;
    for (let x = -40; x < 540; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 18, 0);
      ctx.lineTo(x + 62, 130);
      ctx.lineTo(x + 12, 256);
      ctx.lineTo(x - 6, 256);
      ctx.lineTo(x + 42, 130);
      ctx.closePath();
      ctx.fill();

      bctx.fillStyle = '#b4b4b4';
      bctx.beginPath();
      bctx.moveTo(x, 0);
      bctx.lineTo(x + 18, 0);
      bctx.lineTo(x + 62, 130);
      bctx.lineTo(x + 12, 256);
      bctx.lineTo(x - 6, 256);
      bctx.lineTo(x + 42, 130);
      bctx.closePath();
      bctx.fill();
    }
    rctx.fillStyle = '#242424';
    rctx.fillRect(0, 0, 512, 256);
  } else if (spec.pattern === 'arctic_camo') {
    ctx.fillStyle = spec.primaryHex;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = i % 5 === 0 ? spec.accentHex : spec.secondaryHex;
      const rx = (i * 83) % 480;
      const ry = (i * 59) % 230;
      const rw = 28 + ((i * 19) % 52);
      const rh = 12 + ((i * 13) % 26);
      ctx.fillRect(rx, ry, rw, rh);
    }
    rctx.fillStyle = '#a0a0a0';
    rctx.fillRect(0, 0, 512, 256);
  } else if (spec.pattern === 'dragon_lore') {
    const gold = ctx.createLinearGradient(0, 0, 512, 0);
    gold.addColorStop(0, '#78350f');
    gold.addColorStop(0.35, '#eab308');
    gold.addColorStop(0.7, '#ca8a04');
    gold.addColorStop(1, '#451a03');
    ctx.fillStyle = gold;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 6;
    bctx.strokeStyle = '#dadada';
    bctx.lineWidth = 6;
    for (let x = 24; x < 488; x += 48) {
      ctx.strokeRect(x, 16, 32, 224);
      bctx.strokeRect(x, 16, 32, 224);
    }
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(110, 160);
    ctx.bezierCurveTo(180, 40, 290, 210, 420, 95);
    ctx.lineTo(395, 165);
    ctx.bezierCurveTo(270, 240, 175, 110, 110, 160);
    ctx.closePath();
    ctx.fill();
  } else if (spec.pattern === 'hyper_beast' || spec.pattern === 'neon_rider') {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, spec.primaryHex);
    grad.addColorStop(0.6, spec.secondaryHex);
    grad.addColorStop(1, spec.accentHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 === 0 ? spec.accentHex : spec.secondaryHex;
      ctx.beginPath();
      ctx.moveTo((i * 41) % 512, 0);
      ctx.lineTo((i * 41 + 65) % 512, 128);
      ctx.lineTo((i * 41 + 18) % 512, 256);
      ctx.closePath();
      ctx.fill();
    }
  } else if (spec.pattern === 'printstream') {
    ctx.fillStyle = spec.secondaryHex;
    ctx.fillRect(0, 168, 512, 88);
    ctx.fillRect(360, 0, 152, 90);
    const holo = ctx.createLinearGradient(40, 0, 320, 120);
    holo.addColorStop(0, 'rgba(56,189,248,0.32)');
    holo.addColorStop(0.5, 'rgba(236,72,153,0.32)');
    holo.addColorStop(1, 'rgba(168,85,247,0.32)');
    ctx.fillStyle = holo;
    ctx.fillRect(40, 74, 280, 34);
    ctx.strokeStyle = spec.secondaryHex;
    ctx.lineWidth = 7;
    for (const xx of [80, 195, 290]) {
      ctx.beginPath();
      ctx.moveTo(xx - 12, 34);
      ctx.lineTo(xx + 12, 58);
      ctx.moveTo(xx + 12, 34);
      ctx.lineTo(xx - 12, 58);
      ctx.stroke();
    }
    rctx.fillStyle = '#202020';
    rctx.fillRect(40, 74, 280, 34);
    rctx.fillStyle = '#b4b4b4';
    rctx.fillRect(0, 168, 512, 88);
  } else if (spec.pattern === 'crimson_web') {
    const bg = ctx.createRadialGradient(256, 128, 20, 256, 128, 260);
    bg.addColorStop(0, '#dc2626');
    bg.addColorStop(1, '#450a0a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 4;
    for (let r = 36; r <= 220; r += 36) {
      ctx.beginPath();
      ctx.arc(220, 128, r, 0, Math.PI * 2);
      ctx.stroke();
      bctx.beginPath();
      bctx.arc(220, 128, r, 0, Math.PI * 2);
      bctx.stroke();
    }
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(220, 128);
      ctx.lineTo(220 + Math.cos(ang) * 260, 128 + Math.sin(ang) * 260);
      ctx.stroke();
    }
  } else if (spec.pattern === 'blaze') {
    ctx.fillStyle = spec.primaryHex;
    ctx.fillRect(0, 0, 512, 256);
    const fire = ctx.createLinearGradient(320, 0, 512, 256);
    fire.addColorStop(0, 'rgba(249,115,22,0)');
    fire.addColorStop(0.45, spec.secondaryHex);
    fire.addColorStop(1, spec.accentHex);
    ctx.fillStyle = fire;
    ctx.fillRect(260, 0, 252, 256);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const bundle: WeaponSkinMaps = { map, bumpMap, roughnessMap };
  skinMapsCache.set(skinId, bundle);
  return bundle;
}

export function getWeaponSkinTexture(skinId: string): THREE.CanvasTexture | null {
  return getWeaponSkinMaps(skinId)?.map ?? null;
}

export function createMaterialPalette(
  renderer: THREE.WebGLRenderer,
  mapId: MapId = 'sandstorm'
): MaterialPalette {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const skyTex = makeSkyDomeTexture(mapId);
  const sandTex = makeSandstoneTexture(maxAniso);
  const floorTex = makeFloorTexture(mapId, maxAniso);
  const woodTex = makeWoodCrateTexture(maxAniso);
  const woodDoorTex = makeWoodDoorTexture(maxAniso);
  const concreteTex = makeConcreteTexture(mapId, maxAniso);
  const metalTex = makeMetalContainerTexture(mapId, maxAniso);
  const tarpWarmTex = makeFabricTexture(
    mapId === 'arctic' ? '#2c4c63' : mapId === 'depot' ? '#8c3b23' : '#9e3c2b',
    mapId === 'arctic' ? '#d8e6f2' : '#c78b59',
    maxAniso
  );
  const tarpCoolTex = makeFabricTexture(
    mapId === 'arctic' ? '#1e3547' : '#35566e',
    mapId === 'arctic' ? '#89b4cf' : '#d6c4a5',
    maxAniso
  );
  const decalATex = makeSiteDecalTexture('A', maxAniso);
  const decalBTex = makeSiteDecalTexture('B', maxAniso);
  const signAccent = mapId === 'arctic' ? '#2dd4bf' : mapId === 'depot' ? '#38bdf8' : '#f59e0b';
  const signATex = makeWallSignTexture('A  →', signAccent, maxAniso);
  const signBTex = makeWallSignTexture('←  B', signAccent, maxAniso);
  const wallAoTex = makeWallAoTexture();
  const shadowTex = makeContactShadowTexture();

  const sandstone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sandTex.map,
    bumpMap: sandTex.bump,
    bumpScale: 0.055,
    roughnessMap: sandTex.roughness,
    roughness: 0.9,
    metalness: 0.02,
  });

  const sandFloor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTex.map,
    bumpMap: floorTex.bump,
    bumpScale: 0.04,
    roughnessMap: floorTex.roughness,
    roughness: mapId === 'arctic' ? 0.72 : 0.92,
    metalness: mapId === 'arctic' ? 0.05 : 0.0,
  });

  const concrete = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: concreteTex.map,
    bumpMap: concreteTex.bump,
    bumpScale: 0.038,
    roughness: mapId === 'arctic' ? 0.76 : 0.85,
    metalness: 0.06,
  });

  const wood = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodTex.map,
    bumpMap: woodTex.bump,
    bumpScale: 0.06,
    roughness: 0.76,
    metalness: 0.05,
  });

  const woodDoor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodDoorTex.map,
    bumpMap: woodDoorTex.bump,
    bumpScale: 0.06,
    roughness: 0.8,
    metalness: 0.04,
  });

  const metal = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: metalTex.map,
    bumpMap: metalTex.bump,
    bumpScale: 0.055,
    roughness: 0.4,
    metalness: 0.68,
  });

  const skyDome = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const tarpWarm = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tarpWarmTex,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const tarpCool = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tarpCoolTex,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const siteDecalA = new THREE.MeshBasicMaterial({
    map: decalATex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const siteDecalB = new THREE.MeshBasicMaterial({
    map: decalBTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const signA = new THREE.MeshBasicMaterial({
    map: signATex,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const signB = new THREE.MeshBasicMaterial({
    map: signBTex,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const wallAo = new THREE.MeshBasicMaterial({
    map: wallAoTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });

  const allMaterials = [
    sandstone,
    sandFloor,
    concrete,
    wood,
    woodDoor,
    metal,
    skyDome,
    tarpWarm,
    tarpCool,
    siteDecalA,
    siteDecalB,
    signA,
    signB,
    wallAo,
    contactShadow,
  ];
  const allTextures = [
    skyTex,
    sandTex.map,
    sandTex.bump,
    sandTex.roughness,
    floorTex.map,
    floorTex.bump,
    floorTex.roughness,
    woodTex.map,
    woodTex.bump,
    woodDoorTex.map,
    woodDoorTex.bump,
    concreteTex.map,
    concreteTex.bump,
    metalTex.map,
    metalTex.bump,
    tarpWarmTex,
    tarpCoolTex,
    decalATex,
    decalBTex,
    signATex,
    signBTex,
    wallAoTex,
    shadowTex,
  ];

  return {
    sandstone,
    sandFloor,
    concrete,
    wood,
    woodDoor,
    metal,
    skyDome,
    tarpWarm,
    tarpCool,
    siteDecalA,
    siteDecalB,
    signA,
    signB,
    wallAo,
    contactShadow,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
