// 植物：乔木、竹、柳、芭蕉、芦苇、荷、花丛。全部实例化，随时令换色。
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from './materials.js';
import { heightAt, PLACES } from './layout.js';

// 视线通道：这些景点的镜头与主体之间不种乔木
const CLEAR_VIEW = ['aojing', 'longcui', 'tubi', 'hongxiang'];
function inViewCorridor(x, z) {
  for (const id of CLEAR_VIEW) {
    const p = PLACES[id], [az, pitch, dist] = p.view, a = az * Math.PI / 180;
    const h = dist * Math.cos(pitch * Math.PI / 180) + 6;
    const dx = Math.sin(a), dz = Math.cos(a), rx = x - p.x, rz = z - p.z;
    const t = rx * dx + rz * dz, off = Math.abs(rx * dz - rz * dx);
    if (t > 6 && t < h && off < 4 + t * 0.35) return true;
  }
  return false;
}

MAT.foliage.vertexColors = true;
MAT.flower.vertexColors = false;

const REQ = [];
export function plant(type, x, z, s = 1, o = {}) { REQ.push({ type, x, z, s, ...o }); }

let sd = 12345;
const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
export function grove(type, cx, cz, r, n, s = 1, ok = () => true, o = {}) {
  let placed = 0, tries = 0;
  const pts = [];
  const minD = o.minD ?? Math.max(0.6, r / Math.sqrt(n) * 0.7);
  while (placed < n && tries++ < n * 30) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r;
    const x = cx + Math.cos(a) * d * (o.sx ?? 1), z = cz + Math.sin(a) * d * (o.sz ?? 1);
    if (!ok(x, z)) continue;
    if (pts.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < minD * minD)) continue;
    pts.push([x, z]);
    plant(type, x, z, s * (0.8 + rnd() * 0.4), o);
    placed++;
  }
  return pts;
}

// 物种：kind 决定几何；colors 按季节，null 表示落叶
const SP = {
  willow: { kind: 'willow', h: [7, 9.5], c: { spring: 0xc4d77a, summer: 0x86a652, autumn: 0xcdb866, winter: 0x9a8a62 } },
  peach: { kind: 'round', h: [4, 5.2], w: 1.1, c: { spring: 0xf4b9c8, summer: 0x6c9446, autumn: 0xb89a4e, winter: null } },
  apricot: { kind: 'round', h: [4.5, 6], w: 1.05, c: { spring: 0xf7d9d6, summer: 0x6c9446, autumn: 0xc4a24c, winter: null } },
  pear: { kind: 'round', h: [5, 7], w: 0.9, c: { spring: 0xf6f5ec, summer: 0x668e46, autumn: 0xb48c42, winter: null } },
  crabapple: { kind: 'round', h: [5, 6.5], w: 1.0, c: { spring: 0xe86e82, summer: 0x5f8a42, autumn: 0xa88a40, winter: null } },
  plum: { kind: 'round', h: [3.5, 4.8], w: 1.15, c: { spring: 0x86a458, summer: 0x5f8a42, autumn: 0x9c8c4e, winter: 0xd23446 } },
  sophora: { kind: 'round', h: [8, 11], w: 1.0, c: { spring: 0x9fbe6c, summer: 0x5a8240, autumn: 0xcaa84a, winter: null } },
  wutong: { kind: 'round', h: [8, 10.5], w: 0.95, c: { spring: 0x92b464, summer: 0x5c8844, autumn: 0xc99e3e, winter: null } },
  maple: { kind: 'round', h: [6, 8], w: 1.0, c: { spring: 0x8fb462, summer: 0x5f8a44, autumn: 0xc3452c, winter: null } },
  osmanthus: { kind: 'round', h: [4, 5.5], w: 1.0, c: { spring: 0x44703e, summer: 0x3e6a3a, autumn: 0x6a7a3a, winter: 0x3c5e38 } },
  furong: { kind: 'round', h: [2.6, 3.4], w: 1.1, c: { spring: 0x7a9a52, summer: 0x6a9048, autumn: 0xf2a6b8, winter: null } },
  shrub: { kind: 'shrub', h: [1.1, 1.8], w: 1.3, c: { spring: 0x6f9548, summer: 0x557d3c, autumn: 0x8a8a44, winter: 0x5a6a44 } },
  vine: { kind: 'shrub', h: [0.6, 1.1], w: 1.4, c: { spring: 0x5b8a44, summer: 0x4a7a38, autumn: 0x7a7c3c, winter: 0x56663e } },
  pine: { kind: 'pine', h: [8, 12], c: { spring: 0x3f5f3c, summer: 0x3a5a38, autumn: 0x3d5838, winter: 0x3a5236 } },
};

// ---------- 几何 ----------
function limb(a, b, r0, r1, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  g.deleteAttribute('uv');
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function blob(cx, cy, cz, r, seed, sy = 1) {
  let g = new THREE.IcosahedronGeometry(1, 1);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.8 + 0.35 * Math.abs(Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 1.3 + seed));
    p.setXYZ(i, cx + x * r * k, cy + y * r * k * sy, cz + z * r * k);
    const shade = 0.72 + 0.28 * (y * 0.5 + 0.5);
    const v = shade * (0.9 + 0.1 * Math.sin(seed * 7 + i));
    col.push(v, v, v);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function tint(g, v) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(v); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

// 局部可复现随机，不扰动 grove 的布点序列
const lcg = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
// 冠体压暗：下部与内部偏暗，显出层次（cy0 冠底，R 冠半径）
function crownShade(g, cy0, R) {
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const h = (p.getY(i) - cy0) / (1 - cy0), rad = Math.hypot(p.getX(i), p.getZ(i)) / R;
    const k = 0.6 + 0.4 * Math.min(1, Math.max(0, h * 0.75 + rad * 0.45));
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}
// 圆冠乔木：短干、分枝开张，冠宽约为高的 1.1 倍，由多团叶簇拼成
function roundTree() {
  const r = lcg(7);
  const t = [limb(V(0, 0, 0), V(0.03, 0.34, 0.01), 0.04, 0.027, 7)];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r() * 0.5, rr = 0.18 + r() * 0.12, y = 0.48 + r() * 0.12;
    const p1 = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
    t.push(limb(V(0.03, 0.26 + i * 0.015, 0.01), p1, 0.02, 0.011, 5));
    for (const d of [-0.45, 0.45]) {
      const b = a + d, r2 = rr + 0.05 + r() * 0.06;
      t.push(limb(p1, V(Math.cos(b) * r2, y + 0.1 + r() * 0.1, Math.sin(b) * r2), 0.011, 0.004, 4));
    }
  }
  let n = 1;
  const c = [blob(0, 0.6, 0, 0.28, n++, 0.9)];
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + r() * 0.35, rr = 0.27 + r() * 0.09; c.push(blob(Math.cos(a) * rr, 0.5 + r() * 0.15, Math.sin(a) * rr, 0.17 + r() * 0.06, n++, 0.85)); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), rr = 0.1 + r() * 0.08; c.push(blob(Math.cos(a) * rr, 0.8 + r() * 0.08, Math.sin(a) * rr, 0.16 + r() * 0.05, n++)); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.8 + r() * 0.4, rr = 0.42 + r() * 0.06; c.push(blob(Math.cos(a) * rr, 0.44 + r() * 0.22, Math.sin(a) * rr, 0.09 + r() * 0.04, n++)); }
  return [mergeGeometries(t), crownShade(mergeGeometries(c), 0.3, 0.55)];
}
function pineTree() {
  const t = [limb(V(0, 0, 0), V(0.06, 0.45, 0.02), 0.035, 0.026), limb(V(0.06, 0.45, 0.02), V(-0.02, 0.95, 0), 0.026, 0.01)];
  const pads = [[0.16, 0.5, 0.05, 0.2], [-0.14, 0.62, -0.06, 0.2], [0.1, 0.74, -0.1, 0.17], [-0.08, 0.84, 0.08, 0.15], [0.0, 0.96, 0, 0.12]];
  pads.forEach(([x, y, z]) => t.push(limb(V(x * 0.1, y - 0.04, z * 0.1), V(x * 0.8, y, z * 0.8), 0.012, 0.005, 4)));
  const c = pads.map(([x, y, z, r], i) => blob(x, y, z, r, i + 10, 0.36));
  return [mergeGeometries(t), mergeGeometries(c)];
}
// 一条柳丝：窄带，先贴冠面 (y = 0.99 - 1.1ρ²) 自 rho0 外铺到 rho1，再垂到 y1；aDroop 由根到梢 0→1，供风动加大梢部摆幅
function strand(a, rho0, rho1, y1, wid, u0, du, twist, K1 = 3, K2 = 5) {
  const ys = (p) => 1.01 - 1.1 * p * p;
  const pts = [];
  for (let k = 0; k <= K1; k++) { const p = rho0 + (rho1 - rho0) * (k / K1); pts.push([p, ys(p)]); }
  for (let k = 1; k <= K2; k++) { const s = k / K2; pts.push([rho1 + 0.05 * (1 - (1 - s) ** 2), ys(rho1) - (ys(rho1) - y1) * s ** 1.6]); }
  const pos = [], uv = [], dr = [], idx = [], N = pts.length - 1;
  const ca = Math.cos(a), sa = Math.sin(a), sx = -Math.sin(a + twist), sz = Math.cos(a + twist);
  pts.forEach(([rr, y], k) => {
    const s = k / N, hw = wid * (1 - 0.5 * s) / 2;
    for (const side of [-1, 1]) {
      pos.push(ca * rr + sx * hw * side, y, sa * rr + sz * hw * side);
      uv.push(u0 + (side > 0 ? du : 0), 1 - s);
      dr.push(s);
    }
    if (k) { const b = (k - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aDroop', new THREE.Float32BufferAttribute(dr, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// 垂柳：斜干，五根主枝上扬开张，冠内几团暗叶作体量，百余条柳丝铺满冠面后四周垂下
function willowTree() {
  const r = lcg(11);
  const t = [limb(V(0, 0, 0), V(0.07, 0.42, 0.03), 0.045, 0.03, 7)];
  const tips = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + r() * 0.4, rr = 0.2 + r() * 0.1;
    const p = V(0.07 + Math.cos(a) * rr, 0.72 + r() * 0.1, 0.03 + Math.sin(a) * rr);
    t.push(limb(V(0.07, 0.38 + i * 0.012, 0.03), p, 0.02, 0.008, 5));
    tips.push(p);
  }
  let n = 40;
  const c = tips.map((p) => blob(p.x * 0.8, p.y, p.z * 0.8, 0.12 + r() * 0.03, n++, 0.7));
  c.push(blob(0.05, 0.82, 0.02, 0.18, n++, 0.6));
  const crown = crownShade(mergeGeometries(c), 0.6, 0.4);
  crown.attributes.color.array.forEach((v, i, arr) => { arr[i] = v * 0.78; });
  const strips = [];
  for (let i = 0; i < 130; i++) {
    const a = r() * Math.PI * 2, rho1 = 0.28 + r() * 0.16, rho0 = Math.max(0.02, rho1 - 0.12 - r() * 0.14);
    strips.push(strand(a, rho0, rho1, 0.06 + r() * 0.24, 0.07 + r() * 0.03, r() * 0.7, 0.3, (r() - 0.5) * 0.8));
  }
  return [mergeGeometries(t), crown, mergeGeometries(strips)];
}
function shrubGeo() {
  return mergeGeometries([blob(0, 0.45, 0, 0.5, 31, 0.8), blob(0.35, 0.35, 0.1, 0.35, 32, 0.8), blob(-0.3, 0.38, -0.15, 0.36, 33, 0.8)]);
}
function crossCards(w, h, n = 2) {
  const gs = [];
  for (let i = 0; i < n; i++) { const p = new THREE.PlaneGeometry(w, h); p.translate(0, h / 2, 0); p.rotateY((i * Math.PI) / n); gs.push(p); }
  return mergeGeometries(gs);
}
function bananaGeo() {
  const parts = [];
  const stem = new THREE.CylinderGeometry(0.1, 0.14, 1.5, 7); stem.translate(0, 0.75, 0);
  parts.push(stem);
  for (let i = 0; i < 7; i++) {
    const L = 2.2 + (i % 3) * 0.3, p = new THREE.PlaneGeometry(0.85, L, 1, 8);
    p.translate(0, L / 2, 0);
    const pa = p.attributes.position;
    for (let k = 0; k < pa.count; k++) { const t = pa.getY(k) / L; pa.setZ(k, -1.1 * t * t); }
    p.rotateX(-0.45 - (i % 2) * 0.25);
    p.rotateY((i / 7) * Math.PI * 2);
    p.translate(0, 1.35, 0);
    parts.push(p);
  }
  parts.forEach((g) => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); });
  return mergeGeometries(parts);
}
function lotusLeaf() {
  const g = new THREE.CircleGeometry(1, 18);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, 0.14 * r * r - (r < 0.05 ? 0.05 : 0)); }
  g.computeVertexNormals();
  return g;
}
function lotusFlower() {
  const pts = [V(0, 0, 0), V(0.06, 0.03, 0), V(0.15, 0.12, 0), V(0.19, 0.24, 0), V(0.14, 0.3, 0)].map((v) => new THREE.Vector2(v.x, v.y));
  const g = new THREE.LatheGeometry(pts, 7);
  const stem = new THREE.CylinderGeometry(0.012, 0.012, 0.7, 4); stem.translate(0, -0.35, 0);
  stem.deleteAttribute('uv'); g.deleteAttribute('uv');
  return mergeGeometries([g, stem]);
}

// ---------- 组装 ----------
const GROUPS = []; // { meshes, recs, recolor(season) }
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), col = new THREE.Color();

function inst(geo, mat, n, shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.castShadow = shadow; im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
}
const yOf = (r) => r.y ?? heightAt(r.x, r.z);
function jitter(c, r) { const k = 0.92 + ((r.x * 13.7 + r.z * 7.1) % 1 + 1) % 1 * 0.14; return col.setHex(c).multiplyScalar(k); }

export function buildPlants() {
  const root = new THREE.Group(); root.name = 'plants';
  const byKind = (kinds) => REQ.filter((r) => kinds.includes(SP[r.type]?.kind) && !(kinds[0] !== 'shrub' && inViewCorridor(r.x, r.z)));

  // 乔木三类
  for (const [kind, make] of [['round', roundTree], ['pine', pineTree], ['willow', willowTree], ['shrub', null]]) {
    const recs = byKind([kind]);
    if (!recs.length) continue;
    const geos = make ? make() : [null, shrubGeo()];
    const trunk = geos[0] ? inst(geos[0], MAT.bark, recs.length) : null;
    const crown = inst(geos[1], MAT.foliage, recs.length);
    const curtain = geos[2] ? inst(geos[2], MAT.willow, recs.length) : null;
    const base = recs.map((r) => {
      const sp = SP[r.type], hh = (sp.h[0] + (sp.h[1] - sp.h[0]) * (((r.x * 3.3 + r.z * 1.7) % 1 + 1) % 1)) * r.s;
      return { r, sp, hh, w: hh * (sp.w ?? 1), ry: (r.x * 2.1 + r.z * 3.7) % 6.28 };
    });
    base.forEach(({ r, hh, w, ry }, i) => {
      q.setFromEuler(eu.set(0, ry, 0));
      m4.compose(V(r.x, yOf(r) - 0.1, r.z), q, V(w, hh, w));
      trunk?.setMatrixAt(i, m4); curtain?.setMatrixAt(i, m4);
    });
    const recolor = (season) => {
      base.forEach(({ r, sp, hh, w, ry }, i) => {
        const c = sp.c[season];
        q.setFromEuler(eu.set(0, ry, 0));
        const k = c === null ? 0.001 : 1;
        m4.compose(V(r.x, yOf(r) - 0.1, r.z), q, V(w * k, hh * k, w * k));
        crown.setMatrixAt(i, m4);
        crown.setColorAt(i, jitter(c ?? 0x888888, r));
        if (curtain) curtain.setColorAt(i, jitter(c ?? 0x888888, r));
      });
      crown.instanceMatrix.needsUpdate = true;
      crown.instanceColor.needsUpdate = true;
      if (curtain) curtain.instanceColor.needsUpdate = true;
    };
    [trunk, crown, curtain].forEach((m) => m && root.add(m));
    GROUPS.push({ recolor });
  }

  // 竹
  const bam = REQ.filter((r) => r.type === 'bamboo');
  if (bam.length) {
    const culmG = new THREE.CylinderGeometry(0.75, 1, 1, 5, 1); culmG.translate(0, 0.5, 0);
    const culms = inst(culmG, MAT.culm, bam.length, false);
    const leafRecs = [];
    bam.forEach((r, i) => {
      const h = (6 + ((r.x * 5.3 + r.z * 2.9) % 1 + 1) % 1 * 3) * r.s, rad = 0.035 + 0.015 * r.s;
      const tx = Math.sin(r.x * 3.1) * 0.06, tz = Math.cos(r.z * 2.3) * 0.06;
      q.setFromEuler(eu.set(tx, 0, tz));
      m4.compose(V(r.x, yOf(r) - 0.05, r.z), q, V(rad, h, rad));
      culms.setMatrixAt(i, m4);
      for (let k = 0; k < 3; k++) leafRecs.push({ x: r.x + tz * h * (0.55 + k * 0.17) * -1, y: yOf(r) + h * (0.52 + k * 0.17), z: r.z + tx * h * (0.55 + k * 0.17), s: 1.9 + k * 0.1, ry: r.x * 4 + k * 2 });
    });
    const leafG = crossCards(1, 1, 3); leafG.translate(0, -0.45, 0);
    const leaves = inst(leafG, MAT.bambooLeaf, leafRecs.length);
    leafRecs.forEach((l, i) => { q.setFromEuler(eu.set(0, l.ry, 0)); m4.compose(V(l.x, l.y, l.z), q, V(l.s, l.s * 1.1, l.s)); leaves.setMatrixAt(i, m4); });
    root.add(culms, leaves);
    GROUPS.push({ recolor: (s) => { MAT.bambooLeaf.color.setHex(s === 'winter' ? 0xb8c4a8 : s === 'autumn' ? 0xe8e8c8 : 0xffffff); MAT.culm.color.setHex(s === 'winter' ? 0x7c9058 : 0x6f8f4a); } });
  }

  // 芭蕉
  const ban = REQ.filter((r) => r.type === 'banana');
  if (ban.length) {
    const im = inst(bananaGeo(), MAT.banana, ban.length);
    ban.forEach((r, i) => { q.setFromEuler(eu.set(0, r.x * 3 + r.z, 0)); m4.compose(V(r.x, yOf(r), r.z), q, V(r.s, r.s, r.s)); im.setMatrixAt(i, m4); });
    root.add(im);
    GROUPS.push({ recolor: (s) => MAT.banana.color.setHex(s === 'winter' ? 0xb0a070 : s === 'autumn' ? 0xd8dca0 : s === 'spring' ? 0xd8f0b0 : 0xb8dc90) });
  }

  // 芦苇、蓼花
  const reeds = REQ.filter((r) => r.type === 'reed');
  if (reeds.length) {
    const im = inst(crossCards(1.2, 2.3, 2), MAT.reed, reeds.length, false);
    reeds.forEach((r, i) => { q.setFromEuler(eu.set(0, r.x * 7 + r.z * 3, 0)); m4.compose(V(r.x, r.y ?? Math.max(-0.4, heightAt(r.x, r.z)) - 0.1, r.z), q, V(r.s, r.s, r.s)); im.setMatrixAt(i, m4); });
    root.add(im);
    GROUPS.push({ recolor: (s) => MAT.reed.color.setHex({ spring: 0xa8c880, summer: 0x9ab872, autumn: 0xfff4dc, winter: 0xe4dccc }[s]) });
  }

  // 荷
  const lot = REQ.filter((r) => r.type === 'lotus');
  if (lot.length) {
    const leaves = inst(lotusLeaf(), MAT.lotus, lot.length, false);
    const fl = lot.filter((_, i) => i % 5 === 0);
    const flowers = inst(lotusFlower(), MAT.flower, fl.length, false);
    const recolor = (s) => {
      lot.forEach((r, i) => {
        const up = i % 4 === 0, k = { spring: 0.6, summer: 1, autumn: 0.85, winter: 0.001 }[s];
        q.setFromEuler(eu.set(up ? 0.35 : 0.04, r.x * 5 + r.z, 0));
        m4.compose(V(r.x, up ? 0.45 + (i % 3) * 0.2 : 0.06, r.z), q, V(r.s * 0.55 * k, r.s * 0.55 * k, r.s * 0.55 * k));
        leaves.setMatrixAt(i, m4);
        leaves.setColorAt(i, jitter({ spring: 0x8cb86a, summer: 0x4f8a4a, autumn: 0x8c8a4c, winter: 0x6a5a40 }[s], r));
      });
      fl.forEach((r, i) => {
        const k = s === 'summer' ? 1 : 0.001;
        m4.compose(V(r.x + 0.3, 0.75, r.z + 0.2), q.identity(), V(k, k, k));
        flowers.setMatrixAt(i, m4);
        flowers.setColorAt(i, col.setHex(i % 3 ? 0xf2a8bc : 0xfbe4ea));
      });
      leaves.instanceMatrix.needsUpdate = flowers.instanceMatrix.needsUpdate = true;
      leaves.instanceColor.needsUpdate = flowers.instanceColor.needsUpdate = true;
    };
    root.add(leaves, flowers);
    GROUPS.push({ recolor });
  }

  // 花丛：芍药、菊、杂花
  const fls = REQ.filter((r) => ['flowers', 'peony', 'mum', 'liao'].includes(r.type));
  if (fls.length) {
    const g = new THREE.IcosahedronGeometry(0.14, 0);
    const im = inst(g, MAT.flower, fls.length, false);
    const pal = {
      flowers: { spring: [0xf6c6d0, 0xfdf3f0, 0xe89ab0], summer: [0xe86a88, 0xf2b0c0, 0xfff0f0], autumn: [0xf0c848, 0xfaf0dc, 0xb87ac8], winter: null },
      peony: { spring: [0xe85078, 0xf6a8c0, 0xfff0f4], summer: [0xe06a8a, 0xf0b0c4, 0xffffff], autumn: null, winter: null },
      mum: { spring: null, summer: null, autumn: [0xf2c43a, 0xfbf2dc, 0xd88a3a, 0xc080d0], winter: null },
      liao: { spring: null, summer: [0xe87c9a, 0xf0a0b8], autumn: [0xd8607e, 0xe88aa4], winter: null },
    };
    const recolor = (s) => {
      fls.forEach((r, i) => {
        const p = pal[r.type][s];
        const k = p ? r.s : 0.001;
        m4.compose(V(r.x, (r.y ?? heightAt(r.x, r.z)) + 0.35 + (i % 4) * 0.08, r.z), q.identity(), V(k, k * (r.type === 'liao' ? 2 : 1), k));
        im.setMatrixAt(i, m4);
        im.setColorAt(i, col.setHex(p ? p[i % p.length] : 0));
      });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    };
    root.add(im);
    GROUPS.push({ recolor });
  }
  return root;
}

export function setPlantSeason(season) { GROUPS.forEach((g) => g.recolor(season)); }
export { SP };
