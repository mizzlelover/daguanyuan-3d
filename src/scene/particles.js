// 天气粒子（落花、雪、落叶、雨、萤火）与灯笼光晕。运动全在 GPU 中计算。
import * as THREE from 'three';
import { U, sprites } from './materials.js';

const KINDS = { none: 0, petals: 1, snow: 2, leaves: 3, rain: 4, fireflies: 5 };
const BOX = new THREE.Vector3(90, 36, 90);

const VERT = /* glsl */ `
  uniform float uTime, uKind, uSize, uWind, uFade;
  uniform vec3 uCam, uBox;
  attribute vec4 aSeed;
  varying float vA; varying vec3 vC; varying float vRot;
  void main() {
    vec3 p = aSeed.xyz * uBox;
    float t = uTime;
    vec3 vel = vec3(0.0);
    if (uKind < 1.5) { vel = vec3(0.6 * uWind, -0.9, 0.3); p.x += sin(t * 1.3 + aSeed.w * 20.0) * 1.2; }
    else if (uKind < 2.5) { vel = vec3(0.25 * uWind, -1.1, 0.1); p.x += sin(t * 0.7 + aSeed.w * 30.0) * 0.8; }
    else if (uKind < 3.5) { vel = vec3(0.9 * uWind, -1.4, 0.4); p.xz += vec2(sin(t * 2.0 + aSeed.w * 10.0), cos(t * 1.7 + aSeed.w * 7.0)) * 1.5; }
    else if (uKind < 4.5) { vel = vec3(1.2 * uWind, -16.0, 0.4); }
    else { vel = vec3(0.0); p += vec3(sin(t * 0.4 + aSeed.w * 40.0), sin(t * 0.9 + aSeed.w * 12.0) * 0.3, cos(t * 0.5 + aSeed.w * 23.0)) * 2.5; }
    p += vel * t;
    // 以相机为中心循环
    vec3 base = uCam - uBox * 0.5;
    if (uKind > 4.5) base.y = uCam.y - 6.0;
    p = mod(p - base, uBox) + base;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float s = uSize * (uKind > 3.5 && uKind < 4.5 ? 2.2 : 1.0);
    gl_PointSize = s * (300.0 / -mv.z);
    vA = smoothstep(0.0, 6.0, -mv.z) * (1.0 - smoothstep(30.0, 45.0, -mv.z)) * uFade;
    if (uKind > 4.5) vA *= 0.6 + 0.4 * sin(t * 3.0 + aSeed.w * 50.0);
    vRot = aSeed.w * 6.28 + t * (uKind < 3.5 ? 1.5 : 0.0);
    vC = uKind < 1.5 ? mix(vec3(1.0, 0.78, 0.84), vec3(1.0, 0.94, 0.95), fract(aSeed.w * 7.0))
       : uKind < 2.5 ? vec3(1.0)
       : uKind < 3.5 ? mix(vec3(0.85, 0.45, 0.15), vec3(0.75, 0.6, 0.25), fract(aSeed.w * 5.0))
       : uKind < 4.5 ? vec3(0.8, 0.85, 0.9)
       : vec3(0.85, 1.0, 0.45);
  }`;
const FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform float uKind;
  varying float vA; varying vec3 vC; varying float vRot;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float c = cos(vRot), s = sin(vRot);
    if (uKind < 3.5) uv = mat2(c, -s, s, c) * uv;
    vec4 t = texture2D(uMap, uv + 0.5);
    float a = t.a * vA * (uKind > 3.5 && uKind < 4.5 ? 0.45 : 0.95);
    if (a < 0.02) discard;
    gl_FragColor = vec4(vC * (uKind > 4.5 ? 1.6 : 1.0), a);
  }`;

export class Weather {
  constructor(scene) {
    const N = 3200, seeds = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) seeds[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      uniforms: { uTime: U.uTime, uWind: U.uWind, uFade: { value: 1 }, uKind: { value: 0 }, uSize: { value: 1 }, uCam: { value: new THREE.Vector3() }, uBox: { value: BOX }, uMap: { value: sprites.petal } },
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.layers.set(1);
    this.geo = g; this.N = N;
    scene.add(this.points);
    this.set('none');
  }
  set(kind) {
    const k = KINDS[kind] ?? 0;
    this.kind = kind;
    this.mat.uniforms.uKind.value = k;
    const cfg = { 0: [0, sprites.dot, 1], 1: [700, sprites.petal, 0.55], 2: [2600, sprites.dot, 0.42], 3: [450, sprites.petal, 0.7], 4: [3200, sprites.streak, 0.55], 5: [160, sprites.dot, 0.5] }[k];
    this.geo.setDrawRange(0, cfg[0]);
    this.mat.uniforms.uMap.value = cfg[1];
    this.mat.uniforms.uSize.value = cfg[2];
    this.mat.blending = k === 5 ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.points.visible = k > 0;
  }
  update(camera, groundY = 0) {
    this.mat.uniforms.uCam.value.copy(camera.position);
    // 高空俯瞰时淡去近身粒子
    const h = camera.position.y - groundY, heavy = this.kind === 'snow' || this.kind === 'rain';
    this.mat.uniforms.uFade.value = Math.max(heavy ? 0.35 : 0, Math.min(1, 1 - (h - 30) / 70));
  }
}

// 灯笼光晕
export function buildGlows(list) {
  const g = new THREE.BufferGeometry().setFromPoints(list);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uMap: { value: sprites.glow }, uLantern: U.uLantern },
    vertexShader: `uniform float uLantern; varying float vA;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = 5.5 * (600.0 / -mv.z) ; vA = uLantern; }`,
    fragmentShader: `uniform sampler2D uMap; varying float vA;
      void main() { vec4 t = texture2D(uMap, gl_PointCoord); if (vA < 0.01) discard; gl_FragColor = vec4(t.rgb * vA * 0.9, t.a * vA); }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.layers.set(1);
  return p;
}

// 村舍炊烟：每根烟囱四缕，升起、扩散、淡去后循环
export class ChimneySmoke {
  constructor(list) {
    this.group = new THREE.Group();
    this.group.name = 'chimneySmoke';
    this.puffs = [];
    for (const [x, y, z] of list) for (let k = 0; k < 4; k++) {
      const mat = new THREE.SpriteMaterial({ map: sprites.dot, color: 0x76736c, transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(mat);
      s.center.set(0.5, 0.18);
      s.layers.set(1);
      this.group.add(s);
      this.puffs.push({ s, mat, x, y, z, phase: k / 4 + Math.random() * 0.12, sway: Math.random() * 6.28, rate: 0.9 + Math.random() * 0.2 });
    }
  }
  update(dt, t) {
    for (const p of this.puffs) {
      const life = (t * 0.1 * p.rate + p.phase) % 1;
      p.s.position.set(
        p.x + Math.sin(life * 6.283 + p.sway) * 0.3 + life * life * 1.5 * U.uWind.value,
        p.y + life * 5.0,
        p.z + Math.cos(life * 4.1 + p.sway) * 0.26 + life * 0.45,
      );
      const sz = 1.0 + life * 2.6;
      p.s.scale.set(sz * 1.15, sz, 1);
      p.mat.opacity = 0.68 * Math.min(1, life / 0.1) * (1 - Math.max(0, (life - 0.55) / 0.45));
    }
  }
}

export const buildChimneySmoke = (list) => new ChimneySmoke(list);

// 时令对应的默认天气
export function weatherFor(season, time, weather) {
  if (weather) return weather === 'moon' ? (season === 'summer' ? 'fireflies' : 'none') : weather;
  if (season === 'spring') return time === 'night' ? 'none' : 'petals';
  if (season === 'summer') return time === 'day' ? 'none' : 'fireflies';
  if (season === 'autumn') return time === 'night' ? 'none' : 'leaves';
  return 'snow';
}
