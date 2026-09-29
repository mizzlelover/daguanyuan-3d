// 地形、园路、菜畦
import * as THREE from 'three';
import { GARDEN, PATHS, heightAt, waterDist, noise, LAND } from './layout.js';
import { MAT } from './materials.js';

const C = (hex) => new THREE.Color(hex);
const GRASS = [C(0x6f9a52), C(0x5d8646), C(0x86a85e)];
const EARTH = C(0x8a7458), SHORE = C(0x6a634e), BED = C(0x3e5448), HILL = C(0x557442), OUTSIDE = C(0x8e9c72);

export function buildTerrain() {
  const X0 = -300, X1 = 300, Z0 = -330, Z1 = 330, STEP = 2;
  const nx = (X1 - X0) / STEP, nz = (Z1 - Z0) / STEP;
  const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const col = new Float32Array(pos.count * 3), grass = new Float32Array(pos.count);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const inside = x > GARDEN.x0 && x < GARDEN.x1 && z > GARDEN.z0 && z < GARDEN.z1;
    let y = heightAt(x, z);
    if (!inside) {
      // 园外：平缓田野，远处缓升
      const d = Math.max(0, Math.max(GARDEN.x0 - x, x - GARDEN.x1, GARDEN.z0 - z, z - GARDEN.z1));
      y = Math.max(y, LAND) + Math.min(d, 60) * 0.02 + noise(x * 0.02, z * 0.02) * 2 * Math.min(1, d / 40);
    }
    pos.setY(i, y);
    uv.setXY(i, x / 6, z / 6);
    const n = noise(x * 0.05, z * 0.05), n2 = noise(x * 0.3 + 7, z * 0.3), n3 = noise(x * 0.012 + 3, z * 0.012);
    c.copy(GRASS[0]).lerp(GRASS[1], n).lerp(GRASS[2], n2 * 0.5).multiplyScalar(0.86 + n3 * 0.26);
    let g = 1;
    const wd = inside ? waterDist(x, z) : 99;
    if (wd < 0.5) { c.copy(BED).lerp(SHORE, Math.max(0, (wd + 3) / 3.5)); g = 0; }
    else if (wd < 3) { c.lerp(SHORE, 1 - wd / 3); g = wd / 3; }
    if (y > LAND + 2.5) c.lerp(HILL, Math.min(1, (y - LAND - 2.5) / 8) * 0.6);
    if (!inside) { c.lerp(OUTSIDE, 0.55); }
    if (n2 > 0.82 && wd > 3) { c.lerp(EARTH, 0.35); g = 0.6; }
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; grass[i] = g;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aGrass', new THREE.BufferAttribute(grass, 1));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, MAT.terrain);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

// 园路：沿折线铺花街
export function buildPaths(extra = []) {
  const pos = [], uv = [], idx = [], W = 1.9, S = 1.0;
  for (const line of [...PATHS, ...extra]) {
    const pts = [];
    for (let i = 0; i < line.length - 1; i++) {
      const [x1, z1] = line[i], [x2, z2] = line[i + 1], L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.ceil(L / S));
      for (let k = 0; k < n; k++) pts.push([x1 + ((x2 - x1) * k) / n, z1 + ((z2 - z1) * k) / n]);
    }
    pts.push(line[line.length - 1]);
    let dist = 0;
    const base = pos.length / 3;
    pts.forEach(([x, z], i) => {
      const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
      let tx = bx - ax, tz = bz - az; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      if (i > 0) dist += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      for (const s of [-1, 1]) {
        const px = x - tz * s * W / 2, pz = z + tx * s * W / 2;
        pos.push(px, Math.max(heightAt(px, pz), 0.05) + 0.05, pz);
        uv.push((s * W) / 2 / 2.6, dist / 2.6);
      }
      if (i < pts.length - 1) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, MAT.paving);
  m.receiveShadow = true;
  return m;
}

// 稻香村菜畦：条状田垄，随季节换色
const FIELD = { x0: -138, x1: -102, z0: 62, z1: 86 };
const FIELD_COLORS = {
  spring: [0xd8c24a, 0x7e9a4a, 0x6b5a40, 0xa9b85a],
  summer: [0x5f8a3a, 0x749a44, 0x6b5a40, 0x87a54c],
  autumn: [0xc49a4a, 0xa98a44, 0x6b5a40, 0xb8a060],
  winter: [0x7a6a52, 0x6f604a, 0x6b5a40, 0x857560],
};
export function buildField() {
  const nx = 36, nz = 48;
  const geo = new THREE.PlaneGeometry(FIELD.x1 - FIELD.x0, FIELD.z1 - FIELD.z0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((FIELD.x0 + FIELD.x1) / 2, 0, (FIELD.z0 + FIELD.z1) / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const stripe = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const row = Math.floor((z - FIELD.z0) / 2);
    const ridge = Math.abs(((z - FIELD.z0) % 2) - 1) < 0.25;
    stripe[i] = ridge ? 2 : row % 3 === 0 ? 0 : row % 3 === 1 ? 1 : 3;
    pos.setY(i, heightAt(x, z) + (ridge ? 0.02 : 0.14));
    uv.setXY(i, x / 5, z / 5);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, MAT.field);
  mesh.receiveShadow = true;
  mesh.userData.setSeason = (season) => {
    const cols = FIELD_COLORS[season].map((h) => new THREE.Color(h));
    const ca = geo.attributes.color;
    for (let i = 0; i < pos.count; i++) { const c = cols[stripe[i]]; ca.setXYZ(i, c.r, c.g, c.b); }
    ca.needsUpdate = true;
  };
  mesh.userData.setSeason('spring');
  return mesh;
}
export { FIELD };
