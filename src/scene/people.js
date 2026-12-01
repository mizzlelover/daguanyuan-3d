// 园中人物：程序化形貌、寻路、作息与名签。
// 人物沿园路行走；昼/昏/夜各有去处，季节可覆写。丫鬟、小厮随主子行动。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PEOPLE, SPOTS, NAV_EXTRA, ACT_CN } from '../data/people.js';
import { SITES } from '../data/sites.js';
import { PATHS, LAND, heightAt, waterDist, groundAt } from './layout.js';
import { MAT, sprites } from './materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const siteName = (id) => SITES.find((s) => s.id === id)?.name || '园中';
const hash01 = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

// ---------- 行走高度：地面、水面平桥、沁芳亭石桥 ----------
function onQinBridge(x, z) { return Math.abs(z - 76) < 1.6 && Math.abs(x - 4) < 9.4; }
export function walkY(x, z) {
  let y = Math.max(heightAt(x, z), LAND);
  if (waterDist(x, z) < 0.5) y = Math.max(y, LAND + 0.08);
  if (onQinBridge(x, z)) {
    // 与 sites3d 中 archBridge：L 17.5、rise 1.3、flat 2.6、桥面标高 0.05
    const u = Math.min(1, Math.max(0, Math.abs(x - 4) - 2.6) / 6.15);
    y = Math.max(y, groundAt('qinfangting') + 0.05 + 1.3 * (1 - u * u));
  }
  return y;
}
const walkable = (x, z) => waterDist(x, z) > 0.25 || onQinBridge(x, z);

// ---------- 寻路图 ----------
function buildNav() {
  const nodes = [];
  const key = new Map();
  const at = (x, z) => {
    const k = `${Math.round(x * 2)},${Math.round(z * 2)}`;
    if (key.has(k)) return key.get(k);
    const i = nodes.length;
    nodes.push({ x, z, adj: [] });
    key.set(k, i);
    return i;
  };
  const link = (a, b) => {
    if (a === b) return;
    const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
    if (nodes[a].adj.some((e) => e.to === b)) return;
    nodes[a].adj.push({ to: b, d });
    nodes[b].adj.push({ to: a, d });
  };
  for (const line of [...PATHS, ...NAV_EXTRA]) {
    let prev = -1;
    for (let i = 0; i < line.length - 1; i++) {
      const [x1, z1] = line[i], [x2, z2] = line[i + 1];
      const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.ceil(L / 6));
      for (let k = 0; k <= n; k++) {
        if (i > 0 && k === 0) continue;
        const id = at(x1 + ((x2 - x1) * k) / n, z1 + ((z2 - z1) * k) / n);
        if (prev >= 0) link(prev, id);
        prev = id;
      }
    }
  }
  const spot = {};
  for (const [id, [x, z]] of Object.entries(SPOTS)) spot[id] = at(x, z);
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    if (Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z) < 4.2) link(i, j);
  }
  for (const [id, si] of Object.entries(spot)) {
    const near = nodes.map((nd, i) => ({ i, d: Math.hypot(nd.x - nodes[si].x, nd.z - nodes[si].z) }))
      .filter((e) => e.i !== si && e.d < 45).sort((a, b) => a.d - b.d).slice(0, 3);
    for (const e of near) link(si, e.i);
  }
  return { nodes, spot };
}

// ---------- 程序化人物 ----------
function placeGeo(g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
  g.applyMatrix4(m);
  return g;
}
function paint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function figureGeometry(p) {
  const parts = [];
  const add = (g, hex, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
    parts.push(paint(placeGeo(g, x, y, z, rx, ry, rz, sx, sy, sz), hex));
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (r1, r2, h, s = 8) => new THREE.CylinderGeometry(r1, r2, h, s);
  const sph = (r, ws = 10, hs = 8) => new THREE.SphereGeometry(r, ws, hs);
  const robe = p.robe, trim = p.trim ?? 0xd8c7a0, sash = p.sash ?? trim;
  const skin = p.skin ?? 0xefd3b5, hair = p.hair ?? 0x241c18;
  const shoe = 0x2a2420, dark = 0x2b211c, gold = 0xc9a45a;

  for (const sx of [-1, 1]) add(box(0.13, 0.055, 0.23), shoe, sx * 0.085, 0.03, 0.05);
  add(cyl(0.17, 0.30, 0.78, 10), robe, 0, 0.45, 0);
  add(cyl(0.305, 0.312, 0.06, 10), trim, 0, 0.08, 0);
  add(cyl(0.20, 0.18, 0.36, 10), robe, 0, 1.02, 0);
  for (const sx of [-1, 1]) add(box(0.055, 0.34, 0.02), trim, sx * 0.055, 1.06, 0.176, 0, 0, sx * 0.36);
  add(cyl(0.075, 0.09, 0.05, 8), trim, 0, 1.20, 0);
  add(cyl(0.19, 0.19, 0.10, 10), sash, 0, 0.86, 0);
  add(box(0.055, 0.40, 0.018), sash, 0.05, 0.64, 0.195, 0, 0, 0.05);
  add(box(0.035, 0.34, 0.016), trim, -0.04, 0.67, 0.20, 0, 0, -0.04);
  for (const sx of [-1, 1]) {
    add(cyl(0.052, 0.072, 0.46, 7), robe, sx * 0.255, 0.99, 0.01, 0, 0, sx * 0.10);
    add(cyl(0.073, 0.098, 0.15, 7), trim, sx * 0.285, 0.82, 0.01, 0, 0, sx * 0.10);
    add(sph(0.045, 8, 6), skin, sx * 0.30, 0.73, 0.02);
  }
  add(cyl(0.044, 0.05, 0.09, 7), skin, 0, 1.24, 0);
  add(sph(0.113, 12, 10), skin, 0, 1.36, 0.005, 0, 0, 0, 1, 1.07, 0.94);
  add(new THREE.SphereGeometry(0.123, 12, 9, 0, TAU, 0, Math.PI * 0.42), hair, 0, 1.37, -0.004);
  for (const sx of [-1, 1]) add(box(0.035, 0.20, 0.065), hair, sx * 0.104, 1.31, -0.018);
  add(box(0.18, 0.24, 0.055), hair, 0, 1.30, -0.083);
  for (const sx of [-1, 1]) add(box(0.022, 0.010, 0.008), dark, sx * 0.042, 1.375, 0.104);
  add(box(0.028, 0.008, 0.006), 0xa85a55, 0, 1.315, 0.106);

  // 发式
  if (p.hat === 'twobun') {
    for (const sx of [-1, 1]) add(sph(0.048, 8, 6), hair, sx * 0.072, 1.47, -0.05);
  } else if (p.hat === 'bun' || p.hat === 'veil') {
    add(sph(0.062, 8, 7), hair, 0, 1.485, -0.055);
  }
  if (p.hat === 'crown') {
    add(cyl(0.088, 0.10, 0.10, 8), gold, 0, 1.49, -0.01);
    add(box(0.036, 0.05, 0.036), 0x9b2f3a, 0, 1.555, 0.02);
    add(box(0.20, 0.018, 0.02), gold, 0, 1.515, 0.088);
  } else if (p.hat === 'official') {
    add(box(0.24, 0.045, 0.20), dark, 0, 1.475, -0.01);
    add(box(0.155, 0.12, 0.155), dark, 0, 1.55, -0.01);
    add(box(0.20, 0.03, 0.02), gold, 0, 1.50, 0.09);
  } else if (p.hat === 'cap') {
    add(box(0.20, 0.08, 0.18), dark, 0, 1.47, -0.01);
    add(box(0.21, 0.02, 0.19), 0x6a5a48, 0, 1.435, -0.01);
  } else if (p.hat === 'veil') {
    add(cyl(0.128, 0.142, 0.09, 10), 0xd9dfd3, 0, 1.445, -0.01);
    add(box(0.20, 0.42, 0.02), 0xd9dfd3, 0, 1.16, -0.12);
  }
  if (p.pin) add(box(0.17, 0.014, 0.014), gold, 0, 1.50, -0.03, 0, 0, 0.12);
  if (p.beard) add(box(0.075, 0.11, 0.028), 0x3a332d, 0, 1.275, 0.096);
  if (p.pendant) {
    add(new THREE.TorusGeometry(0.026, 0.007, 6, 10), p.pendant === 'jade' ? 0x6f9c7f : gold, 0, 1.06, 0.196);
    add(box(0.012, 0.09, 0.012), 0xa83c38, 0, 1.15, 0.19);
  }
  if (p.style === 'maid') add(box(0.30, 0.46, 0.016), trim, 0, 0.56, 0.285);
  if (p.style === 'monk') add(new THREE.TorusGeometry(0.082, 0.011, 5, 12), 0x6a4a32, 0, 1.10, 0.03, Math.PI / 2);
  if (p.fan) {
    add(box(0.018, 0.30, 0.015), 0x5a3a26, 0.335, 0.86, 0.05, 0, 0, -0.18);
    add(box(0.17, 0.24, 0.012), trim, 0.40, 0.99, 0.06, 0, 0.32, -0.55);
  }
  if (p.cane) add(cyl(0.013, 0.015, 0.96, 6), 0x5a3a22, 0.335, 0.48, 0.08, 0, 0, 0.03);

  const g = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  g.computeBoundingSphere();
  return g;
}

// ---------- 名签 ----------
class PersonLabels {
  constructor(root, onPick) {
    this.root = root; this.items = new Map();
    this.onPick = onPick;
  }
  ensure(r) {
    if (this.items.has(r.p.id)) return this.items.get(r.p.id);
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'ptag'; el.dataset.person = r.p.id;
    el.innerHTML = `<span class="pdot"></span><span class="pnm"></span><span class="pact"></span>`;
    el.querySelector('.pnm').textContent = r.p.short;
    el.addEventListener('click', (e) => { e.stopPropagation(); this.onPick(r.p.id); });
    this.root.appendChild(el);
    const it = { el, act: el.querySelector('.pact'), txt: '' };
    this.items.set(r.p.id, it);
    return it;
  }
  update(list, camera, w, h, enabled) {
    const cp = camera.position, v = V();
    const placed = this.placed || (this.placed = []);
    placed.length = 0;
    for (const r of list) {
      if (!this.items.has(r.p.id)) this.ensure(r);
      const it = this.items.get(r.p.id);
      let vis = enabled && r.shown && (!this.focus || this.focus.has(r.p.id));
      let o = 0;
      if (vis) {
        const hover = r.pose === 'lie' ? 0.78 : 1.86 * r.p.scale;
        v.set(r.group.position.x, r.group.position.y + hover, r.group.position.z);
        const d = v.distanceTo(cp);
        v.project(camera);
        vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && d < 125 && d > 2.5;
        if (vis) {
          const sx = (v.x * 0.5 + 0.5) * w;
          let sy = (-v.y * 0.5 + 0.5) * h;
          for (const q of placed) if (Math.abs(q.x - sx) < 72 && Math.abs(q.y - sy) < 20) sy = q.y - 20;
          sy = Math.max(22, sy);
          placed.push({ x: sx, y: sy });
          const s = THREE.MathUtils.clamp(46 / d + 0.55, 0.62, 1.05);
          o = THREE.MathUtils.clamp((125 - d) / 38, 0.15, 1);
          it.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%) scale(${s.toFixed(3)})`;
          it.el.style.zIndex = String(900 - Math.round(d));
          const txt = r.walking ? '' : (ACT_CN[r.act] || '');
          if (txt !== it.txt) { it.act.textContent = txt; it.txt = txt; }
        }
      }
      it.el.style.opacity = vis ? o.toFixed(2) : '0';
      it.el.style.visibility = vis ? 'visible' : 'hidden';
      it.el.classList.toggle('on', r.p.id === this.activeId);
    }
  }
  setActive(id) { this.activeId = id; }
}

// ---------- 人物系统 ----------
export class People {
  constructor(scene, labelsRoot) {
    this.scene = scene;
    this.nav = buildNav();
    this.group = new THREE.Group();
    this.group.name = 'people';
    scene.add(this.group);
    this.labels = new PersonLabels(labelsRoot, (id) => this.onPick?.(id));
    this.byId = {};
    this.list = PEOPLE.map((p, i) => {
      const geo = figureGeometry(p);
      const body = new THREE.Mesh(geo, MAT.person);
      body.frustumCulled = true;
      const holder = new THREE.Group();
      holder.add(body);
      const shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      shadow.scale.setScalar(p.scale * 0.92);
      holder.add(shadow);
      holder.scale.setScalar(p.scale);
      holder.visible = false;
      this.group.add(holder);
      const r = {
        p, i, body, group: holder, shadow, shown: false, walking: false,
        path: [], yaw: 0, baseYaw: 0, act: 'stand', at: null, dest: V(),
        phase: (hash01(p.id) * 9) | 0, followT: 0, idleT: 0, chatT: 0,
      };
      this.byId[p.id] = r;
      return r;
    });
    this.season = 'spring'; this.time = 'day';
    this.setTime('spring', 'day', true);
  }

  scheduleOf(r, season = this.season, time = this.time) {
    const p = r.p;
    if (p.hidden) {
      const ap = p.appear?.[season];
      if (!ap || !ap.includes(time)) return null;
    }
    let sc = p.sched[time] || p.sched.day;
    const over = p.season?.[season]?.[time];
    if (over) sc = { ...sc, ...over };
    return sc;
  }

  // k：同一处人物的序号，用来在桥上/水边错开站位，避免叠在一处
  resolve(sc, k = 0) {
    const spot = SPOTS[sc.at] || [0, 0], off = sc.off || [0, 0];
    const x = spot[0] + off[0], z = spot[1] + off[1];
    if (walkable(x, z)) {
      if (k > 0) {
        const a = k * 2.4, d = 0.55 + Math.min(k, 4) * 0.25;
        const xx = x + Math.cos(a) * d, zz = z + Math.sin(a) * d;
        if (walkable(xx, zz)) return V(xx, walkY(xx, zz), zz);
      }
      return V(x, walkY(x, z), z);
    }
    const n = this.nearest(x, z);
    if (!n) return V(spot[0], walkY(spot[0], spot[1]), spot[1]);
    // 沿最近路径方向（多为桥的走向）排队
    let dx = 0, dz = 0;
    if (n.adj.length) {
      const nb = this.nav.nodes[n.adj[0].to];
      dx = nb.x - n.x; dz = nb.z - n.z;
      const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    }
    const lane = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.15;
    let xx = n.x + dx * lane, zz = n.z + dz * lane;
    if (!walkable(xx, zz) && onQinBridge(n.x, n.z)) { xx = n.x + lane; zz = n.z; }
    if (!walkable(xx, zz)) { xx = n.x; zz = n.z; }
    return V(xx, walkY(xx, zz), zz);
  }

  nearest(x, z) {
    let best = null, bd = Infinity;
    for (const n of this.nav.nodes) {
      const d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  findPath(from, to) {
    const nodes = this.nav.nodes;
    let si = -1, ei = -1, sd = Infinity, ed = Infinity;
    nodes.forEach((n, i) => {
      const ds = (n.x - from.x) ** 2 + (n.z - from.z) ** 2, de = (n.x - to.x) ** 2 + (n.z - to.z) ** 2;
      if (ds < sd) { sd = ds; si = i; }
      if (de < ed) { ed = de; ei = i; }
    });
    if (si < 0 || ei < 0) return [to.clone()];
    if (si === ei) return [to.clone()];
    const n = nodes.length;
    const g = new Float32Array(n).fill(Infinity), f = new Float32Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1), open = [si], inOpen = new Uint8Array(n);
    g[si] = 0; f[si] = Math.hypot(nodes[si].x - nodes[ei].x, nodes[si].z - nodes[ei].z); inOpen[si] = 1;
    while (open.length) {
      let oi = 0;
      for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[oi]]) oi = k;
      const u = open.splice(oi, 1)[0]; inOpen[u] = 0;
      if (u === ei) break;
      for (const e of nodes[u].adj) {
        const ng = g[u] + e.d;
        if (ng >= g[e.to] - 1e-4) continue;
        prev[e.to] = u; g[e.to] = ng;
        f[e.to] = ng + Math.hypot(nodes[e.to].x - nodes[ei].x, nodes[e.to].z - nodes[ei].z);
        if (!inOpen[e.to]) { open.push(e.to); inOpen[e.to] = 1; }
      }
    }
    if (si !== ei && prev[ei] === -1) return [to.clone()];
    const rev = [];
    for (let c = ei; c !== -1; c = prev[c]) rev.push(V(nodes[c].x, 0, nodes[c].z));
    rev.reverse();
    rev.push(to.clone());
    return rev;
  }

  goTo(r, to, instant = false) {
    r.dest.copy(to);
    if (instant || Math.hypot(r.group.position.x - to.x, r.group.position.z - to.z) < 0.65) {
      r.path = []; r.walking = false;
      r.group.position.set(to.x, to.y, to.z);
      r.baseYaw = this.faceFor(r, to);
      r.yaw = r.baseYaw;
      r.group.rotation.y = r.yaw;
      this.onArrive(r);
      return;
    }
    r.path = this.findPath(r.group.position, to);
    r.walking = r.path.length > 0;
    if (!r.walking) this.onArrive(r);
  }

  faceFor(r, pos) {
    if (r.act === 'gaze') {
      let best = null, bd = Infinity;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU, d = waterDist(pos.x + Math.cos(a) * 5, pos.z + Math.sin(a) * 5);
        if (d < bd) { bd = d; best = a; }
      }
      if (bd < 3) return Math.atan2(Math.cos(best), Math.sin(best)) + Math.PI / 2;
    }
    return (hash01(r.p.id) * 2 - 1) * 1.2;
  }

  onArrive(r) {
    r.walking = false; r.idleT = 0;
    r.baseYaw = this.faceFor(r, r.group.position);
  }

  show(r, yes) {
    r.shown = yes;
    r.group.visible = yes;
    if (!yes) { r.path = []; r.walking = false; }
  }

  // 换时辰时，路远的人先“走”到新处附近的路上，再走最后一段，免得空等一两分钟
  commute(r, to) {
    let best = null, bd = Infinity;
    for (const n of this.nav.nodes) {
      const d = Math.hypot(n.x - to.x, n.z - to.z);
      if (d < 4 || d > 22 || d >= bd) continue;
      bd = d; best = n;
    }
    if (!best) return false;
    r.group.position.set(best.x, walkY(best.x, best.z), best.z);
    r.yaw = Math.atan2(to.x - best.x, to.z - best.z);
    if (!best.adj.length) return false;
    this.goTo(r, to);
    return true;
  }

  setTime(season, time, initial = false) {
    this.season = season; this.time = time;
    const slots = new Map();
    for (const r of this.list) {
      if (r.p.follow) continue;
      const sc = this.scheduleOf(r, season, time);
      if (!sc) { this.show(r, false); continue; }
      const was = r.shown;
      this.show(r, true);
      r.act = sc.act; r.at = sc.at;
      const k = slots.get(sc.at) || 0;
      slots.set(sc.at, k + 1);
      const to = this.resolve(sc, k);
      const far = Math.hypot(r.group.position.x - to.x, r.group.position.z - to.z);
      if (!initial && was && far > 26) {
        if (this.commute(r, to)) continue;
        this.goTo(r, to, true);
        continue;
      }
      this.goTo(r, to, initial || !was);
    }
    for (const r of this.list) {
      if (!r.p.follow) continue;
      const L = this.byId[r.p.follow];
      if (!L || !L.shown) { this.show(r, false); continue; }
      const was = r.shown;
      this.show(r, true);
      r.act = L.act; r.at = L.at;
      r.followT = 0;
      this.goTo(r, this.beside(L, r), true);
    }
  }

  beside(L, r) {
    const a = hash01(r.p.id) * TAU;
    const x = L.group.position.x + Math.cos(a) * 1.35, z = L.group.position.z + Math.sin(a) * 1.35;
    if (!walkable(x, z)) return V(L.group.position.x, walkY(L.group.position.x, L.group.position.z), L.group.position.z);
    return V(x, walkY(x, z), z);
  }

  update(dt, t) {
    const d = Math.min(dt, 0.06);
    for (const r of this.list) {
      if (!r.shown) continue;
      const pos = r.group.position;
      if (r.staged) {
        r.phase += d * 1.5;
        if (r.pose === 'lie') {
          r.body.position.y = 0.32 + Math.sin(r.phase * 0.6) * 0.006;
          r.body.rotation.x = -Math.PI / 2 + Math.sin(r.phase * 0.8) * 0.012;
          r.body.rotation.z = 0;
          r.group.rotation.y = r.yaw;
        } else {
          r.body.position.y = Math.sin(r.phase) * 0.009;
          r.body.rotation.z = Math.sin(r.phase * 0.7) * 0.012;
          r.body.rotation.x = r.act === 'read' ? 0.05 + Math.sin(r.phase * 0.8) * 0.012 : 0.01;
          if (r.act === 'play') r.body.rotation.z = Math.sin(r.phase * 1.6) * 0.035;
          r.group.rotation.y = r.yaw + Math.sin(t * 0.33 + r.phase * 0.1) * 0.04;
        }
        const gy = walkY(pos.x, pos.z);
        pos.y += (gy - pos.y) * Math.min(1, d * 9);
        continue;
      }
      if (r.p.follow) {
        const L = this.byId[r.p.follow];
        if (!L?.shown) { this.show(r, false); continue; }
        r.followT -= d;
        const far = Math.hypot(pos.x - L.group.position.x, pos.z - L.group.position.z);
        if (r.followT <= 0 && far > (r.walking ? 3.2 : 2.4)) {
          r.followT = 1.8;
          r.act = L.act; r.at = L.at;
          this.goTo(r, this.beside(L, r));
        }
      }
      if (r.walking && r.path.length) {
        const target = r.path[0];
        const dx = target.x - pos.x, dz = target.z - pos.z, dist = Math.hypot(dx, dz);
        const speed = (r.p.follow ? 1.45 : 1.15) * (0.9 + r.p.scale * 0.2);
        if (dist < 0.22) {
          r.path.shift();
          if (!r.path.length) this.onArrive(r);
        } else {
          const step = Math.min(dist, speed * d);
          pos.x += (dx / dist) * step; pos.z += (dz / dist) * step;
          const want = Math.atan2(dx, dz);
          let dy = want - r.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          r.yaw += dy * Math.min(1, d * 7);
          r.group.rotation.y = r.yaw;
        }
        r.phase += d * 8.2;
        r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.034;
        r.body.rotation.z = Math.sin(r.phase) * 0.028;
        r.body.rotation.x = 0.035;
      } else {
        r.idleT += d; r.phase += d * 1.5;
        r.body.position.y = Math.sin(r.phase) * 0.009;
        r.body.rotation.z = Math.sin(r.phase * 0.7) * 0.012;
        r.body.rotation.x = r.act === 'read' ? 0.05 + Math.sin(r.phase * 0.8) * 0.012 : 0.01;
        if (r.act === 'play') r.body.rotation.z = Math.sin(r.phase * 1.6) * 0.035;
        r.group.rotation.y = r.yaw + Math.sin(t * 0.33 + r.phase * 0.1) * 0.07;
        if (r.act === 'chat' && (r.chatT -= d) <= 0) {
          r.chatT = 2.4;
          let best = null, bd = 5.5;
          for (const o of this.list) {
            if (o === r || !o.shown) continue;
            const dd = Math.hypot(o.group.position.x - pos.x, o.group.position.z - pos.z);
            if (dd < bd) { bd = dd; best = o; }
          }
          if (best) { r.baseYaw = Math.atan2(best.group.position.x - pos.x, best.group.position.z - pos.z); r.yaw = r.baseYaw; }
        }
        if (r.act === 'stroll' && r.idleT > 9 && (r.idleT % 9) < d) {
          const n = this.nav.nodes[(r.i * 37 + ((t * 0.2) | 0)) % this.nav.nodes.length];
          if (n && Math.hypot(n.x - pos.x, n.z - pos.z) < 14) {
            const to = V(n.x, walkY(n.x, n.z), n.z);
            this.goTo(r, to);
          }
        }
      }
      const gy = walkY(pos.x, pos.z);
      pos.y += (gy - pos.y) * Math.min(1, d * 9);
    }
  }

  updateLabels(camera, w, h, enabled) {
    this.labels.update(this.list, camera, w, h, enabled);
  }

  pick(px, py, w, h, camera) {
    let best = null, bd = 30;
    const v = V();
    for (const r of this.list) {
      if (!r.shown) continue;
      v.set(r.group.position.x, r.group.position.y + 0.9 * r.p.scale, r.group.position.z);
      const dist = v.distanceTo(camera.position);
      if (dist > 140) continue;
      v.project(camera);
      if (v.z >= 1) continue;
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      const d = Math.hypot(x - px, y - py);
      if (d < bd) { bd = d; best = r.p.id; }
    }
    return best;
  }

  info(id) {
    const r = this.byId[id];
    if (!r) return null;
    return {
      id, p: r.p, name: r.p.name, title: r.p.title, short: r.p.short,
      at: r.at, siteName: r.at ? siteName(r.at) : '园中',
      homeName: siteName(r.p.home), act: ACT_CN[r.act] || '静立',
      leaderName: r.p.follow ? (this.byId[r.p.follow]?.p.name || '') : '',
      walking: r.walking, shown: r.shown, hidden: !!r.p.hidden && !r.shown,
    };
  }

  roster() {
    return this.list.map((r) => {
      const info = this.info(r.p.id);
      info.hidden = !!r.p.hidden && !r.shown;
      return info;
    });
  }

  positionOf(id) { return this.byId[id]?.group.position.clone() || null; }

  // 事件导演：把人物直接摆到指定位置，暂停其作息与自主走动
  stage(id, x, z, o = {}) {
    const r = this.byId[id];
    if (!r) return null;
    if (o.shown === false) { this.show(r, false); return null; }
    this.show(r, true);
    r.staged = true;
    r.pose = o.pose || 'stand';
    r.path = []; r.walking = false; r.idleT = 0;
    r.group.position.set(x, (o.y != null ? o.y : walkY(x, z)) + (o.dy || 0), z);
    if (o.yaw != null) { r.yaw = r.baseYaw = o.yaw; r.group.rotation.y = o.yaw; }
    r.act = o.act || 'stand';
    r.at = o.at || null;
    r.body.position.set(0, 0, 0);
    r.body.rotation.set(0, 0, 0);
    return r;
  }

  release() {
    for (const r of this.list) { r.staged = false; r.pose = 'stand'; }
  }

  setFocus(ids) {
    this.labels.focus = ids ? new Set(ids) : null;
  }

  // 观演时把场地附近以及演员的随从隐去，免得穿帮
  hideForEvent(x, z, radius, keep) {
    for (const r of this.list) {
      if (keep.has(r.p.id)) continue;
      if (r.p.follow && keep.has(r.p.follow)) { this.show(r, false); continue; }
      if (!r.shown) continue;
      if (Math.hypot(r.group.position.x - x, r.group.position.z - z) < radius) this.show(r, false);
    }
  }

  highlight(id) { this.labels.setActive(id); }

  setOnPick(fn) { this.onPick = fn; }
}

const SHADOW_GEO = new THREE.PlaneGeometry(1.0, 1.0);
const SHADOW_MAT = new THREE.MeshBasicMaterial({
  map: sprites.dot, color: 0x000000, transparent: true, opacity: 0.3,
  depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
});
