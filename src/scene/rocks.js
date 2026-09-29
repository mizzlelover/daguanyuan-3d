// 山石：黄石、湖石（太湖石）若干变体，实例化摆放
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from './materials.js';
import { heightAt } from './layout.js';

function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vn3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => h3(ix + dx, iy + dy, iz + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
function fbm(x, y, z, o = 4) { let a = 0, s = 1, n = 0; for (let i = 0; i < o; i++) { a += vn3(x * s, y * s, z * s) / s; n += 1 / s; s *= 2.1; } return a / n; }

function rockGeo(seed, taihu) {
  let g = new THREE.IcosahedronGeometry(1, taihu ? 4 : 3);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const o = seed * 13.1;
    if (taihu) {
      // 瘦、漏、透、皱：细腰、扭转、深凹
      const y = v.y, tw = y * 0.9;
      const x = v.x * Math.cos(tw) - v.z * Math.sin(tw), z = v.x * Math.sin(tw) + v.z * Math.cos(tw);
      v.set(x, y, z);
      const waist = 0.55 + 0.45 * Math.abs(Math.sin(y * 2.2 + seed));
      v.x *= waist; v.z *= waist;
      const n = fbm(v.x * 1.6 + o, v.y * 1.6, v.z * 1.6 + o, 4);
      const pit = Math.pow(Math.max(0, fbm(v.x * 3 + o, v.y * 3, v.z * 3, 2) - 0.52) * 3.2, 1.5);
      v.multiplyScalar(0.72 + n * 0.62 - pit * 0.55);
    } else {
      const n = fbm(v.x * 1.3 + o, v.y * 1.3 + o, v.z * 1.3, 4);
      v.multiplyScalar(0.7 + n * 0.6);
      v.y *= 0.72;
      if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.3;
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const VARIANTS = [
  () => rockGeo(1, false), () => rockGeo(2, false), () => rockGeo(3, false), () => rockGeo(4, false),
  () => rockGeo(5, true), () => rockGeo(6, true),
];
const LIST = VARIANTS.map(() => []);

// kind: 'huang' 黄石（低矮块石） | 'hu' 湖石（竖立多孔）
export function rock(x, z, size = 1, kind = 'huang', o = {}) {
  const variant = kind === 'hu' ? 4 + ((x * 7 + z * 3) & 1) : Math.abs(Math.round(x * 3 + z * 5)) % 4;
  const y = o.y ?? heightAt(x, z);
  const sy = o.tall ?? (kind === 'hu' ? 1.8 : 1);
  LIST[variant].push({ x, y: y + (o.lift ?? (kind === 'hu' ? size * sy * 0.8 : size * 0.12)), z, s: size, sy, sx: o.sx ?? 1, sz: o.sz ?? 1, ry: o.ry ?? (x * 1.7 + z) % 6.28, tilt: o.tilt ?? 0 });
}

// 假山：一簇石头
export function rockery(cx, cz, r, n, size = [0.8, 2.2], kind = 'huang', seed = 1) {
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r;
    const sz = size[0] + (size[1] - size[0]) * rnd() * (1 - 0.4 * d / r);
    rock(cx + Math.cos(a) * d, cz + Math.sin(a) * d, sz, kind === 'mix' ? (rnd() < 0.35 ? 'hu' : 'huang') : kind);
  }
}

export function buildRocks() {
  const group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  VARIANTS.forEach((make, i) => {
    const list = LIST[i];
    if (!list.length) return;
    const geo = make();
    const im = new THREE.InstancedMesh(geo, MAT.rock, list.length);
    list.forEach((r, k) => {
      e.set(r.tilt, r.ry, r.tilt * 0.5);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(r.x, r.y, r.z), q, new THREE.Vector3(r.s * r.sx, r.s * r.sy, r.s * r.sz));
      im.setMatrixAt(k, m);
    });
    im.castShadow = true; im.receiveShadow = true;
    im.computeBoundingSphere();
    group.add(im);
  });
  group.name = 'rocks';
  return group;
}
