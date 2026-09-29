// 天空、远山、光照与时令（季节 × 时辰 × 天气）
import * as THREE from 'three';
import { U, MAT } from './materials.js';
import { WATER_U } from './water.js';

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop, uHorizon, uGround, uSunDir, uSunCol, uMoonDir, uCloudCol;
  uniform float uSunVis, uMoon, uStars, uTime, uCloud;
  varying vec3 vDir;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.0, s = 0.5; for (int i = 0; i < 5; i++) { a += vn(p) * s; p *= 2.03; s *= 0.5; } return a; }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.55, h), 0.75));
    col = mix(col, uGround, smoothstep(0.0, -0.12, h));
    float sd = max(dot(d, uSunDir), 0.0);
    col += uSunCol * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.35 + smoothstep(0.9994, 0.9997, sd) * 4.0) * uSunVis;
    float md = dot(d, uMoonDir);
    col += vec3(1.0, 0.96, 0.86) * smoothstep(0.99955, 0.9998, md) * uMoon * 1.6;
    col += vec3(0.55, 0.65, 0.9) * pow(max(md, 0.0), 40.0) * 0.22 * uMoon;
    vec3 sp = floor(d * 380.0);
    float st = h3(sp);
    col += vec3(step(0.9982, st)) * uStars * smoothstep(0.04, 0.3, h) * (0.55 + 0.45 * sin(uTime * 1.7 + st * 90.0));
    vec2 cp = d.xz / max(h + 0.12, 0.05);
    float c = fbm(cp * 1.3 + vec2(uTime * 0.004, 0.0));
    col = mix(col, uCloudCol, smoothstep(0.5, 0.82, c) * smoothstep(0.0, 0.25, h) * uCloud);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const MT_FRAG = /* glsl */ `
  uniform vec3 uCol, uHaze; uniform float uLayer;
  varying float vH;
  void main() {
    float k = clamp(uLayer + (1.0 - uLayer) * (1.0 - smoothstep(0.0, 1.0, vH)) * 0.75, 0.0, 1.0);
    gl_FragColor = vec4(mix(uCol, uHaze, k), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const MT_VERT = /* glsl */ `
  attribute float aH; varying float vH;
  void main() { vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

function ridge(a, seed, rough) {
  let h = 0, s = 1, f = 1;
  for (let i = 0; i < 5; i++) { h += (1 - Math.abs(Math.sin(a * f * 3 + seed * (i + 1) * 1.7 + Math.sin(a * f * 7 + seed)))) * s; s *= rough; f *= 2.2; }
  return h;
}

// 时辰基调
const TIME = {
  day: { sunEl: 40, sunAz: 150, sun: 0xfff0da, sunI: 2.7, hemiS: 0xdce6ec, hemiG: 0x6e604a, hemiI: 1.05, top: 0x9db7c9, hor: 0xe6e3d6, fog: 0xdcdfd6, dens: 0.0017, exp: 1.0, night: 0, lan: 0, stars: 0, moon: 0, cloud: 0.55, cloudC: 0xf6f4ee },
  dusk: { sunEl: 5, sunAz: 255, sun: 0xffa865, sunI: 2.0, hemiS: 0xd6b8aa, hemiG: 0x4c3c32, hemiI: 0.75, top: 0x6b7aa0, hor: 0xf1b27e, fog: 0xd2b39c, dens: 0.0021, exp: 1.08, night: 0.55, lan: 0.75, stars: 0.1, moon: 0.4, cloud: 0.6, cloudC: 0xf4c0a0 },
  night: { sunEl: 38, sunAz: 200, sun: 0x9cb2ff, sunI: 0.5, hemiS: 0x33456a, hemiG: 0x16181f, hemiI: 0.38, top: 0x071020, hor: 0x1e2b4a, fog: 0x1a2438, dens: 0.0022, exp: 1.2, night: 1, lan: 1, stars: 1, moon: 1, cloud: 0.25, cloudC: 0x2a3450 },
};
// 季节修正
const SEASON = {
  spring: { grass: [1, 1.02, 0.94], fogMul: 1, snow: 0, ice: 0, tintFog: 0xe8e0dc, deep: 0x3d6558 },
  summer: { grass: [0.86, 1.04, 0.82], fogMul: 0.9, snow: 0, ice: 0, tintFog: 0xdfe6dc, deep: 0x335e4f },
  autumn: { grass: [1.3, 1.08, 0.66], fogMul: 1.1, snow: 0, ice: 0, tintFog: 0xe6dccb, deep: 0x46604f },
  winter: { grass: [1.05, 1.08, 1.12], fogMul: 1.35, snow: 1, ice: 0.75, tintFog: 0xd8dde4, deep: 0x5a6e70 },
};

export class Atmosphere {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 16), new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color(0x6a6a5a) },
        uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uMoonDir: { value: new THREE.Vector3() },
        uCloudCol: { value: new THREE.Color() }, uSunVis: { value: 1 }, uMoon: { value: 0 }, uStars: { value: 0 }, uTime: U.uTime, uCloud: { value: 0.5 },
      },
    }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    scene.add(this.sky);

    // 远山三重
    this.mountains = [];
    [[820, 70, 0.62, 2], [1250, 150, 0.4, 5], [1800, 260, 0.18, 9]].forEach(([R, H, layer, seed]) => {
      const N = 360, pos = [], hh = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const h = H * (0.25 + 0.75 * Math.pow(ridge(a, seed, 0.55) / 2.2, 1.6));
        const x = Math.sin(a) * R, z = Math.cos(a) * R;
        pos.push(x, -30, z, x, h, z); hh.push(0, 1);
        if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aH', new THREE.Float32BufferAttribute(hh, 1));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        vertexShader: MT_VERT, fragmentShader: MT_FRAG, side: THREE.DoubleSide,
        uniforms: { uCol: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uLayer: { value: layer } },
      }));
      m.renderOrder = -9; m.frustumCulled = false;
      m.userData.layer = layer;
      scene.add(m); this.mountains.push(m);
    });
    // 远处大地
    // 远处大地：中间挖空，避开园内水面
    const far = new THREE.Mesh(new THREE.RingGeometry(285, 2900, 72, 1), new THREE.MeshLambertMaterial({ color: 0x8a9470 }));
    far.rotation.x = -Math.PI / 2; far.position.y = 0.35;
    scene.add(far); this.far = far;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    Object.assign(sc, { left: -185, right: 185, top: 185, bottom: -185, near: 10, far: 900 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.5;
    this.sun.shadow.mapSize.set(4096, 4096);
    scene.add(this.hemi, this.sun, this.sun.target);
    scene.fog = new THREE.FogExp2(0xffffff, 0.002);

    this.cur = null; this.from = null; this.to = null; this.k = 1;
    this.state = { season: 'spring', time: 'day', weather: null };
    this.set('spring', 'day', null, true);
  }

  // 由季节、时辰、天气求出目标参数
  target(season, time, weather) {
    const t = TIME[time], s = SEASON[season];
    const C = (h) => new THREE.Color(h);
    const p = {
      sunEl: t.sunEl, sunAz: t.sunAz, sun: C(t.sun), sunI: t.sunI, hemiS: C(t.hemiS), hemiG: C(t.hemiG), hemiI: t.hemiI,
      top: C(t.top), hor: C(t.hor), fog: C(t.fog), dens: t.dens * s.fogMul, exp: t.exp, night: t.night, lan: t.lan,
      stars: t.stars, moon: t.moon, cloud: t.cloud, cloudC: C(t.cloudC), grass: new THREE.Color(...s.grass),
      snow: s.snow, ice: s.ice, deep: C(s.deep), rain: 0, wind: 1,
    };
    if (time === 'day') { p.fog.lerp(C(s.tintFog), 0.5); p.hor.lerp(C(s.tintFog), 0.4); }
    if (season === 'winter') { p.top.lerp(C(0xb4bcc4), time === 'night' ? 0.1 : 0.45); p.sunI *= 0.8; p.cloud = Math.min(1, p.cloud + 0.3); }
    if (season === 'autumn' && time === 'day') p.hor.lerp(C(0xe8d8b8), 0.3);
    if (weather === 'rain') {
      p.rain = 1; p.wind = 2.2; p.sunI *= 0.35; p.hemiI *= 0.8; p.dens *= 1.9; p.cloud = 1; p.stars = 0; p.moon = 0;
      p.top.lerp(time === 'night' ? C(0x10141c) : C(0x7d858a), 0.8); p.hor.lerp(time === 'night' ? C(0x1c222c) : C(0xa4aaa8), 0.8);
      p.fog.lerp(time === 'night' ? C(0x161b24) : C(0xa9aeab), 0.8); p.cloudC = time === 'night' ? C(0x20262e) : C(0x8e9496);
    }
    if (weather === 'snow' || season === 'winter') p.wind = 0.6;
    if (weather === 'moon') { p.moon = 1.4; p.stars = 0.6; p.cloud = 0.1; }
    return p;
  }

  set(season, time, weather = null, instant = false) {
    this.state = { season, time, weather };
    const tgt = this.target(season, time, weather);
    if (instant || !this.cur) { this.cur = tgt; this.k = 1; this.apply(tgt); return; }
    this.from = this.snapshot(); this.to = tgt; this.k = 0;
  }
  snapshot() {
    const c = this.cur, o = {};
    for (const [k, v] of Object.entries(c)) o[k] = v.clone ? v.clone() : v;
    return o;
  }
  update(dt, camera) {
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / 2.2);
      const e = this.k * this.k * (3 - 2 * this.k), o = {};
      for (const [key, a] of Object.entries(this.from)) {
        const b = this.to[key];
        o[key] = a.isColor ? a.clone().lerp(b, e) : a + (b - a) * e;
      }
      this.cur = o;
      this.apply(o);
    }
    // 俯瞰时减淡雾气
    const h = camera.position.y, d = Math.hypot(camera.position.x, camera.position.z);
    const k = THREE.MathUtils.clamp(1.3 - Math.max(h - 20, 0) / 260 - Math.max(d - 250, 0) / 900, 0.42, 1);
    this.scene.fog.density = this.cur.dens * k;
    this.sky.position.copy(camera.position);
    for (const m of this.mountains) m.position.set(camera.position.x, 0, camera.position.z);
  }
  apply(p) {
    const el = THREE.MathUtils.degToRad(p.sunEl), az = THREE.MathUtils.degToRad(p.sunAz);
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    this.sun.position.copy(dir).multiplyScalar(420);
    this.sun.target.position.set(0, 0, 0);
    this.sun.color.copy(p.sun); this.sun.intensity = p.sunI;
    this.hemi.color.copy(p.hemiS); this.hemi.groundColor.copy(p.hemiG); this.hemi.intensity = p.hemiI;
    this.renderer.toneMappingExposure = p.exp;
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.fog.color.copy(p.fog);
    const su = this.sky.material.uniforms;
    su.uTop.value.copy(p.top); su.uHorizon.value.copy(p.hor);
    su.uGround.value.copy(p.fog).multiplyScalar(0.92);
    const night = p.night;
    su.uSunDir.value.copy(dir); su.uSunCol.value.copy(p.sun); su.uSunVis.value = Math.max(0, 1 - night * 1.3);
    su.uMoonDir.value.copy(night > 0.5 ? dir : new THREE.Vector3(-0.5, 0.35, -0.8).normalize());
    su.uMoon.value = p.moon; su.uStars.value = p.stars; su.uCloud.value = p.cloud; su.uCloudCol.value.copy(p.cloudC);
    for (const m of this.mountains) {
      const L = m.userData.layer;
      m.material.uniforms.uHaze.value.copy(p.hor).lerp(p.fog, 0.5);
      m.material.uniforms.uCol.value.copy(p.top).lerp(new THREE.Color(0x3c4a4a), 0.45).lerp(p.hor, 0.15 * (1 - L)).multiplyScalar(night > 0.8 ? 0.55 : 1);
    }
    this.far.material.color.copy(p.fog).lerp(new THREE.Color(0x7e8a64), 0.3 * (1 - night));
    U.uNight.value = night; U.uLantern.value = p.lan; U.uSnow.value = p.snow; U.uWind.value = p.wind;
    U.uGrassTint.value.copy(p.grass);
    MAT.lantern.emissiveIntensity = p.lan * 2.2;
    WATER_U.uSky.value.copy(p.hor).lerp(p.top, 0.35);
    WATER_U.uDeep.value.copy(p.deep).multiplyScalar(night > 0.8 ? 0.35 : 1 - night * 0.4);
    WATER_U.uSunDir.value.copy(dir); WATER_U.uSunCol.value.copy(p.sun).multiplyScalar(p.sunI / 2.7);
    WATER_U.uRain.value = p.rain; WATER_U.uIce.value = p.ice;
  }
}
