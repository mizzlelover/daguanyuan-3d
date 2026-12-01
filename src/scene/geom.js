// 几何构建：按材质合并的 Builder，以及中式曲面屋顶生成器。
import * as THREE from 'three';
import { MAT } from './materials.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();

// 这些材质用世界坐标盒式投影重算 UV，贴图不随构件尺寸拉伸
const WORLD_UV = { plaster: 1 / 3, mud: 1 / 3, temple: 1 / 3, stone: 1 / 2.5, stoneGrey: 1 / 2.5, tiger: 1 / 2.2, paving: 1 / 2.6,
  floorWood: 1 / 2.4, floorBrick: 1 / 1.7, paperWall: 1 / 2.4, crop: 1 / 3.2, road: 1 / 5 };
const NO_SHADOW = new Set(['paving', 'plaque', 'lattice']);

export class Builder {
  constructor() {
    this.buckets = new Map();
    this.stack = [new THREE.Matrix4()];
  }
  get m() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s));
    this.stack.push(this.m.clone().multiply(m));
    return this;
  }
  pop() { this.stack.pop(); return this; }
  // 在局部坐标系里执行 fn
  at(x, y, z, ry, fn) { this.push(x, y, z, ry); fn(); this.pop(); }
  add(key, geom, local) {
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push([geom, local ? this.m.clone().multiply(local) : this.m.clone()]);
  }
  // y 为底面
  box(key, w, h, d, x = 0, y = 0, z = 0, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    this.add(key, g, new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(1, 1, 1)));
  }
  cyl(key, r, h, x = 0, y = 0, z = 0, seg = 8, r2 = r) {
    const g = new THREE.CylinderGeometry(r2, r, h, seg, 1, false);
    this.add(key, g, new THREE.Matrix4().makeTranslation(x, y + h / 2, z));
  }
  // 两点之间的方杆（用于斜撑、栏杆等）
  beam(key, a, b, w, h = w) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const g = new THREE.BoxGeometry(w, h, len);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize());
    this.add(key, g, new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  }
  // 自定义三角网：pos 为扁平数组，idx 可选
  mesh(key, pos, idx, uv) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (idx) g.setIndex(idx);
    g.computeVertexNormals();
    this.add(key, g);
    return g;
  }

  build() {
    const group = new THREE.Group();
    for (const [key, list] of this.buckets) {
      let n = 0;
      for (const [g] of list) n += g.index ? g.index.count : g.attributes.position.count;
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2);
      let o = 0;
      const wuv = WORLD_UV[key];
      for (const [g, m] of list) {
        const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ix = g.index;
        _m3.getNormalMatrix(m);
        const cnt = ix ? ix.count : pa.count;
        for (let k = 0; k < cnt; k++, o++) {
          const i = ix ? ix.getX(k) : k;
          _v.fromBufferAttribute(pa, i).applyMatrix4(m);
          if (na) _n.fromBufferAttribute(na, i).applyMatrix3(_m3).normalize(); else _n.set(0, 1, 0);
          P[o * 3] = _v.x; P[o * 3 + 1] = _v.y; P[o * 3 + 2] = _v.z;
          N[o * 3] = _n.x; N[o * 3 + 1] = _n.y; N[o * 3 + 2] = _n.z;
          if (wuv) {
            const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
            const [u, v] = ay >= ax && ay >= az ? [_v.x, _v.z] : ax >= az ? [_v.z, _v.y] : [_v.x, _v.y];
            T[o * 2] = u * wuv; T[o * 2 + 1] = v * wuv;
          } else if (ua) { T[o * 2] = ua.getX(i); T[o * 2 + 1] = ua.getY(i); }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(T, 2));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, MAT[key]);
      mesh.name = key;
      mesh.castShadow = !NO_SHADOW.has(key);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

// 矩形截面的脊，沿折线挤出
export function tube(b, key, pts, w, h) {
  const pos = [], idx = [];
  const side = new THREE.Vector3(), up = new THREE.Vector3(), t = new THREE.Vector3();
  pts.forEach((p, i) => {
    t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
    side.crossVectors(t, UP);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    up.crossVectors(side, t).normalize();
    const c = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    for (const [sx, sy] of c) pos.push(p.x + side.x * sx + up.x * sy, p.y + side.y * sx + up.y * sy, p.z + side.z * sx + up.z * sy);
  });
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, bb = i * 4 + ((k + 1) % 4), c = a + 4, d = bb + 4;
      idx.push(a, c, bb, bb, c, d);
    }
  }
  const last = (pts.length - 1) * 4;
  idx.push(0, 1, 2, 0, 2, 3, last, last + 2, last + 1, last, last + 3, last + 2);
  b.mesh(key, pos, idx);
}

// 竖直条带（檐口、博风板）：pts 沿顶边，向下 h
function strip(b, key, pts, h, center) {
  const pos = [], idx = [];
  pts.forEach((p) => pos.push(p.x, p.y, p.z, p.x, p.y - h, p.z));
  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2, bb = a + 1, c = a + 2, d = a + 3;
    const e1 = new THREE.Vector3().subVectors(pts[i + 1], pts[i]);
    const nrm = new THREE.Vector3(e1.z, 0, -e1.x);
    const mid = new THREE.Vector3().addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5).sub(center);
    if (nrm.dot(mid) < 0) idx.push(a, c, bb, bb, c, d); else idx.push(a, bb, c, bb, d, c);
  }
  b.mesh(key, pos, idx);
}

// 屋面凹曲线（举折）；round 为卷棚
// 檐口约 20°，近脊约 55°
const gSharp = (s) => 0.42 * s + 0.58 * Math.pow(s, 2.3);
const SC = 0.78, CR = (0.42 + 0.58 * 2.3) / (2 * (1 - SC)), GR1 = 1 - CR * (1 - SC) ** 2;
const gRound = (s) => (gSharp(s) - (s > SC ? CR * (s - SC) ** 2 : 0)) / GR1;
export const roofProfile = (s, round) => (round ? gRound(s) : gSharp(s));
const cosSpace = (i, n) => 0.5 - 0.5 * Math.cos((Math.PI * i) / n);

// 起翘与出翘：只依赖平面位置，保证相邻坡面在戗脊处严丝合缝
function cornerField(corners, a, b) {
  const Ls = Math.max(1.0, 0.3 * Math.min(a, b) + 0.6), Lb = 0.65 * Math.max(a, b);
  return (x, z) => {
    let up = 0, broad = 0, fx = 0, fz = 0;
    for (const [cx, cz, dx, dz] of corners) {
      const d2 = (x - cx) ** 2 + (z - cz) ** 2;
      const k = Math.exp(-d2 / (Ls * Ls));
      up += k; fx += dx * k; fz += dz * k;
      broad += Math.exp(-d2 / (Lb * Lb));
    }
    return [up + 0.3 * Math.min(broad, 1), fx, fz];
  };
}

/**
 * 屋顶。局部坐标：屋檐口平面 y=0，面阔沿 x，进深沿 z。
 * o.type: wudian 庑殿 | xieshan 歇山 | xuanshan 悬山 | yingshan 硬山 | cuanjian 攒尖
 * o.a / o.b: 檐口平面半宽 / 半深（含出檐）；o.R, o.n: 攒尖外接圆半径与边数
 * o.H: 举高；o.round: 卷棚；o.lift / o.flare: 起翘 / 出翘；o.sMax: 截取下段（腰檐）
 * o.wallX / o.wallZ: 硬山、悬山的山墙位置（半宽、半深）
 */
export function roof(b, o) {
  const RM = o.ridgeMat || 'ridge', UM = o.underMat || 'under', EM = o.eaveMat || 'eave';
  const type = o.type, H = o.H, key = o.mat || 'tile', thick = o.thick ?? 0.22;
  const g = o.round ? gRound : gSharp;
  const lift = o.lift ?? (type === 'xuanshan' || type === 'yingshan' ? 0 : 0.5);
  const flare = o.flare ?? lift * 0.5;
  const sMax = o.sMax ?? 1;
  const TS = 1.3;
  const faces = [];

  if (type === 'cuanjian') {
    const n = o.n || 4, R = o.R;
    const V = [];
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + (n === 4 ? Math.PI / 4 : n === 6 || n === 8 ? Math.PI / n : 0);
      V.push([Math.sin(ang) * R, Math.cos(ang) * R]);
    }
    const field = cornerField(V.map(([x, z]) => [x, z, x / R, z / R]), R * 0.8, R * 0.8);
    for (let i = 0; i < n; i++) {
      const A = V[i], B = V[(i + 1) % n];
      const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, ml = Math.hypot(mx, mz);
      const ex = B[0] - A[0], ez = B[1] - A[1], el = Math.hypot(ex, ez);
      faces.push({
        nr: 14, ns: 10, sTop: 1, lateral: [true, false],
        fn: (r, s) => {
          const px = (A[0] + ex * r) * (1 - s), pz = (A[1] + ez * r) * (1 - s);
          const [up, fx, fz] = field(px, pz);
          return [px + flare * fx, H * g(s) + lift * up, pz + flare * fz];
        },
        uv: (r, s) => [((r - 0.5) * el * (1 - s)) / TS, (s * ml * 1.25) / TS],
        center: [0, 0],
      });
    }
  } else {
    const a = o.a, bb = o.b;
    const gable = type === 'xuanshan' || type === 'yingshan';
    const d = type === 'wudian' ? bb : type === 'xieshan' ? (o.d ?? 0.45) * bb : 0;
    const ov = type === 'xieshan' ? Math.min(0.45, d * 0.35) : 0;
    const xg = a - d;
    const corners = gable ? [] : [[a, bb, 0.7, 0.7], [-a, bb, -0.7, 0.7], [a, -bb, 0.7, -0.7], [-a, -bb, -0.7, -0.7]];
    const field = gable ? () => [0, 0, 0] : cornerField(corners, a, bb);
    const halfX = (t) => (gable ? a : type === 'wudian' ? a - t : Math.max(a - t, xg + ov));
    for (const sgn of [1, -1]) {
      faces.push({
        nr: Math.max(10, Math.round(a * 2.2)), ns: 12, sTop: 1, lateral: [true, true],
        fn: (r, s) => {
          const t = s * bb, hx = halfX(t);
          const px = -hx + 2 * hx * r, pz = sgn * (bb - t);
          const [up, fx, fz] = field(px, pz);
          return [px + flare * fx, H * g(s) + lift * up, pz + flare * fz];
        },
        uv: (r, s) => { const t = s * bb, hx = halfX(t); return [(-hx + 2 * hx * r) / TS, (t * 1.3) / TS]; },
        center: [0, 0], sgn,
      });
    }
    if (!gable) {
      for (const sgn of [1, -1]) {
        faces.push({
          nr: Math.max(8, Math.round(bb * 2.2)), ns: Math.max(4, Math.round(12 * d / bb)), sTop: d / bb, lateral: [false, false],
          fn: (r, s) => {
            const t = s * bb, hz = bb - t;
            const px = sgn * (a - t), pz = hz - 2 * hz * r;
            const [up, fx, fz] = field(px, pz);
            return [px + flare * fx, H * g(s) + lift * up, pz + flare * fz];
          },
          uv: (r, s) => { const t = s * bb, hz = bb - t; return [(hz - 2 * hz * r) / TS, (t * 1.3) / TS]; },
          center: [0, 0],
        });
      }
    }
    // 山花 / 山墙
    if (type === 'xieshan' && sMax >= 1) {
      for (const sx of [1, -1]) {
        const pos = [], idx = [];
        const y0 = H * g(d / bb), N = 10;
        pos.push(sx * xg, y0, 0);
        for (let i = 0; i <= N; i++) {
          const s = d / bb + (1 - d / bb) * (i / N);
          pos.push(sx * xg, H * g(s) - thick * 0.5, bb - s * bb);
        }
        for (let i = N; i >= 0; i--) {
          const s = d / bb + (1 - d / bb) * (i / N);
          pos.push(sx * xg, H * g(s) - thick * 0.5, -(bb - s * bb));
        }
        pos[4] = y0; pos[pos.length - 2] = y0;
        const m = (pos.length / 3) - 1;
        for (let i = 1; i < m; i++) sx > 0 ? idx.push(0, i + 1, i) : idx.push(0, i, i + 1);
        b.mesh(o.gableMat || 'wood', pos, idx);
        // 博脊
        tube(b, RM, [new THREE.Vector3(sx * xg, y0, bb - d), new THREE.Vector3(sx * xg, y0, -(bb - d))], 0.16, 0.2);
      }
    }
    if (gable && o.wallZ && sMax >= 1) {
      for (const sx of [1, -1]) {
        const zw = o.wallZ, N = 10, y0 = o.wallY0 ?? -0.3, idx = [];
        const pos = [sx * o.wallX, y0, 0, sx * o.wallX, y0, zw];
        const s0 = 1 - zw / bb;
        for (let i = 0; i <= N; i++) { const s = s0 + (1 - s0) * (i / N); pos.push(sx * o.wallX, H * g(s) - thick, bb - s * bb); }
        for (let i = N; i >= 0; i--) { const s = s0 + (1 - s0) * (i / N); pos.push(sx * o.wallX, H * g(s) - thick, -(bb - s * bb)); }
        pos.push(sx * o.wallX, y0, -zw);
        const m = (pos.length / 3) - 1;
        for (let i = 1; i < m; i++) sx > 0 ? idx.push(0, i + 1, i) : idx.push(0, i, i + 1);
        b.mesh(o.gableMat || 'plaster', pos, idx);
      }
    }
    // 正脊与吻兽
    if (!o.round && sMax >= 1 && halfX(bb) > 0.3) {
      const hx = halfX(bb);
      const rw = Math.min(0.26, Math.max(0.12, 0.04 * a)), rh = rw * 1.5;
      b.box(RM, 2 * hx, rh, rw, 0, H - 0.04, 0);
      // 吻兽：脊端上卷
      const k = Math.min(1.2, 0.35 + 0.1 * a);
      for (const sx of [1, -1]) {
        const P = (dx, dy) => new THREE.Vector3(sx * (hx + dx), H + dy, 0);
        tube(b, RM, [P(-0.3 * k, 0), P(0.02, 0.1 * k), P(0.05, 0.55 * k), P(-0.18 * k, 0.8 * k), P(-0.36 * k, 0.66 * k)], rw * 1.15, rw * 0.9);
      }
    }
  }

  // 生成各坡面：瓦面、望板（底面）、檐口、博风板、戗脊
  const V3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);
  const rw = Math.min(0.15, Math.max(0.08, 0.025 * (o.a || o.R)));
  faces.forEach((f) => {
    const sTop = Math.min(f.sTop, sMax), ns = Math.max(3, Math.round(f.ns * sTop / f.sTop));
    const pos = [], upos = [], uv = [], idx = [];
    for (let j = 0; j <= ns; j++) {
      const s = sTop * (j / ns);
      for (let i = 0; i <= f.nr; i++) {
        const r = cosSpace(i, f.nr), p = f.fn(r, s), t = f.uv(r, s);
        pos.push(p[0], p[1], p[2]); upos.push(p[0], p[1] - thick, p[2]); uv.push(t[0], t[1]);
      }
    }
    const W = f.nr + 1;
    for (let j = 0; j < ns; j++) for (let i = 0; i < f.nr; i++) {
      const a0 = j * W + i, a1 = a0 + 1, b0 = a0 + W, b1 = b0 + 1;
      idx.push(a0, b0, a1, a1, b0, b1);
    }
    // 保证瓦面法线朝上
    const p0 = V3(pos.slice(idx[0] * 3, idx[0] * 3 + 3)), p1 = V3(pos.slice(idx[1] * 3, idx[1] * 3 + 3)), p2 = V3(pos.slice(idx[2] * 3, idx[2] * 3 + 3));
    const nrm = new THREE.Vector3().crossVectors(p1.clone().sub(p0), p2.clone().sub(p0));
    if (nrm.y < 0) for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
    b.mesh(key, pos, idx, uv);
    const uidx = idx.slice();
    for (let k = 0; k < uidx.length; k += 3) [uidx[k + 1], uidx[k + 2]] = [uidx[k + 2], uidx[k + 1]];
    b.mesh(UM, upos, uidx);
    const c = new THREE.Vector3(f.center[0], 0, f.center[1]);
    // 檐口
    const eave = [];
    for (let i = 0; i <= f.nr; i++) eave.push(V3(f.fn(cosSpace(i, f.nr), 0)));
    strip(b, EM, eave, thick + 0.06, c);
    // 两侧：戗脊或博风
    f.lateral.forEach((isRidge, side) => {
      if (!isRidge) return;
      const r = side ? 1 : 0, line = [];
      for (let j = 0; j <= ns; j++) line.push(V3(f.fn(r, sTop * (j / ns))));
      if (type === 'xuanshan' || type === 'yingshan') strip(b, type === 'yingshan' ? 'stoneGrey' : 'wood', line, 0.45, new THREE.Vector3(0, 0, 0));
      if (type === 'xieshan') {
        // 歇山：戗脊以上为垂脊，外侧加博风板
        const k0 = line.findIndex((p) => Math.abs(Math.abs(p.x) - Math.abs(line[line.length - 1].x)) < 0.02);
        if (k0 > 0) strip(b, 'wood', line.slice(k0 - 0), 0.42, new THREE.Vector3(0, 0, 0));
      }
      if (f.sgn === -1 && type !== 'cuanjian' && o.round && sMax >= 1) return; // 卷棚：前坡已跨过脊
      let ridge = line.map((p) => p.clone());
      if (o.round && sMax >= 1 && type !== 'cuanjian') {
        // 卷棚垂脊跨过屋顶，连到后坡
        const back = faces.find((ff) => ff.sgn === -1);
        for (let j = ns - 1; j >= 0; j--) ridge.push(V3(back.fn(r, sTop * (j / ns))));
      }
      // 翼角：戗脊末端外挑上卷
      const curl = (e) => {
        const dir = new THREE.Vector3(e.x - c.x, 0, e.z - c.z).normalize(), L = 0.3 + lift * 0.45;
        return [e.clone().addScaledVector(dir, L).add(new THREE.Vector3(0, lift * 0.55, 0)), e.clone().addScaledVector(dir, L * 0.5).add(new THREE.Vector3(0, lift * 0.18, 0))];
      };
      if (lift > 0.05) {
        ridge = [...curl(ridge[0]), ...ridge];
        if (o.round && type !== 'cuanjian' && sMax >= 1) ridge.push(...curl(ridge[ridge.length - 1]).reverse());
      }
      tube(b, RM, ridge, rw, rw * 1.1);
    });
  });

  // 攒尖宝顶
  if (type === 'cuanjian' && sMax >= 1) {
    const s = Math.max(0.6, (o.R || 3) * 0.16);
    b.cyl(RM, 0.28 * s, 0.35 * s, 0, H - 0.1, 0, 10, 0.2 * s);
    const sp = new THREE.SphereGeometry(0.34 * s, 12, 8);
    b.add(RM, sp, new THREE.Matrix4().makeTranslation(0, H + 0.5 * s, 0));
    b.cyl(RM, 0.08 * s, 0.5 * s, 0, H + 0.75 * s, 0, 8, 0.02 * s);
  }
}
