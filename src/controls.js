// 视角控制：俯瞰（环绕目标）与漫步（第一人称，贴地行走），以及镜头飞行动画
import * as THREE from 'three';
import { heightAt, LAND } from './scene/layout.js';

const clamp = THREE.MathUtils.clamp;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const ground = (x, z) => Math.max(LAND, heightAt(x, z));
const EYE = 1.65;

export class Controls {
  constructor(camera, dom) {
    this.cam = camera; this.dom = dom;
    this.mode = 'orbit';
    this.target = new THREE.Vector3(0, 2, 20);
    this.r = 330; this.theta = 0; this.phi = 0.95;
    this.vel = { theta: 0, phi: 0, r: 0, x: 0, z: 0 };
    this.yaw = 0; this.pitch = -0.05; this.walkPos = new THREE.Vector3();
    this.keys = new Set();
    this.tween = null;
    this.onClick = null; this.onDblClick = null; this.onUser = null;
    this.enabled = true;
    this.baseFov = camera.fov;
    this._bind();
    this.apply();
  }

  _bind() {
    const d = this.dom;
    const pointers = new Map();
    let down = null, moved = 0, lastPinch = 0, lastMid = null, lastTap = 0;
    d.addEventListener('contextmenu', (e) => e.preventDefault());
    d.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      d.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      down = { x: e.clientX, y: e.clientY, button: e.button, shift: e.shiftKey, t: performance.now() };
      moved = 0; lastPinch = 0; lastMid = null;
      this.cancelTween();
    });
    d.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const p = pointers.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (lastPinch) this.zoom(Math.pow(lastPinch / dist, 1.6));
        if (lastMid) this.pan(mid.x - lastMid.x, mid.y - lastMid.y);
        lastPinch = dist; lastMid = mid;
        return;
      }
      if (!down) return;
      const panning = this.mode === 'orbit' && (down.button === 2 || down.shift);
      if (panning) this.pan(dx, dy);
      else this.look(dx, dy);
      this.onUser?.();
    });
    const up = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size === 0 && down) {
        const now = performance.now();
        if (moved < 6 && now - down.t < 400) {
          if (now - lastTap < 320) { this.onDblClick?.(e); lastTap = 0; }
          else { lastTap = now; this.onClick?.(e); }
        }
        down = null;
      }
      lastPinch = 0; lastMid = null;
    };
    d.addEventListener('pointerup', up);
    d.addEventListener('pointercancel', up);
    d.addEventListener('wheel', (e) => {
      if (!this.enabled || this.mode === 'room') return;
      e.preventDefault();
      this.cancelTween();
      const k = Math.pow(1.0015, e.deltaY * (e.deltaMode === 1 ? 30 : 1));
      if (this.mode === 'orbit') this.zoom(k);
      else this.walk(-(e.deltaY > 0 ? 1 : -1) * 2.5, 0);
      this.onUser?.();
    }, { passive: false });
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea')) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', '=', '-', 'r', 'f'].includes(k)) {
        if (k.startsWith('arrow') && e.target !== document.body && e.target !== this.dom) return;
        this.keys.add(k);
        if (k !== 'shift') this.cancelTween();
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
  }

  look(dx, dy) {
    if (this.mode === 'orbit') {
      this.vel.theta -= dx * 0.0042; this.vel.phi -= dy * 0.0036;
    } else {
      this.yaw -= dx * 0.0032; this.pitch = clamp(this.pitch - dy * 0.0028, -1.2, 1.2);
    }
  }
  pan(dx, dy) {
    if (this.mode === 'room') return;
    if (this.mode !== 'orbit') { this.walk(-dy * 0.03, dx * 0.03); return; }
    const s = this.r * 0.0016;
    const c = Math.cos(this.theta), sn = Math.sin(this.theta);
    this.vel.x += (-dx * c - dy * sn) * s;
    this.vel.z += (dx * sn - dy * c) * s;
  }
  zoom(k) { if (this.mode === 'orbit') this.vel.r += Math.log(k); else this.walk((1 - k) * 12, 0); }
  walk(fwd, side) {
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.walkPos.addScaledVector(f, fwd).addScaledVector(r, side);
    this.clampWalk();
  }
  clampWalk() {
    this.walkPos.x = clamp(this.walkPos.x, -150, 150); this.walkPos.z = clamp(this.walkPos.z, -180, 185);
  }

  setMode(mode, instant = false) {
    if (mode === this.mode || this.mode === 'room') return;
    const c = this.cam;
    if (mode === 'walk') {
      // 从当前视线落到地面
      const t = this.target.clone();
      const yaw = this.theta;
      const pos = new THREE.Vector3(t.x + Math.sin(yaw) * 6, 0, t.z + Math.cos(yaw) * 6);
      pos.y = ground(pos.x, pos.z) + EYE;
      this.mode = 'walk';
      this.walkPos.copy(pos); this.yaw = yaw; this.pitch = -0.04;
      if (!instant) this.flyCam(c.position.clone(), c.quaternion.clone(), 1.4);
    } else {
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.target.copy(this.walkPos).addScaledVector(fwd, 10); this.target.y = ground(this.target.x, this.target.z) + 1;
      this.theta = this.yaw; this.phi = 1.05; this.r = 45;
      this.mode = 'orbit';
      if (!instant) this.flyCam(c.position.clone(), c.quaternion.clone(), 1.4);
    }
  }

  // 入室：镜头落到门槛内，保留来路，出门时归还
  enterRoom(room, dur = 0.9) {
    if (!room || this.mode === 'room') return false;
    const c = this.cam, fromPos = c.position.clone(), fromQuat = c.quaternion.clone();
    this.roomPrev = {
      mode: this.mode, target: this.target.clone(), r: this.r, theta: this.theta, phi: this.phi,
      walkPos: this.walkPos.clone(), yaw: this.yaw, pitch: this.pitch,
    };
    this.mode = 'room'; this.room = room;
    this.tween = null; this.vel = { theta: 0, phi: 0, r: 0, x: 0, z: 0 };
    this.yaw = room.yaw; this.pitch = Math.min(room.pitch, -0.08);
    c.fov = 74; c.updateProjectionMatrix();
    this.apply(0);
    this.flyCam(fromPos, fromQuat, dur);
    return true;
  }
  exitRoom(dur = 0.9) {
    if (this.mode !== 'room') return;
    const c = this.cam, fromPos = c.position.clone(), fromQuat = c.quaternion.clone();
    const p = this.roomPrev; this.roomPrev = null; this.room = null;
    c.fov = this.baseFov; c.updateProjectionMatrix();
    if (p?.mode === 'walk') {
      this.mode = 'walk'; this.walkPos.copy(p.walkPos); this.yaw = p.yaw; this.pitch = p.pitch;
    } else if (p) {
      this.mode = 'orbit';
      this.target.copy(p.target); this.r = p.r; this.theta = p.theta; this.phi = p.phi;
    } else {
      this.mode = 'orbit'; this.target.copy(this.walkPos).setY(1.5); this.r = 40; this.phi = 1.05;
    }
    this.apply(0);
    this.flyCam(fromPos, fromQuat, dur);
  }

  // 飞向景点：view = [方位角°, 俯角°, 距离]
  flyTo(target, view, dur = 2.2, done) {
    if (this.mode === 'walk') this.setMode('orbit', true);
    const [az, el, dist] = view;
    this.tween = {
      t: 0, dur, done,
      from: { tx: this.target.x, ty: this.target.y, tz: this.target.z, r: this.r, theta: this.theta, phi: this.phi },
      to: { tx: target.x, ty: target.y, tz: target.z, r: dist, theta: this.nearAngle(THREE.MathUtils.degToRad(az)), phi: Math.PI / 2 - THREE.MathUtils.degToRad(el) },
    };
    this.vel = { theta: 0, phi: 0, r: 0, x: 0, z: 0 };
  }
  // 漫步模式下走到某点
  walkTo(p, dur = 1.6) {
    const from = this.walkPos.clone(), to = new THREE.Vector3(p.x, 0, p.z);
    const dir = to.clone().sub(from); dir.y = 0;
    if (dir.length() > 1.5) to.addScaledVector(dir.normalize(), -1.2);
    this.tween = { t: 0, dur, walk: true, from, to };
  }
  nearAngle(a) {
    let d = a - this.theta;
    d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return this.theta + d;
  }
  flyCam(pos, quat, dur) { this.camTween = { t: 0, dur, pos, quat }; }
  cancelTween() { if (this.tween && !this.tween.locked) { this.tween = null; } }

  update(dt) {
    dt = Math.min(dt, 0.1);
    const k = this.keys, fast = k.has('shift') ? 2.8 : 1;
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const e = ease(tw.t);
      if (tw.walk) {
        this.walkPos.lerpVectors(tw.from, tw.to, e);
      } else {
        const a = tw.from, b = tw.to;
        this.target.set(a.tx + (b.tx - a.tx) * e, a.ty + (b.ty - a.ty) * e, a.tz + (b.tz - a.tz) * e);
        this.r = Math.exp(Math.log(a.r) + (Math.log(b.r) - Math.log(a.r)) * e);
        // 远距离飞行时中途抬高
        const lift = Math.sin(Math.PI * e) * Math.min(1, Math.hypot(b.tx - a.tx, b.tz - a.tz) / 120) * 0.5;
        this.r *= 1 + lift;
        this.theta = a.theta + (b.theta - a.theta) * e;
        this.phi = a.phi + (b.phi - a.phi) * e;
      }
      if (tw.t >= 1) { this.tween = null; tw.done?.(); }
    } else if (this.mode === 'orbit') {
      const s = this.r * 0.9 * fast * dt;
      const c = Math.cos(this.theta), sn = Math.sin(this.theta);
      const fx = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
      const sx = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
      this.target.x += (-sn * fx + c * sx) * s; this.target.z += (-c * fx - sn * sx) * s;
      if (k.has('arrowleft') || k.has('q')) this.theta += 1.2 * dt;
      if (k.has('arrowright') || k.has('e')) this.theta -= 1.2 * dt;
      if (k.has('r') || k.has('=')) this.r *= 1 - 1.2 * dt;
      if (k.has('f') || k.has('-')) this.r *= 1 + 1.2 * dt;
      const damp = Math.pow(0.0025, dt);
      this.theta += this.vel.theta; this.phi += this.vel.phi; this.r *= Math.exp(this.vel.r);
      this.target.x += this.vel.x; this.target.z += this.vel.z;
      this.vel.theta *= damp; this.vel.phi *= damp; this.vel.r *= damp; this.vel.x *= damp; this.vel.z *= damp;
      this.phi = clamp(this.phi, 0.06, 1.5);
      this.r = clamp(this.r, 3, 560);
      this.target.x = clamp(this.target.x, -170, 170); this.target.z = clamp(this.target.z, -200, 220);
      const gy = ground(this.target.x, this.target.z);
      this.target.y += (gy + 1.5 - this.target.y) * Math.min(1, dt * 4);
    } else if (this.mode === 'walk') {
      const sp = 3.2 * fast * dt;
      const fx = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
      const sx = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
      if (fx || sx) this.walk(fx * sp, sx * sp);
      if (k.has('arrowleft') || k.has('q')) this.yaw += 1.3 * dt;
      if (k.has('arrowright') || k.has('e')) this.yaw -= 1.3 * dt;
    }
    this.apply(dt);
  }

  apply(dt = 0) {
    const c = this.cam;
    if (this.mode === 'room' && this.room) {
      c.position.set(this.room.pos.x, this.room.pos.y, this.room.pos.z);
      c.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else if (this.mode === 'orbit') {
      const p = new THREE.Vector3(
        this.target.x + this.r * Math.sin(this.phi) * Math.sin(this.theta),
        this.target.y + this.r * Math.cos(this.phi),
        this.target.z + this.r * Math.sin(this.phi) * Math.cos(this.theta));
      const gy = ground(p.x, p.z) + 1.2;
      if (p.y < gy) p.y = gy;
      c.position.copy(p);
      c.up.set(0, 1, 0);
      c.lookAt(this.target);
    } else {
      const gy = ground(this.walkPos.x, this.walkPos.z) + EYE;
      this.walkPos.y = dt ? this.walkPos.y + (gy - this.walkPos.y) * Math.min(1, dt * 8) : gy;
      c.position.copy(this.walkPos);
      c.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    }
    if (this.camTween) {
      const tw = this.camTween;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const e = ease(tw.t);
      c.position.lerpVectors(tw.pos, c.position.clone(), e);
      c.quaternion.slerpQuaternions(tw.quat, c.quaternion.clone(), e);
      if (tw.t >= 1) this.camTween = null;
    }
  }
}
