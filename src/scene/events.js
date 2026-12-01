// 园事导演：就位、运镜、分幕字幕、场地陈设，事毕复原。
import * as THREE from 'three';
import { EVENTS } from '../data/events.js';
import { walkY } from './people.js';
import { waterDist } from './layout.js';
import { sprites } from './materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const RAY = new THREE.Raycaster();
const RAY_DIR = new THREE.Vector3();
const MATS = {
  petal: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }),
  wood: (c = 0x6a4a32) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }),
  paper: () => new THREE.MeshStandardMaterial({ color: 0xf4ecd9, roughness: 1, side: THREE.DoubleSide }),
  lacquer: () => new THREE.MeshStandardMaterial({ color: 0x8e2f27, roughness: 0.55 }),
  lantern: () => new THREE.MeshStandardMaterial({ color: 0xd24a2f, emissive: 0xff7a28, emissiveIntensity: 2.4, roughness: 0.5 }),
  glow: () => new THREE.SpriteMaterial({ map: sprites.glow, color: 0xffb45e, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
};

class EventFX {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.name = 'eventfx';
    scene.add(this.root);
    this.flutter = [];
    // 夜戏补光：不投影，只把演员与近景从夜色里托出来
    this.key = new THREE.PointLight(0xffd2a0, 0, 26, 1.5);
    this.key.name = 'eventkey';
    scene.add(this.key);
  }

  setKey(target, ev) {
    const night = ev.time === 'night', dusk = ev.time === 'dusk';
    this.key.intensity = night ? 40 : dusk ? 36 : 0;
    this.key.color.set(night && ev.id === 'aojing' ? 0xbcd0ff : 0xffd2a0);
    this.key.position.set(target.x + 1.6, target.y + 4.2, target.z + 1.8);
  }

  clear() {
    this.flutter.length = 0;
    this.key.intensity = 0;
    for (const o of [...this.root.children]) {
      this.root.remove(o);
      o.traverse?.((n) => {
        n.geometry?.dispose();
        if (n.material) {
          const ms = Array.isArray(n.material) ? n.material : [n.material];
          ms.forEach((m) => m.dispose());
        }
      });
    }
  }

  show(prop) {
    if (!prop) return;
    const y = walkY(prop.x, prop.z);
    if (prop.kind === 'petals') this.petals(prop.x, prop.z, prop.r || 3.4, prop.n || 90);
    else if (prop.kind === 'burial') { this.petals(prop.x, prop.z, 3, 90); this.burial(prop.x, prop.z, y); }
    else if (prop.kind === 'butterflies') this.butterflies(prop.x, prop.z, y);
    else if (prop.kind === 'wine') this.wine(prop.x, prop.z, y);
    else if (prop.kind === 'desk') this.desk(prop.x, prop.z, y);
    else if (prop.kind === 'lanterns') this.lanterns(prop.x, prop.z, y, prop.spread || 6);
  }

  petals(x, z, r, n) {
    const geo = new THREE.CircleGeometry(0.5, 5);
    const mat = MATS.petal();
    const inst = new THREE.InstancedMesh(geo, mat, n);
    const d = new THREE.Object3D(), c = new THREE.Color();
    let m = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, k = Math.sqrt(Math.random()) * r;
      const px = x + Math.cos(a) * k, pz = z + Math.sin(a) * k * 0.8;
      if (waterDist(px, pz) < 0.4) continue;
      d.position.set(px, walkY(px, pz) + 0.02 + Math.random() * 0.02, pz);
      d.rotation.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.2);
      const s = 0.13 + Math.random() * 0.12;
      d.scale.set(s * 1.5, s, s);
      d.updateMatrix();
      inst.setMatrixAt(m, d.matrix);
      c.setHSL(0.94 + Math.random() * 0.03, 0.62, 0.66 + Math.random() * 0.16);
      inst.setColorAt(m, c);
      m++;
    }
    inst.count = m;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.root.add(inst);
  }

  burial(x, z, y) {
    const g = new THREE.Group();
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.18, 0.26, 12), MATS.wood(0x9a7a4a));
    basket.position.set(0.9, 0.13, 0.2);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.018, 5, 14), MATS.wood(0x7b5a33));
    rim.rotation.x = Math.PI / 2; rim.position.set(0.9, 0.26, 0.2);
    const hoe = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.45, 6), MATS.wood(0x6a4a2c));
    pole.position.y = 0.72;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.05), new THREE.MeshStandardMaterial({ color: 0x6d6b66, roughness: 0.6, metalness: 0.4 }));
    blade.position.set(0, 0.04, 0.08);
    hoe.add(pole, blade);
    hoe.position.set(-0.8, 0, -0.1); hoe.rotation.z = 0.42; hoe.rotation.y = -0.5;
    g.add(basket, rim, hoe);
    g.position.set(x, y, z);
    this.root.add(g);
  }

  wine(x, z, y) {
    const g = new THREE.Group();
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 12), MATS.lacquer());
    jar.position.y = 0.17;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.1, 10), MATS.lacquer());
    neck.position.y = 0.38;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.07, 10), MATS.paper());
    cup.position.set(0.34, 0.035, 0.12);
    g.add(jar, neck, cup);
    g.position.set(x, y, z);
    this.root.add(g);
  }

  desk(x, z, y) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.09, 1.2), MATS.wood(0x6b4a32));
    top.position.y = 0.76;
    g.add(top);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.76, 0.09), MATS.wood(0x5a3c28));
      leg.position.set(sx * 1.02, 0.38, sz * 0.48);
      g.add(leg);
    }
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.62), MATS.paper());
    paper.rotation.x = -Math.PI / 2; paper.position.set(-0.25, 0.81, 0.08);
    const ink = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.14), MATS.wood(0x2d2925));
    ink.position.set(0.55, 0.83, 0.06);
    const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.34, 6), MATS.wood(0x8a6a44));
    brush.rotation.z = Math.PI / 2; brush.rotation.y = 0.3; brush.position.set(0.62, 0.85, -0.15);
    g.add(paper, ink, brush);
    g.position.set(x, y, z);
    this.root.add(g);
  }

  butterflies(x, z, y) {
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xf3e6d8, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const wingMat2 = new THREE.MeshBasicMaterial({ color: 0xf7c9d8, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const a = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.15), wingMat);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.15), wingMat2);
      a.position.x = -0.09; b.position.x = 0.09;
      g.add(a, b);
      this.root.add(g);
      this.flutter.push({ g, a, b, phase: Math.random() * 6.28, r: 1.4 + Math.random() * 1.6, cx: x, cz: z, y: y + 1.1 + Math.random() * 0.8 });
    }
  }

  lanterns(x, z, y, spread) {
    for (const sx of [-1, 1]) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.7, 8), MATS.wood(0x4e2b24));
      post.position.y = 1.35;
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.08, 10), MATS.wood(0x3c211c));
      capTop.position.y = 2.62;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), MATS.lantern());
      body.scale.set(0.9, 1.15, 0.9); body.position.y = 2.4;
      const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), MATS.lacquer());
      tassel.position.y = 2.08;
      const glow = new THREE.Sprite(MATS.glow());
      glow.position.y = 2.4; glow.scale.setScalar(2.4);
      const light = new THREE.PointLight(0xffa04c, 18, 16, 2);
      light.position.y = 2.4;
      g.add(post, capTop, body, tassel, glow, light);
      g.position.set(x + sx * spread, y, z);
      this.root.add(g);
    }
  }

  update(dt, t) {
    for (const f of this.flutter) {
      const a = t * 0.7 + f.phase;
      f.g.position.set(f.cx + Math.cos(a) * f.r, f.y + Math.sin(t * 2.1 + f.phase) * 0.22, f.cz + Math.sin(a * 1.3) * f.r * 0.7);
      f.g.rotation.y = -a + Math.PI / 2;
      const flap = 0.35 + Math.sin(t * 15 + f.phase) * 0.75;
      f.a.rotation.y = flap; f.b.rotation.y = -flap;
    }
  }
}

export class EventDirector {
  constructor({ scene, camera, controls, people, world, onAmbience, onStart, onEnd, onCaption, onCaptionHide, onCtl, onPrompt }) {
    this.camera = camera;
    this.controls = controls;
    this.people = people;
    this.world = world;
    this.onAmbience = onAmbience;
    this.onStart = onStart;
    this.onEnd = onEnd;
    this.onCaption = onCaption;
    this.onCaptionHide = onCaptionHide;
    this.onCtl = onCtl;
    this.onPrompt = onPrompt;
    this.fx = new EventFX(scene);
    this.current = null;
    this.near = null;
    this.cool = new Map();
    this.saved = null;
  }

  get ev() { return this.current?.ev || null; }

  play(ev, ambience) {
    if (!ev) return false;
    if (this.current) this.stop(true);
    this.saved = { season: ambience.season, time: ambience.time, weather: ambience.weather || '' };
    this.current = { ev, i: -1, t: 0, entered: new Set() };
    this.setNear(null);
    this.onStart?.(ev);
    this.onAmbience?.(ev.season, ev.time, ev.weather || '', true);
    const keep = new Set(ev.cast.map((c) => c.id));
    this.people.hideForEvent(ev.anchor[0], ev.anchor[1], 15, keep);
    this.people.setFocus(keep);
    const t0 = this.beatTarget(ev, ev.beats[0]);
    const cast0 = ev.cast.filter((c) => !c.enter);
    const cam = this.camPoint(t0, this.pickView(t0, ev.beats[0]?.view || ev.view, cast0));
    for (const c of ev.cast) {
      const enter = c.enter || 0;
      const r = this.people.stage(c.id, c.at[0], c.at[1], {
        shown: enter === 0,
        act: c.act, pose: c.pose, y: c.y, dy: c.dy,
        yaw: c.yaw != null ? c.yaw : Math.atan2(cam.x - c.at[0], cam.z - c.at[1]),
      });
      if (r && enter === 0) this.current.entered.add(c.id);
    }
    for (const p of ev.fx || []) this.fx.show(p);
    this.goto(0);
    return true;
  }

  beatTarget(ev, beat) {
    const look = beat?.look || ev.look || ev.anchor;
    if (beat?.focus) {
      const p = this.people.positionOf(beat.focus);
      if (p) return V(p.x, p.y + 1.15, p.z);
    }
    return V(look[0], walkY(look[0], look[1]) + 1.2, look[1]);
  }

  camPoint(target, view) {
    const [az, el, d] = view;
    const hd = d * Math.cos(el * DEG);
    return V(
      target.x + Math.sin(az * DEG) * hd,
      target.y + Math.sin(el * DEG) * d,
      target.z + Math.cos(az * DEG) * hd,
    );
  }

  blocked(target, cam) {
    const occ = this.world?.occluders;
    if (!occ) return false;
    const dist = target.distanceTo(cam);
    if (dist < 2) return false;
    RAY.set(target, RAY_DIR.subVectors(cam, target).normalize());
    RAY.near = 0.3;
    RAY.far = dist - 0.9;
    RAY.layers.set(0);
    return RAY.intersectObjects(occ, true).length > 0;
  }

  // 取景避障：沿给定方位试机位，先低后高、先近后远，避开建筑、山石与乔木
  pickView(target, base, cast = []) {
    const [az, el, d] = base;
    const ELS = [0, 8, 18, 30, 44, 58];
    const AZS = [0, 24, -24, 50, -50, 88, -88, 130, -130, 180];
    const DMS = [1, 1.35];
    for (const dm of DMS) for (const de of ELS) for (const da of AZS) {
      const v = [az + da, Math.min(64, el + de), d * dm];
      const c = this.camPoint(target, v);
      if (Math.abs(c.x) > 156 || Math.abs(c.z) > 184) continue;
      if (c.y < walkY(c.x, c.z) + 1.4) continue;
      if (this.blocked(target, c)) continue;
      if (!this.castSeen(cast, c)) continue;
      return v;
    }
    return [az, Math.min(64, el + 58), d * 1.35];
  }

  // 抽查三名演员，确认机位不是只看得见空地
  castSeen(cast, cam) {
    if (cast.length <= 1) return true;
    const n = Math.min(3, cast.length);
    for (let k = 0; k < n; k++) {
      const c = cast[Math.floor((k * cast.length) / n)];
      const p = V(c.at[0], walkY(c.at[0], c.at[1]) + 1.2, c.at[1]);
      if (this.blocked(p, cam)) return false;
    }
    return true;
  }

  goto(i) {
    const C = this.current;
    if (!C) return;
    const ev = C.ev, beat = ev.beats[i];
    if (!beat) { this.stop(true); return; }
    C.i = i; C.t = 0;
    const target = this.beatTarget(ev, beat);
    const cast = ev.cast.filter((c) => (c.enter || 0) <= i);
    const view = this.pickView(target, beat.view || ev.view, cast);
    const cam = this.camPoint(target, view);
    for (const c of ev.cast) {
      if ((c.enter || 0) === i && !C.entered.has(c.id)) {
        this.people.stage(c.id, c.at[0], c.at[1], {
          act: c.act, pose: c.pose, y: c.y, dy: c.dy,
          yaw: c.yaw != null ? c.yaw : Math.atan2(cam.x - c.at[0], cam.z - c.at[1]),
        });
        C.entered.add(c.id);
      }
    }
    this.fx.setKey(target, ev);
    this.controls.flyTo(target, view, i === 0 ? 2.4 : 2.1);
    this.onCaption?.(i, ev, beat);
    this.onCtl?.(ev, i);
  }

  next() {
    if (!this.current) return;
    const C = this.current;
    if (C.i + 1 >= C.ev.beats.length) { this.stop(true); return; }
    this.goto(C.i + 1);
  }

  stop(restore = true) {
    if (!this.current) return;
    const ev = this.current.ev;
    this.current = null;
    this.fx.clear();
    this.people.release();
    this.people.setFocus(null);
    this.onCaptionHide?.();
    this.onCtl?.(null);
    if (restore && this.saved) {
      const s = this.saved;
      this.onAmbience?.(s.season, s.time, s.weather, true);
      this.people.setTime(s.season, s.time, true);
    }
    this.saved = null;
    this.cool.set(ev.id, performance.now() + 60000);
    this.onEnd?.(ev);
    this.setNear(null);
  }

  setNear(ev) {
    if (this.near === ev) return;
    this.near = ev;
    this.onPrompt?.(ev);
  }

  // blocked：卡片、目录、导览、室内等占据界面时不出提示
  update(dt, t, target, ambience, blocked) {
    this.fx.update(dt, t);
    if (this.current) {
      this.current.t += Math.min(dt, 0.25);
      const beat = this.current.ev.beats[this.current.i];
      if (beat && this.current.t >= beat.dur) this.next();
      return;
    }
    if (blocked) { this.setNear(null); return; }
    let best = null, bd = Infinity;
    const now = performance.now();
    for (const ev of EVENTS) {
      if (ev.season !== ambience.season || ev.time !== ambience.time) continue;
      if ((this.cool.get(ev.id) || 0) > now) continue;
      const d = Math.hypot(target.x - ev.anchor[0], target.z - ev.anchor[1]);
      if (d < (ev.radius || 28) && d < bd) { bd = d; best = ev; }
    }
    this.setNear(best);
  }
}
