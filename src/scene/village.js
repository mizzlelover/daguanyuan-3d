// 大观园南墙外的村舍：土路、茅屋、篱院、田畦、村店与树行。
// 纯景物，不参与园内寻路；坐标与园外地形（outsideRise）一致。
import * as THREE from 'three';
import { heightAt, polylineDist } from './layout.js';
import { cottage, fence, plaque } from './arch.js';
import { plant } from './plants.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ROAD = [[0, 176], [0, 188], [-1.5, 198], [-6, 210], [-9, 224], [-4, 238], [6, 251], [18, 263], [27, 280], [31, 304]];

// 炊烟起点，供 particles.buildChimneySmoke 使用
export const CHIMNEYS = [];

let seed = 2024;
const rnd = () => (seed = (seed * 16807) % 2147483647, (seed - 1) / 2147483646);

// 沿折线铺一条随地形起伏的土路
function ribbon(b, pts, w) {
  const fine = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.ceil(L / 1.5));
    for (let k = 0; k < n; k++) fine.push([x1 + ((x2 - x1) * k) / n, z1 + ((z2 - z1) * k) / n]);
  }
  fine.push(pts[pts.length - 1]);
  const P = [], I = [];
  fine.forEach(([x, z], i) => {
    const [ax, az] = fine[Math.max(0, i - 1)], [bx, bz] = fine[Math.min(fine.length - 1, i + 1)];
    let tx = bx - ax, tz = bz - az;
    const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
    for (const s of [-1, 1]) {
      const px = x - tz * s * w / 2, pz = z + tx * s * w / 2;
      P.push(px, heightAt(px, pz) + 0.055, pz);
    }
    if (i < fine.length - 1) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  b.mesh('road', P, I);
}

function worldOf(h, lx, lz) {
  const c = Math.cos(h.rot), s = Math.sin(h.rot);
  return [h.x + c * lx + s * lz, h.z - s * lx + c * lz];
}

function haystack(b, x, z, s = 1) {
  b.cyl('thatch', 1.05 * s, 1.55 * s, x, 0, z, 9, 0.1);
  b.cyl('thatch', 0.42 * s, 0.55 * s, x, 1.5 * s, z, 8, 0.06);
  b.cyl('wood', 0.035, 0.55 * s, x, 1.9 * s, z, 4);
}

function well(b, x, z) {
  b.cyl('stoneGrey', 0.82, 0.66, x, 0, z, 14, 0.82);
  b.cyl('stone', 0.9, 0.12, x, 0.6, z, 14, 0.9);
  b.cyl('ink', 0.64, 0.05, x, 0.56, z, 12, 0.64);
  for (const sx of [-1, 1]) b.cyl('wood', 0.055, 1.35, x + sx * 0.78, 0, z, 5);
  b.beam('wood', V(x - 0.85, 1.4, z), V(x + 0.85, 1.4, z), 0.08);
  b.cyl('wood', 0.17, 0.2, x, 0.66, z, 8, 0.13);
}

function mill(b, x, z) {
  b.cyl('stoneGrey', 0.72, 0.32, x, 0, z, 14);
  b.cyl('stone', 0.62, 0.08, x, 0.32, z, 14);
  b.beam('wood', V(x, 0.36, z), V(x + 1.15, 0.72, z + 0.25), 0.07);
}

function cart(b, x, z, rot = 0) {
  b.at(x, 0, z, rot, () => {
    b.box('wood', 1.8, 0.12, 0.9, 0, 0.52, 0);
    for (const sz of [-1, 1]) b.box('wood', 1.85, 0.42, 0.08, 0, 0.6, sz * 0.43);
    for (const sx of [-1, 1]) b.box('wood', 0.08, 0.42, 0.9, sx * 0.9, 0.6, 0);
    const wheel = new THREE.CylinderGeometry(0.43, 0.43, 0.1, 12);
    for (const sx of [-1, 1]) {
      const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(sx * 0.98, 0.44, 0);
      b.add('wood', wheel.clone(), m);
    }
    for (const sx of [-1, 1]) b.beam('wood', V(sx * 0.6, 0.55, 0.5), V(sx * 0.55, 0.12, 1.95), 0.06);
  });
}

function woodpile(b, x, z) {
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) {
    b.box('wood', 0.55, 0.16, 0.22, x + c * 0.6 - 0.9 + r * 0.3, 0.02 + r * 0.17, z);
  }
}

function laundry(b, x, z) {
  for (const sx of [-1, 1]) b.cyl('wood', 0.05, 1.7, x + sx * 1.5, 0, z, 5);
  b.beam('wood', V(x - 1.55, 1.68, z), V(x + 1.55, 1.68, z), 0.035);
  const cloth = ['silkWhite', 'silkBlue', 'silkRed'];
  for (let i = 0; i < 3; i++) b.box(cloth[i], 0.7, 0.8 - i * 0.08, 0.025, x - 0.9 + i * 0.9, 0.85, z);
}

function chicken(b, x, z, rot = 0) {
  b.at(x, 0, z, rot, () => {
    b.add('silkWhite', new THREE.SphereGeometry(0.16, 8, 6), new THREE.Matrix4().makeScale(1.4, 1, 1).setPosition(0, 0.24, 0));
    b.add('silkWhite', new THREE.SphereGeometry(0.085, 8, 6), new THREE.Matrix4().makeTranslation(0.21, 0.4, 0));
    b.add('silkRed', new THREE.SphereGeometry(0.035, 6, 5), new THREE.Matrix4().makeTranslation(0.22, 0.48, 0));
    b.add('silkGold', new THREE.BoxGeometry(0.06, 0.025, 0.03), new THREE.Matrix4().makeTranslation(0.29, 0.4, 0));
    for (const sx of [-1, 1]) b.box('silkGold', 0.02, 0.14, 0.02, sx * 0.05, 0.08, 0);
  });
}

function vegPatch(b, x, z, w, d) {
  b.box('soil', w, 0.1, d, x, 0, z);
  const rows = Math.max(2, Math.round(d / 0.55));
  for (let i = 0; i < rows; i++) {
    const zz = z - d / 2 + (i + 0.5) * (d / rows);
    b.box('crop', w - 0.25, 0.12, 0.28, x, 0.08, zz);
  }
}

function shed(b, x, z, w, d, rot = 0) {
  b.at(x, 0, z, rot, () => {
    const hf = 2.0, hb = 2.45;
    for (const sx of [-1, 1]) {
      b.cyl('wood', 0.065, hf, sx * (w / 2 - 0.1), 0, d / 2 - 0.1, 5);
      b.cyl('wood', 0.065, hb, sx * (w / 2 - 0.1), 0, -d / 2 + 0.1, 5);
    }
    b.beam('wood', V(-w / 2, hf, d / 2 - 0.1), V(w / 2, hf, d / 2 - 0.1), 0.08);
    b.beam('wood', V(-w / 2, hb, -d / 2 + 0.1), V(w / 2, hb, -d / 2 + 0.1), 0.08);
    const tilt = Math.atan2(hb - hf, d);
    const roof = new THREE.BoxGeometry(w + 0.7, 0.16, d + 0.7);
    const m = new THREE.Matrix4().makeRotationX(tilt).setPosition(0, (hf + hb) / 2 + 0.1, 0);
    b.add('thatch', roof, m);
    b.box('soil', w - 0.3, 0.18, d - 0.3, 0, 0, 0);
  });
}

function openShop(b, x, z, rot) {
  b.at(x, heightAt(x, z), z, rot, () => {
    b.box('stoneGrey', 6.6, 0.34, 5.0, 0, -0.2, 0);
    const w = 5.4, d = 3.6, hf = 2.55, hb = 3.15;
    for (const sx of [-1, 1]) {
      b.cyl('wood', 0.09, hf, sx * (w / 2 - 0.15), 0.1, d / 2 - 0.15, 6);
      b.cyl('wood', 0.09, hb, sx * (w / 2 - 0.15), 0.1, -d / 2 + 0.15, 6);
    }
    b.beam('wood', V(-w / 2, hf + 0.1, d / 2 - 0.15), V(w / 2, hf + 0.1, d / 2 - 0.15), 0.1);
    b.beam('wood', V(-w / 2, hb + 0.1, -d / 2 + 0.15), V(w / 2, hb + 0.1, -d / 2 + 0.15), 0.1);
    const tilt = Math.atan2(hb - hf, d);
    const roof = new THREE.BoxGeometry(w + 1.2, 0.2, d + 1.5);
    b.add('thatch', roof, new THREE.Matrix4().makeRotationX(tilt).setPosition(0, (hf + hb) / 2 + 0.2, 0.1));
    // 柜台、长凳与酒坛
    b.box('wood', 4.4, 0.92, 0.55, 0, 0.1, d / 2 - 0.75);
    b.box('lacquerBlack', 4.2, 0.08, 0.7, 0, 1.0, d / 2 - 0.75);
    for (const sx of [-1, 1]) b.box('wood', 2.6, 0.12, 0.32, sx * 2.2, 0.55, d / 2 + 0.55);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('wood', 0.1, 0.5, 0.28, sx * 2.2 + 1.1, 0.05, d / 2 + 0.55 + sz * 0.14);
    for (let i = 0; i < 4; i++) {
      const jx = -1.7 + i * 1.1, jz = -d / 2 + 0.7;
      b.cyl('temple', 0.22, 0.42, jx, 0.1, jz, 9, 0.13);
      b.cyl('silkRed', 0.2, 0.06, jx, 0.52, jz, 9, 0.2);
    }
    // 酒旗
    b.cyl('wood', 0.07, 4.3, 3.3, 0, d / 2 + 1.2, 6);
    b.box('silkWhite', 0.82, 1.7, 0.03, 3.3, 2.15, d / 2 + 1.2);
    plaque(b, '酒', 3.3, 2.55, d / 2 + 1.23, 0.55, 0.55);
    b.beam('wood', V(3.3, 3.85, d / 2 + 1.2), V(3.3, 4.05, d / 2 + 2.6), 0.045);
  });
}

function house(b, h) {
  const y = heightAt(h.x, h.z);
  b.at(h.x, y, h.z, h.rot, () => {
    b.box('stoneGrey', h.w + 2.2, 0.5, h.d + 2.4, 0, -0.4, 0.3);
    b.box('stoneGrey', 1.5, 0.18, 0.8, 0, -0.06, h.d / 2 + 1.55);
    cottage(b, { w: h.w, d: h.d, h: h.h });
    if (h.chimney) {
      b.box('stoneGrey', 0.55, 2.15, 0.55, -h.w * 0.26, h.h, -h.d * 0.2);
      b.box('stone', 0.72, 0.12, 0.72, -h.w * 0.26, h.h + 2.15, -h.d * 0.2);
      const [cx, cz] = worldOf(h, -h.w * 0.26, -h.d * 0.2);
      CHIMNEYS.push([cx, y + h.h + 2.4, cz]);
    }
    if (h.details) {
      for (const d of h.details) {
        if (d.k === 'hay') haystack(b, d.x, d.z, d.s || 1);
        else if (d.k === 'well') well(b, d.x, d.z);
        else if (d.k === 'mill') mill(b, d.x, d.z);
        else if (d.k === 'cart') cart(b, d.x, d.z, d.r || 0);
        else if (d.k === 'wood') woodpile(b, d.x, d.z);
        else if (d.k === 'laundry') laundry(b, d.x, d.z);
        else if (d.k === 'veg') vegPatch(b, d.x, d.z, d.w || 3.2, d.d || 1.8);
        else if (d.k === 'chicken') for (let i = 0; i < (d.n || 2); i++) chicken(b, d.x + i * 0.45, d.z + (i % 2) * 0.28, rnd() * 6.28);
        else if (d.k === 'shed') shed(b, d.x, d.z, d.w || 3.4, d.d || 2.6, d.r || 0);
      }
    }
  });
  if (h.fence !== false) {
    const g = 1.15, zf = 6.4, hw = 6.1, zb = -3.4;
    b.at(h.x, y, h.z, h.rot, () => {
      fence(b, [[-hw, zf], [-g / 2, zf]], { h: 1.0, mat: 'bamboo' });
      fence(b, [[g / 2, zf], [hw, zf]], { h: 1.0, mat: 'bamboo' });
      fence(b, [[hw, zf], [hw, zb]], { h: 1.0, mat: 'bamboo' });
      fence(b, [[hw, zb], [-hw, zb]], { h: 1.0, mat: 'bamboo' });
      fence(b, [[-hw, zb], [-hw, zf]], { h: 1.0, mat: 'bamboo' });
    });
  }
  return y;
}

const HOUSES = [
  {
    x: -18, z: 199, rot: Math.PI / 2, w: 7.2, d: 4.6, h: 2.55, chimney: true,
    details: [
      { k: 'laundry', x: 2.8, z: 5.0 }, { k: 'veg', x: -3.3, z: 5.0, w: 3.4, d: 1.9 },
      { k: 'chicken', x: 2.0, z: 3.5, n: 3 }, { k: 'wood', x: -5.0, z: 1.0 },
    ],
    tree: ['apricot', 5.3, 2.4],
  },
  {
    x: 14, z: 207, rot: -Math.PI / 2, w: 6.8, d: 4.4, h: 2.45, chimney: true,
    details: [
      { k: 'well', x: -4.3, z: 4.6 }, { k: 'veg', x: 3.2, z: 4.9, w: 3.2, d: 1.8 },
      { k: 'chicken', x: 2.6, z: 3.2, n: 2 },
    ],
    tree: ['pear', -3.6, -4.6],
  },
  {
    x: -26, z: 222, rot: Math.PI / 2, w: 6.2, d: 4.2, h: 2.4,
    details: [
      { k: 'mill', x: -4.1, z: 4.3 }, { k: 'wood', x: -5.0, z: 0.8 },
      { k: 'veg', x: 3.2, z: 4.9, w: 3.0, d: 1.7 }, { k: 'chicken', x: 2.4, z: 3.3, n: 2 },
    ],
    tree: ['willow', 8.2, 1.6],
  },
  {
    x: 38, z: 226, rot: -Math.PI / 2, w: 8.2, d: 5.2, h: 2.7, chimney: true,
    details: [
      { k: 'hay', x: 4.6, z: 4.6 }, { k: 'hay', x: 5.5, z: 3.1, s: 0.8 },
      { k: 'cart', x: -4.4, z: 4.7, r: 0.4 }, { k: 'well', x: 4.5, z: -1.7 },
    ],
    tree: ['sophora', -4.4, -5.2],
  },
  {
    x: -18, z: 247, rot: Math.PI / 2, w: 8.0, d: 5.0, h: 2.65, chimney: true,
    details: [
      { k: 'hay', x: 4.8, z: 4.4 }, { k: 'cart', x: -4.5, z: 4.6, r: -0.5 },
      { k: 'chicken', x: 2.0, z: 3.5, n: 3 }, { k: 'wood', x: -5.2, z: 0.9 },
    ],
    tree: ['peach', 7.6, -1.8],
  },
  {
    x: 17, z: 251, rot: -Math.PI / 2, w: 6.0, d: 4.0, h: 2.35,
    details: [
      { k: 'laundry', x: -2.8, z: 5.0 }, { k: 'veg', x: 3.0, z: 4.9, w: 3.1, d: 1.8 },
      { k: 'shed', x: -4.9, z: 3.9, w: 3.0, d: 2.3 },
    ],
    tree: ['apricot', 4.2, -4.4],
  },
  {
    x: -22, z: 272, rot: Math.PI / 2, w: 5.6, d: 3.8, h: 2.25, fence: false,
    details: [{ k: 'hay', x: 4.0, z: 3.2 }, { k: 'wood', x: -3.8, z: 0.6 }],
    tree: ['plum', 6.0, 3.4],
  },
  {
    x: 44, z: 267, rot: -Math.PI / 2, w: 7.0, d: 4.6, h: 2.5, fence: false,
    details: [{ k: 'shed', x: -5.6, z: 2.8, w: 3.6, d: 2.8, r: 0.1 }, { k: 'hay', x: 4.4, z: 3.0 }],
    tree: ['wutong', 5.6, -4.2],
  },
];

// 田畦：垄与沟相间，沿地形分段铺设
function fieldPatch(b, x0, z0, x1, z1, spacing = 1.35) {
  const alongX = x1 - x0 >= z1 - z0;
  const len = alongX ? x1 - x0 : z1 - z0;
  const dep = alongX ? z1 - z0 : x1 - x0;
  const rows = Math.max(2, Math.round(dep / spacing));
  for (let r = 0; r < rows; r++) {
    const off = (r + 0.5) / rows;
    const key = r % 2 ? 'crop' : 'soil';
    const segs = Math.max(1, Math.ceil(len / 5));
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const [ax, az, bx, bz] = alongX
        ? [x0 + len * t0, z0 + dep * off, x0 + len * t1, z0 + dep * off]
        : [x0 + dep * off, z0 + len * t0, x0 + dep * off, z0 + len * t1];
      b.beam(key, V(ax, heightAt(ax, az) + 0.1, az), V(bx, heightAt(bx, bz) + 0.1, bz), key === 'crop' ? 0.5 : 0.8, key === 'crop' ? 0.22 : 0.12);
    }
  }
}

export function buildVillage(b) {
  ribbon(b, ROAD, 4.2);
  for (const h of HOUSES) {
    house(b, h);
    if (h.tree) {
      const [tx, tz] = worldOf(h, h.tree[1], h.tree[2]);
      plant(h.tree[0], tx, tz, 0.82 + rnd() * 0.2);
    }
  }
  openShop(b, 8, 191, -Math.PI / 2);
  shed(b, -14, 190, 4.2, 3.0, Math.PI / 2);

  // 路边柳行
  ROAD.slice(1, -1).forEach(([x, z], i) => {
    if (i % 2) return;
    const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 2];
    let tx = bx - ax, tz = bz - az; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
    for (const s of [-1, 1]) plant('willow', x - tz * s * 5.4, z + tx * s * 5.4, 0.62 + rnd() * 0.22);
  });

  // 村外田畴
  fieldPatch(b, -70, 228, -46, 244);
  fieldPatch(b, 34, 262, 56, 278);
  fieldPatch(b, 54, 236, 74, 250);
  fieldPatch(b, -56, 188, -38, 201);

  // 远处人家
  for (const [x, z, w, d, rot] of [[-96, 206, 5.4, 3.6, Math.PI / 2], [98, 248, 6.0, 4.0, -Math.PI / 2]]) {
    const y = heightAt(x, z);
    b.at(x, y, z, rot, () => {
      b.box('stoneGrey', w + 1.6, 0.45, d + 1.8, 0, -0.35, 0);
      cottage(b, { w, d, h: 2.2 });
      haystack(b, 3.6, 2.4, 0.8);
    });
    plant('willow', x + 5, z + 3, 0.7);
  }

  // 村后树行
  for (let i = 0; i < 34; i++) {
    const x = -105 + rnd() * 210, z = 280 + rnd() * 38;
    if (polylineDist(x, z, ROAD) < 6) continue;
    const kind = ['sophora', 'wutong', 'maple', 'willow', 'pine'][i % 5];
    plant(kind, x, z, 0.82 + rnd() * 0.35);
  }
  // 村中灌木与野花
  for (let i = 0; i < 26; i++) {
    const [x, z] = ROAD[2 + Math.floor(rnd() * (ROAD.length - 3))];
    const dx = x + (rnd() - 0.5) * 10, dz = z + (rnd() - 0.5) * 10;
    if (polylineDist(dx, dz, ROAD) < 2.8) continue;
    plant(rnd() < 0.5 ? 'shrub' : 'flowers', dx, dz, 0.6 + rnd() * 0.4);
  }
}
