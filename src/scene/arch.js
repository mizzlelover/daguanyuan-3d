// 建筑构件：殿堂、亭、游廊、粉墙、桥、牌坊、茅屋、竹篱、灯笼、匾额。
// 均在 Builder 当前局部坐标系中搭建：正面朝 +z，地坪 y=0。
import * as THREE from 'three';
import { roof, roofProfile, tube } from './geom.js';
import { plaqueUV } from './materials.js';
import { buildRoomInterior } from './interior.js';

export const GLOWS = [];      // 灯笼位置（世界坐标），夜景光晕用
export const WINDOW_LIGHTS = []; // 预留

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// 记录灯笼：需要把局部坐标换成世界坐标
function worldPos(b, x, y, z) { return V(x, y, z).applyMatrix4(b.m); }

export function plaque(b, text, x, y, z, w = 2.2, h = 0.66) {
  const [u0, v0, u1, v1] = plaqueUV(text);
  b.box('wood', w + 0.16, h + 0.16, 0.08, x, y - 0.08, z - 0.05);
  b.mesh('plaque', [x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z], [0, 1, 2, 0, 2, 3], [u0, v0, u1, v0, u1, v1, u0, v1]);
}

export function lantern(b, x, y, z, s = 1) {
  const g = new THREE.SphereGeometry(0.28 * s, 10, 8);
  b.add('lantern', g, new THREE.Matrix4().makeScale(1, 1.25, 1).setPosition(x, y, z));
  b.cyl('wood', 0.12 * s, 0.08 * s, x, y + 0.3 * s, z, 8);
  b.cyl('wood', 0.12 * s, 0.08 * s, x, y - 0.38 * s, z, 8);
  b.cyl('wood', 0.015, 0.5 * s, x, y + 0.36 * s, z, 4);
  GLOWS.push(worldPos(b, x, y, z));
}

// 台基与踏跺
export function platform(b, w, d, h, key = 'stone') {
  b.box(key, w, h, d, 0, 0, 0);
}
export function steps(b, w, h, z0, dirZ = 1, key = 'stone') {
  const n = Math.max(1, Math.round(h / 0.16)), rise = h / n, run = 0.34;
  for (let i = 0; i < n; i++) b.box(key, w, rise * (i + 1), run, 0, 0, z0 + dirZ * (run * (n - i - 0.5)));
}

// 屋顶檐口标高：让屋面底皮在柱头以上 lift 处
function eaveY(topCol, over, bHalf, H, round, thick = 0.22, gap = 0.34) {
  return topCol + gap + thick - H * roofProfile(over / bHalf, round);
}

/**
 * 殿堂 / 厅 / 轩 / 馆
 * o.bays 面阔各间宽；o.depth 进深；o.colH 柱高；o.base 台基高
 * o.roof {type, H, round, lift, mat}；o.front / o.back / o.sides: lattice | window | wall | open | gate
 * o.porch 前廊进深；o.floors 1 或 2；o.plaque 匾额
 * o.doorOpen 明间开门；o.interior 室内陈设 id（见 data/interiors.js）
 */
export function hall(b, o) {
  const bays = o.bays || [3, 3.6, 3], W = bays.reduce((s, v) => s + v, 0), D = o.depth || 6;
  const base = o.base ?? 0.5, colH = o.colH ?? 3.2, colR = o.colR ?? Math.min(0.2, 0.1 + W * 0.005);
  const col = o.col || 'colDark', wallMat = o.wallMat || 'plaster';
  const floors = o.floors || 1, porch = o.porch || 0, over = o.over ?? 1.15;
  const rf = { type: 'xieshan', H: Math.max(1.6, D * 0.42), round: false, ...(o.roof || {}) };
  const xs = [-W / 2]; bays.forEach((w) => xs.push(xs[xs.length - 1] + w));
  const zSide = []; const nz = Math.max(1, Math.round(D / 3.2));
  for (let i = 0; i <= nz; i++) zSide.push(-D / 2 + (D * i) / nz);

  if (o.platform !== false) {
    platform(b, W + 1.5, D + 1.5, base, o.baseMat || 'stone');
    if (o.steps !== false && base > 0.15) {
      const mid = Math.floor(bays.length / 2);
      b.push(xs[mid] + bays[mid] / 2, 0, 0); steps(b, bays[mid] * 0.9, base, (D + 1.5) / 2, 1); b.pop();
    }
  }
  const totalH = floors === 2 ? colH * 2 + 0.5 : colH;
  const y0 = base, y1 = base + totalH;
  // 柱
  const cols = [];
  for (const x of xs) { cols.push([x, D / 2]); cols.push([x, -D / 2]); }
  for (const z of zSide.slice(1, -1)) { cols.push([xs[0], z]); cols.push([xs[xs.length - 1], z]); }
  for (const [x, z] of cols) b.cyl(col, colR, totalH, x, y0, z, 10);
  // 檐下额枋、垫板
  const beamH = 0.34;
  for (const z of [D / 2, -D / 2]) b.box('beam', W + colR * 2, beamH, 0.26, 0, y1 - beamH, z);
  for (const x of [xs[0], xs[xs.length - 1]]) b.box('beam', 0.26, beamH, D, x, y1 - beamH, 0);
  b.box('wood', W + 0.5, 0.36, D + 0.5, 0, y1, 0);

  // 立面
  const face = (kind, z, isFront) => {
    const zz = isFront && porch ? z - porch : z;
    const hgt = (floors === 2 ? colH : colH) - beamH;
    bays.forEach((bw, i) => {
      const cx = xs[i] + bw / 2, inner = bw - colR * 2;
      const center = Math.abs(i - (bays.length - 1) / 2) < 0.6;
      const k = kind === 'lattice' && !center && bays.length >= 3 ? 'window' : kind;
      const openDoor = o.doorOpen && isFront && center;
      if (openDoor) {
        // 明间留门洞：两侧门框、上槛、石门槛
        for (const s of [-1, 1]) b.box('wood', 0.16, hgt - 0.1, 0.24, cx + s * (inner / 2 - 0.08), y0, zz);
        b.box('wood', inner, 0.18, 0.24, cx, y0 + hgt - 0.18, zz);
        b.box('stoneGrey', inner, 0.1, 0.42, cx, y0 - 0.02, zz);
        b.box('stoneGrey', inner, 0.12, 0.22, cx, y0, zz);
      } else if (k === 'wall') {
        b.box(wallMat, inner, hgt, 0.3, cx, y0, zz);
        b.box('stoneGrey', inner + 0.04, 0.9, 0.34, cx, y0, zz);
      } else if (k === 'lattice' || k === 'window') {
        const lower = k === 'window' ? 0.95 : 0;
        if (lower) b.box(wallMat, inner, lower, 0.3, cx, y0, zz);
        const n = Math.max(2, Math.round(inner / 0.75));
        for (let j = 0; j < n; j++) b.box('lattice', inner / n - 0.02, hgt - lower, 0.1, cx - inner / 2 + (inner / n) * (j + 0.5), y0 + lower, zz);
      } else if (k === 'gate') {
        if (center || bays.length < 3) {
          b.box('wood', inner / 2 - 0.02, hgt - 0.2, 0.12, cx - inner / 4, y0, zz - 0.05);
          b.box('wood', inner / 2 - 0.02, hgt - 0.2, 0.12, cx + inner / 4, y0, zz - 0.05);
        } else {
          b.box(wallMat, inner, hgt, 0.35, cx, y0, zz);
          b.box('tiger', inner + 0.04, 1.0, 0.4, cx, y0, zz);
        }
      } else if (k === 'open' && o.rail) {
        if (!(isFront && center)) {
          b.box('wood', inner, 0.1, 0.36, cx, y0 + 0.45, zz);
          b.box('wood', inner, 0.5, 0.06, cx, y0 + 0.5, zz + (isFront ? 0.16 : -0.16));
        }
      }
      if (k === 'open' || isFront) b.box('wood', inner, 0.22, 0.06, cx, y0 + colH - beamH - 0.22, zz); // 挂落
    });
    if (isFront && porch) {
      // 廊下两侧山墙延伸
      for (const x of [xs[0], xs[xs.length - 1]]) b.box(wallMat, 0.3, colH - beamH, porch, x, y0, z - porch / 2);
    }
  };
  const sideFace = (kind, x) => {
    const hgt = colH - beamH;
    for (let i = 0; i < zSide.length - 1; i++) {
      const cz = (zSide[i] + zSide[i + 1]) / 2, inner = zSide[i + 1] - zSide[i] - colR * 2;
      if (kind === 'wall') { b.box(wallMat, 0.3, hgt, inner, x, y0, cz); b.box('stoneGrey', 0.34, 0.9, inner + 0.04, x, y0, cz); }
      else if (kind === 'lattice' || kind === 'window') {
        b.box(wallMat, 0.3, 0.95, inner, x, y0, cz);
        const n = Math.max(2, Math.round(inner / 0.75));
        for (let j = 0; j < n; j++) b.box('lattice', 0.1, hgt - 0.95, inner / n - 0.02, x, y0 + 0.95, cz - inner / 2 + (inner / n) * (j + 0.5));
      } else if (kind === 'open' && o.rail) {
        b.box('wood', 0.36, 0.1, inner, x, y0 + 0.45, cz);
        b.box('wood', 0.06, 0.5, inner, x + Math.sign(x) * 0.16, y0 + 0.5, cz);
      }
    }
  };
  face(o.front || 'lattice', D / 2, true);
  face(o.back || 'wall', -D / 2, false);
  sideFace(o.sides || 'wall', xs[0]);
  sideFace(o.sides || 'wall', xs[xs.length - 1]);

  if (floors === 2) {
    // 平座、腰檐、上层窗
    const yf = y0 + colH;
    b.box('wood', W + 1.0, 0.3, D + 1.0, 0, yf, 0);
    const bw2 = D / 2 + over;
    b.at(0, eaveY(yf, over, bw2, rf.H * 0.9, false, 0.22, -0.1), 0, 0, () =>
      roof(b, { type: 'wudian', a: W / 2 + over, b: bw2, H: rf.H * 0.9, lift: 0.35, sMax: 0.3, mat: rf.mat }));
    const yU = yf + 0.3, hU = colH + 0.2 - beamH - 0.3;
    for (const z of [D / 2, -D / 2]) bays.forEach((bw, i) => {
      const cx = xs[i] + bw / 2, inner = bw - colR * 2, n = Math.max(2, Math.round(inner / 0.75));
      b.box(wallMat, inner, 0.8, 0.26, cx, yU, z);
      for (let j = 0; j < n; j++) b.box('lattice', inner / n - 0.02, hU - 0.8, 0.1, cx - inner / 2 + (inner / n) * (j + 0.5), yU + 0.8, z);
    });
    for (const x of [xs[0], xs[xs.length - 1]]) b.box(wallMat, 0.26, hU, D, x, yU, 0);
  }

  // 屋顶
  const a = W / 2 + over, bh = D / 2 + over;
  const ey = eaveY(y1, over, bh, rf.H, rf.round);
  b.at(0, ey, 0, 0, () => roof(b, { ...rf, a, b: bh, wallX: W / 2, wallZ: D / 2, wallY0: y0 - ey + 0.05 }));
  if (o.plaque) {
    const mid = bays[Math.floor(bays.length / 2)];
    plaque(b, o.plaque, 0, y0 + colH - beamH - (floors === 2 ? -colH : 0) - 0.72, D / 2 + 0.2 - (floors === 2 ? 0 : porch), Math.min(2.6, mid * 0.72), 0.62);
  }
  if (o.lanterns) for (const x of [xs[0] + 0.1, xs[xs.length - 1] - 0.1]) lantern(b, x, y1 - 0.9, D / 2 + 0.55, 0.9);
  if (o.interior) buildRoomInterior(b, o.interior, { W, D: D - porch, base, colH, bays, porch, zOff: -porch / 2 });
  return { W, D, top: ey + rf.H, eave: ey };
}

// 亭：n 边形攒尖，或方亭歇山
export function pavilion(b, o = {}) {
  const n = o.n || 4, R = o.R || 2.4, colH = o.colH ?? 2.9, base = o.base ?? 0.45, over = o.over ?? 0.95;
  const col = o.col || 'colRed', H = o.H ?? R * 0.95;
  const off = n === 4 ? Math.PI / 4 : n === 6 || n === 8 ? Math.PI / n : 0;
  const pts = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2 + off; pts.push([Math.sin(t) * R, Math.cos(t) * R]); }
  if (base > 0.05) {
    const g = new THREE.CylinderGeometry(R + 0.55, R + 0.6, base, n, 1, false, off);
    b.add(o.baseMat || 'stone', g, new THREE.Matrix4().makeTranslation(0, base / 2, 0));
  }
  const y0 = base, y1 = base + colH;
  for (const [x, z] of pts) b.cyl(col, 0.14, colH, x, y0, z, 10);
  for (let i = 0; i < n; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % n];
    b.beam('beam', V(x1, y1 - 0.15, z1), V(x2, y1 - 0.15, z2), 0.22, 0.3);
    b.beam('wood', V(x1, y1 - 0.45, z1), V(x2, y1 - 0.45, z2), 0.05, 0.2);
    const facing = Math.atan2((x1 + x2) / 2, (z1 + z2) / 2);
    const isEntry = (o.entries || [0]).some((e) => Math.abs(((facing - e + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.3);
    if (o.lattice && !isEntry) {
      const L = Math.hypot(x2 - x1, z2 - z1), m = Math.max(2, Math.round(L / 0.75));
      b.push((x1 + x2) / 2, y0, (z1 + z2) / 2, facing);
      b.box(o.wallMat || 'plaster', L - 0.3, 0.8, 0.2, 0, 0, 0);
      for (let j = 0; j < m; j++) b.box('lattice', (L - 0.3) / m - 0.02, colH - 1.45, 0.08, -(L - 0.3) / 2 + ((L - 0.3) / m) * (j + 0.5), 0.8, 0);
      b.pop();
    } else if (o.bench !== false && !isEntry) {
      b.beam('wood', V(x1 * 0.93, y0 + 0.45, z1 * 0.93), V(x2 * 0.93, y0 + 0.45, z2 * 0.93), 0.36, 0.08);
      b.beam('wood', V(x1 * 1.0, y0 + 0.8, z1 * 1.0), V(x2 * 1.0, y0 + 0.8, z2 * 1.0), 0.06, 0.06);
      for (let k = 1; k < 6; k++) {
        const t = k / 6, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
        b.beam('wood', V(x * 0.95, y0 + 0.48, z * 0.95), V(x * 1.03, y0 + 0.82, z * 1.03), 0.04, 0.04);
      }
    }
  }
  const apo = R * Math.cos(Math.PI / n), Rr = R + over / Math.cos(Math.PI / n);
  if (o.roofType === 'xieshan') {
    const a = R * Math.SQRT1_2 + over, rH = o.H ?? 2.2;
    b.at(0, eaveY(y1, over, a, rH, false), 0, 0, () => roof(b, { type: 'xieshan', a, b: a, H: rH, lift: o.lift ?? 0.55, d: 0.5 }));
  } else {
    b.at(0, eaveY(y1, over, apo + over, H, false), 0, 0, () => roof(b, { type: 'cuanjian', n, R: Rr, H, lift: o.lift ?? 0.55, mat: o.roofMat }));
  }
  if (o.plaque) plaque(b, o.plaque, 0, y1 - 0.2, apo + 0.15, 1.3, 0.42);
  if (o.lanterns) for (const [x, z] of pts) lantern(b, x * 1.08, y1 - 0.75, z * 1.08, 0.7);
}

// 游廊：沿折线，平地，卷棚顶
export function corridor(b, pts, o = {}) {
  const w = o.w ?? 2.2, colH = o.colH ?? 2.5, y = o.y ?? 0.3, sp = o.spacing ?? 2.8, col = o.col || 'colDark';
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const L = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1) - Math.PI / 2;
    const n = Math.max(1, Math.round(L / sp));
    b.push((x1 + x2) / 2, 0, (z1 + z2) / 2, ang);
    if (o.floor !== false) b.box(o.floorMat || 'stone', L + w * 0.5, y, w + 0.4, 0, 0, 0);
    for (let k = 0; k <= n; k++) {
      const x = -L / 2 + (L * k) / n;
      for (const sz of [1, -1]) b.cyl(col, 0.1, colH, x, y, (sz * w) / 2, 8);
    }
    for (const sz of [1, -1]) {
      b.box('beam', L, 0.22, 0.16, 0, y + colH - 0.22, (sz * w) / 2);
      b.box('wood', L, 0.18, 0.05, 0, y + colH - 0.44, (sz * w) / 2);
      if (o.rail !== false && !(o.openSides || []).includes(sz)) {
        b.box('wood', L, 0.08, 0.3, 0, y + 0.42, (sz * w) / 2);
        b.box('wood', L, 0.36, 0.05, 0, y + 0.08, (sz * w) / 2 + sz * 0.1);
      }
    }
    if (o.wall) b.box(o.wall, L, colH - 0.3, 0.26, 0, y, -w / 2 - 0.05);
    const a = L / 2 + 0.35, bb = w / 2 + 0.55;
    b.at(0, eaveY(y + colH, 0.55, bb, 0.9, true, 0.16, 0.14), 0, 0, () =>
      roof(b, { type: 'xuanshan', a, b: bb, H: 0.9, round: true, thick: 0.16, lift: 0 }));
    b.pop();
  }
}

// 粉墙：沿折线，可随地形跌落；gaps 为开口 {at 距起点米数, w, kind: moon|door|open}
export function wall(b, pts, o = {}) {
  const h = o.h ?? 3.0, t = o.t ?? 0.42, ground = o.ground || (() => 0), step = o.step ?? 3.2;
  const gaps = o.gaps || [], mat = o.mat || 'plaster', baseMat = o.base ?? 'tiger';
  let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const L = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1) - Math.PI / 2;
    const dx = (x2 - x1) / L, dz = (z2 - z1) / L;
    // 分段
    const cuts = [0, L];
    for (const g of gaps) { const s = g.at - run; if (s > 0 && s < L) cuts.push(s - g.w / 2, s + g.w / 2); }
    cuts.sort((p, q) => p - q);
    for (let k = 0; k < cuts.length - 1; k++) {
      const s0 = Math.max(0, cuts[k]), s1 = Math.min(L, cuts[k + 1]);
      if (s1 - s0 < 0.05) continue;
      const mid = (s0 + s1) / 2;
      const gap = gaps.find((g) => Math.abs(g.at - run - mid) < g.w / 2 - 0.01);
      if (gap) { gateIn(b, gap, x1 + dx * mid, z1 + dz * mid, ang, h, t, ground, mat, o.copingMat); continue; }
      const m = Math.max(1, Math.ceil((s1 - s0) / step));
      for (let j = 0; j < m; j++) {
        const a0 = s0 + ((s1 - s0) * j) / m, a1 = s0 + ((s1 - s0) * (j + 1)) / m, am = (a0 + a1) / 2, len = a1 - a0;
        const px = x1 + dx * am, pz = z1 + dz * am;
        const gy = Math.min(ground(x1 + dx * a0, z1 + dz * a0), ground(x1 + dx * a1, z1 + dz * a1), ground(px, pz));
        const gTop = ground(px, pz);
        const yb = o.bottom ? o.bottom(px, pz, gy) : gy - 0.4;
        const hh = gTop + h - yb;
        b.push(px, yb, pz, ang);
        b.box(mat, len + 0.02, hh, t, 0, 0, 0);
        if (baseMat) b.box(baseMat, len + 0.03, Math.max(0.5, gTop - yb + 0.9), t + 0.08, 0, 0, 0);
        coping(b, len + 0.04, t, hh, o.copingMat);
        b.pop();
      }
    }
    run += L;
  }
}
function coping(b, len, t, y, mat) {
  if (mat) {
    b.box(mat, len, 0.12, t + 0.3, 0, y, 0);
    const g = new THREE.CylinderGeometry(0.3, 0.3, len, 8, 1, false, 0, Math.PI);
    b.add(mat, g, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, y + 0.1, 0));
    return;
  }
  b.box('ridge', len, 0.12, t + 0.36, 0, y, 0);
  b.beam('eave', V(-len / 2, y + 0.12, t / 2 + 0.18), V(len / 2, y + 0.12, t / 2 + 0.18), 0.06, 0.1);
  b.beam('eave', V(-len / 2, y + 0.12, -t / 2 - 0.18), V(len / 2, y + 0.12, -t / 2 - 0.18), 0.06, 0.1);
  const g = new THREE.CylinderGeometry(0.2, 0.2, len, 6, 1, false, 0, Math.PI);
  b.add('tile', g, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, y + 0.1, 0));
  b.box('ridge', len, 0.12, 0.14, 0, y + 0.26, 0);
}
function gateIn(b, g, x, z, ang, h, t, ground, mat, copingMat) {
  const gy = ground(x, z);
  b.push(x, gy, z, ang);
  if (g.kind === 'moon') {
    const W = g.w, r = Math.min(W / 2 - 0.25, h * 0.42), cy = r + 0.15;
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, -0.4); sh.lineTo(W / 2, -0.4); sh.lineTo(W / 2, h); sh.lineTo(-W / 2, h); sh.lineTo(-W / 2, -0.4);
    const hole = new THREE.Path(); hole.absarc(0, cy, r, 0, Math.PI * 2, true); sh.holes.push(hole);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 28 });
    b.add(mat, eg, new THREE.Matrix4().makeTranslation(0, 0, -t / 2));
    const ring = new THREE.TorusGeometry(r, 0.07, 6, 36);
    for (const sz of [1, -1]) b.add('stone', ring, new THREE.Matrix4().makeTranslation(0, cy, (sz * t) / 2));
    coping(b, W, t, h, copingMat);
  } else if (g.kind === 'door') {
    // 随墙门楼
    const W = g.w;
    for (const sx of [1, -1]) b.box(mat, 0.5, h + 0.3, t + 0.2, (sx * (W + 0.5)) / 2, -0.3, 0);
    b.box('wood', W, 0.3, t + 0.1, 0, h - 0.6, 0);
    b.box('wood', W / 2 - 0.05, h - 0.7, 0.08, -W / 4 - 0.35, 0, t / 2 + 0.2, 0.9);
    b.box('wood', W / 2 - 0.05, h - 0.7, 0.08, W / 4 + 0.35, 0, t / 2 + 0.2, -0.9);
    b.at(0, h - 0.05, 0, 0, () => roof(b, { type: 'xuanshan', a: W / 2 + 0.9, b: t / 2 + 0.9, H: 0.7, round: true, lift: 0, thick: 0.14 }));
    if (g.plaque) plaque(b, g.plaque, 0, h - 1.05, t / 2 + 0.25, Math.min(1.8, W * 0.8), 0.46);
  }
  b.pop();
}

// 拱桥：沿局部 x 轴跨越，桥面两端标高 y0
export function archBridge(b, o) {
  const L = o.L, w = o.w ?? 3, rise = o.rise ?? 1.8, y0 = o.y0 ?? 0.6, bottom = -1.9, flat = o.flat ?? 0;
  const arches = o.arches || [{ x: 0, r: Math.min(L * 0.28, rise + 0.6) }];
  const deck = (x) => {
    const u = Math.max(0, Math.abs(x) - flat) / (L / 2 - flat);
    return y0 + rise * (1 - u * u);
  };
  const sh = new THREE.Shape(), N = 28;
  sh.moveTo(-L / 2, deck(-L / 2));
  for (let i = 1; i <= N; i++) { const x = -L / 2 + (L * i) / N; sh.lineTo(x, deck(x)); }
  sh.lineTo(L / 2, bottom);
  const arr = arches.slice().sort((p, q) => q.x - p.x);
  for (const { x, r } of arr) {
    const spring = o.spring ?? -0.2;
    sh.lineTo(x + r, bottom);
    sh.lineTo(x + r, spring);
    for (let k = 1; k < 16; k++) { const a = (Math.PI * k) / 16; sh.lineTo(x + Math.cos(a) * r, spring + Math.sin(a) * r * 0.95); }
    sh.lineTo(x - r, spring);
    sh.lineTo(x - r, bottom);
  }
  sh.lineTo(-L / 2, bottom);
  const eg = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
  b.add('stone', eg, new THREE.Matrix4().makeTranslation(0, 0, -w / 2));
  // 栏板
  if (o.rail !== false) for (const sz of [1, -1]) {
    const z = sz * (w / 2 - 0.12), n = Math.max(3, Math.round(L / 1.3));
    for (let i = 0; i <= n; i++) { const x = -L / 2 + 0.25 + ((L - 0.5) * i) / n; b.box('stone', 0.18, 0.95, 0.18, x, deck(x) - 0.02, z); }
    const pts = [];
    for (let i = 0; i <= N; i++) { const x = -L / 2 + 0.25 + ((L - 0.5) * i) / N; pts.push(V(x, deck(x) + 0.12, z)); }
    tube(b, 'stone', pts, 0.1, 0.62);
  }
  return deck;
}

// 平桥 / 曲桥：折线，桥面标高 y
export function flatBridge(b, pts, o = {}) {
  const w = o.w ?? 1.8, y = o.y ?? 0.55, mat = o.mat || 'stone';
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const L = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1) - Math.PI / 2;
    b.push((x1 + x2) / 2, 0, (z1 + z2) / 2, ang);
    b.box(mat, L + w * 0.5, 0.22, w, 0, y - 0.22, 0);
    const n = Math.max(1, Math.round(L / 3));
    for (let k = 0; k <= n; k++) b.box(mat === 'bamboo' ? 'bamboo' : 'stoneGrey', 0.35, y + 1.7, w * 0.8, -L / 2 + (L * k) / n, -1.9, 0);
    if (o.rail !== false) for (const sz of [1, -1]) {
      const z = sz * (w / 2 - 0.08);
      for (let k = 0; k <= n * 2; k++) b.box(mat === 'bamboo' ? 'bamboo' : 'stone', 0.12, 0.62, 0.12, -L / 2 + (L * k) / (n * 2), y, z);
      b.box(mat === 'bamboo' ? 'bamboo' : 'stone', L, 0.08, 0.1, 0, y + 0.58, z);
    }
    b.pop();
  }
}

// 牌坊：三间四柱三楼
export function paifang(b, o = {}) {
  const w = o.w ?? 11, h = o.h ?? 6, mat = o.mat || 'stone';
  const xs = [-w / 2, -w / 6, w / 6, w / 2];
  for (const x of xs) {
    b.box(mat, 0.62, h, 0.62, x, 0, 0);
    b.box(mat, 0.5, 1.4, 1.6, x, 0, 0);
  }
  b.box(mat, w + 0.6, 0.55, 0.5, 0, h - 1.1, 0);
  b.box(mat, w / 3 + 0.4, 0.5, 0.45, 0, h - 2.1, 0);
  b.box(mat, w / 3 + 0.6, 1.1, 0.35, 0, h - 1.65 - 0.35, 0);
  const rs = { type: 'wudian', H: 0.9, lift: 0.35, mat: 'stone', ridgeMat: 'stone', eaveMat: 'stoneGrey', underMat: 'stoneGrey', thick: 0.18 };
  b.at(0, h + 0.55, 0, 0, () => roof(b, { ...rs, a: w / 6 + 0.9, b: 0.95 }));
  for (const sx of [1, -1]) b.at(sx * (w / 3 + 0.05), h + 0.05, 0, 0, () => roof(b, { ...rs, a: w / 6 + 0.55, b: 0.85, H: 0.75 }));
  b.box(mat, w / 3, 0.7, 0.4, 0, h - 0.45, 0);
  if (o.text) plaque(b, o.text, 0, h - 1.6, 0.26, w / 3 - 0.6, 0.62);
}

// 茅屋：黄泥墙、茅草顶
export function cottage(b, o = {}) {
  const w = o.w ?? 6, d = o.d ?? 4, h = o.h ?? 2.4, over = 0.7;
  b.box('stoneGrey', w + 0.5, 0.25, d + 0.5, 0, 0, 0);
  if (o.interior) {
    const base = 0.25, t = 0.26, doorW = 1.25;
    b.box('mud', w, h, t, 0, base, -d / 2 + t / 2);
    for (const sx of [-1, 1]) b.box('mud', t, h, d, sx * (w / 2 - t / 2), base, 0);
    const seg = (w - doorW) / 2;
    for (const sx of [-1, 1]) b.box('mud', seg, h, t, sx * (doorW / 2 + seg / 2), base, d / 2 - t / 2);
    b.box('mud', doorW, h - 1.95, t, 0, base + 1.95, d / 2 - t / 2);
    b.box('wood', doorW + 0.16, 0.1, 0.14, 0, base + 1.92, d / 2 + 0.05);
    for (const sx of [-1, 1]) b.box('wood', 0.08, 1.95, 0.14, sx * doorW / 2, base, d / 2 + 0.05);
    for (const sx of [1, -1]) b.box('lattice', 0.9, 0.8, 0.1, sx * w * 0.3, base + 1.0, d / 2 + 0.02);
    buildRoomInterior(b, o.interior, { W: w - 0.12, D: d - 0.12, base, colH: h - 0.12 });
  } else {
    b.box('mud', w, h, d, 0, 0.25, 0);
    b.box('wood', 1.1, 1.9, 0.1, 0, 0.25, d / 2 + 0.03);
    for (const sx of [1, -1]) b.box('lattice', 0.9, 0.8, 0.1, sx * w * 0.3, 1.2, d / 2 + 0.03);
  }
  const H = d * 0.5;
  const ey = eaveY(0.25 + h, over, d / 2 + over, H, true, 0.35, 0.02);
  b.at(0, ey, 0, 0, () => roof(b, { type: 'xuanshan', a: w / 2 + 0.6, b: d / 2 + over, H, round: true, lift: 0, mat: 'thatch', thick: 0.35, wallX: w / 2, wallZ: d / 2, wallY0: 0.25 - ey + 0.1, gableMat: 'mud', ridgeMat: 'thatch', eaveMat: 'thatch', underMat: 'wood' }));
}

// 竹篱 / 木栅
export function fence(b, pts, o = {}) {
  const h = o.h ?? 1.1, sp = o.spacing ?? 0.42, mat = o.mat || 'bamboo', y = o.y ?? 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / sp));
    for (let k = 0; k < n; k++) {
      const t = k / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      b.cyl(mat, 0.035, h * (0.9 + 0.2 * ((k * 7) % 3) / 2), x, y, z, 5);
    }
    for (const yy of [0.35, h - 0.2]) b.beam(mat, V(x1, y + yy, z1), V(x2, y + yy, z2), 0.05);
  }
}

// 石台阶路、石桌凳等小品
export function stoneTable(b, x, z, y = 0) {
  b.cyl('stone', 0.2, 0.7, x, y, z, 8, 0.28);
  b.cyl('stone', 0.6, 0.1, x, y + 0.7, z, 16);
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.4; b.cyl('stone', 0.2, 0.45, x + Math.sin(a) * 1.0, y, z + Math.cos(a) * 1.0, 10, 0.16); }
}

// 小船：船身 + 篷
export function boat(b, o = {}) {
  const L = o.L ?? 6, W = o.W ?? 1.6;
  const hull = new THREE.CylinderGeometry(W / 2, W / 2, L, 12, 1, false, Math.PI / 2, Math.PI);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = Math.abs(y) / (L / 2);
    p.setX(i, p.getX(i) * (1 - 0.75 * t ** 3));
    p.setZ(i, p.getZ(i) * (1 - 0.6 * t ** 2) * 0.8);
  }
  hull.computeVertexNormals();
  b.add('wood', hull, new THREE.Matrix4().makeRotationZ(Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationY(0)).setPosition(0, 0.35, 0));
  b.box('wood', L * 0.7, 0.08, W * 0.8, 0, 0.3, 0);
  if (o.canopy !== false) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl('wood', 0.04, 1.3, sx * L * 0.15, 0.35, sz * W * 0.32, 5);
    b.at(0, 1.65, 0, 0, () => roof(b, { type: 'xuanshan', a: L * 0.22, b: W * 0.5, H: 0.45, round: true, lift: 0, mat: 'thatch', thick: 0.1, ridgeMat: 'thatch', eaveMat: 'thatch', underMat: 'wood' }));
  }
}
