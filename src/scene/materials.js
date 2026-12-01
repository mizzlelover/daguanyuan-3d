// 材质与贴图。照片贴图来自 Poly Haven（CC0），其余为程序绘制。
import * as THREE from 'three';
import grassUrl from '../assets/tex/leafy_grass_diff.jpg';
import groundUrl from '../assets/tex/forest_ground_04_diff.jpg';
import pebbleUrl from '../assets/tex/cobblestone_floor_08_diff.jpg';
import plasterUrl from '../assets/tex/plastered_wall_02_diff.jpg';
import rockUrl from '../assets/tex/rock_boulder_dry_diff.jpg';
import rockNorUrl from '../assets/tex/rock_boulder_dry_nor.jpg';

// 全场共享的时令参数（着色器里读取）
export const U = {
  uTime: { value: 0 },
  uSnow: { value: 0 },      // 积雪 0–1
  uWind: { value: 1 },
  uNight: { value: 0 },     // 窗纸透光 0–1
  uLantern: { value: 0 },   // 灯笼 0–1
  uGrassTint: { value: new THREE.Color(1, 1, 1) },
};

export const loading = new THREE.LoadingManager();
const loader = new THREE.TextureLoader(loading);

function photo(url, repeat = 1, srgb = true) {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function canvasTex(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// 由高度函数生成颜色图与法线图
function heightTextures(w, h, heightFn, colorFn, strength = 2) {
  const H = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = heightFn(x, y);
  const col = canvas(w, h, (g) => {
    const img = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const [r, gg, b] = colorFn(i % w, (i / w) | 0, H[i]);
      img.data[i * 4] = r; img.data[i * 4 + 1] = gg; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  const nor = canvas(w, h, (g) => {
    const img = g.createImageData(w, h);
    const at = (x, y) => H[((y + h) % h) * w + ((x + w) % w)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  return [canvasTex(col), canvasTex(nor, { srgb: false })];
}

let seed = 7;
export function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
export function reseed(s) { seed = s; }
const hash2 = (a, b) => { const s = Math.sin(a * 91.7 + b * 47.3) * 43758.55; return s - Math.floor(s); };

// 筒瓦：一张图 8 垄，4 行
const [tileMap, tileNor] = heightTextures(256, 256, (x, y) => {
  const dx = (x % 32) - 16, row = Math.floor(y / 64), yy = y % 64;
  if (Math.abs(dx) < 7) {
    let hgt = 0.55 + 0.45 * Math.sqrt(1 - (dx / 7) ** 2);
    if (yy < 3) hgt -= 0.18;
    return hgt;
  }
  const e = (Math.abs(dx) - 7) / 9;
  return 0.12 + 0.1 * e * e - ((yy + 32) % 64 < 2 ? 0.06 : 0) + row * 0;
}, (x, y, hh) => {
  const cell = hash2(Math.floor(x / 32), Math.floor(y / 64));
  const v = 104 + hh * 72 + (cell - 0.5) * 24 + (hash2(x, y) - 0.5) * 10;
  return [v, v * 1.01, v * 1.04];
}, 2);

// 茅草
const [thatchMap, thatchNor] = heightTextures(256, 256, (x, y) => {
  const s = hash2(x, 0) * 0.6 + hash2(Math.floor(x / 3), 1) * 0.4;
  const band = (y % 48) / 48;
  return s * 0.6 + band * 0.4;
}, (x, y, hh) => {
  const k = hash2(x, Math.floor(y / 48)) * 0.4 + hh * 0.6;
  return [120 + k * 95, 98 + k * 80, 58 + k * 50];
}, 4);

// 隔扇门：上格心、下裙板
function drawLattice(g, w, h, emissive) {
  const wood = emissive ? '#000' : '#4a2c1f', paper = emissive ? '#ffd9a0' : '#e8dcc2';
  g.fillStyle = wood; g.fillRect(0, 0, w, h);
  const x0 = 10, x1 = w - 10, y0 = 12, y1 = h * 0.6;
  g.fillStyle = paper; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  if (!emissive) {
    g.strokeStyle = '#3d2419'; g.lineWidth = 3;
    for (let y = y0 + 14; y < y1; y += 18) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
    for (let x = x0 + 13; x < x1; x += 17) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
    g.lineWidth = 2;
    for (let y = y0 + 5; y < y1; y += 36) for (let x = x0 + 4; x < x1; x += 34) g.strokeRect(x, y, 22, 22);
  }
  g.fillStyle = emissive ? '#000' : '#5a3626';
  g.fillRect(x0, y1 + 10, x1 - x0, 18);
  g.fillRect(x0, h * 0.7, x1 - x0, h * 0.26);
  if (!emissive) { g.strokeStyle = '#7a4c34'; g.lineWidth = 2; g.strokeRect(x0 + 8, h * 0.7 + 8, x1 - x0 - 16, h * 0.26 - 16); }
}
const latticeMap = canvasTex(canvas(128, 320, (g, w, h) => drawLattice(g, w, h, false)), { repeat: false });
const latticeEmis = canvasTex(canvas(128, 320, (g, w, h) => drawLattice(g, w, h, true)), { repeat: false });

// 植物贴片（带透明）
function leafCard(w, h, draw) { return canvasTex(canvas(w, h, draw), { repeat: false }); }
const bambooLeaf = leafCard(256, 256, (g) => {
  for (let i = 0; i < 70; i++) {
    const x = 20 + rand() * 216, y = 20 + rand() * 200, a = Math.PI * (0.35 + rand() * 0.3) * (rand() < 0.5 ? 1 : -1) + Math.PI / 2;
    const L = 34 + rand() * 30, W = 5 + rand() * 3;
    g.save(); g.translate(x, y); g.rotate(a);
    const c = 60 + rand() * 50;
    g.fillStyle = `rgb(${c * 0.55},${c + 30},${c * 0.5})`;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, W, L, 0); g.quadraticCurveTo(L * 0.5, -W, 0, 0); g.fill();
    g.restore();
  }
});
const willowCard = leafCard(128, 512, (g, w, h) => {
  for (let i = 0; i < 26; i++) {
    let x = 6 + rand() * (w - 12);
    const len = h * (0.55 + rand() * 0.45), bend = (rand() - 0.5) * 16;
    g.strokeStyle = 'rgba(120,130,90,0.9)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + bend, len / 2, x + bend * 0.4, len); g.stroke();
    for (let y = 6; y < len; y += 6 + rand() * 4) {
      const t = y / len, xx = x + bend * (2 * t * (1 - t)) + bend * 0.4 * t * t;
      const c = 200 + rand() * 50;
      g.fillStyle = `rgb(${c},${c + 5},${c * 0.82})`;
      g.save(); g.translate(xx, y); g.rotate((rand() < 0.5 ? -1 : 1) * (0.4 + rand() * 0.5));
      g.beginPath(); g.ellipse(4, 0, 5, 1.6, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
});
const reedCard = leafCard(128, 256, (g, w, h) => {
  for (let i = 0; i < 16; i++) {
    const x = 10 + rand() * (w - 20), top = 20 + rand() * 70, lean = (rand() - 0.5) * 30;
    g.strokeStyle = `rgb(${120 + rand() * 40},${125 + rand() * 30},${80 + rand() * 20})`; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, (h + top) / 2, x + lean, top); g.stroke();
    g.fillStyle = 'rgba(236,228,206,0.95)';
    for (let k = 0; k < 14; k++) { g.beginPath(); g.ellipse(x + lean + (rand() - 0.5) * 8, top + k * 2.4, 3 + rand() * 2, 2, 0.3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(110,130,70,0.95)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, h - 30 - rand() * 60); g.quadraticCurveTo(x + 18 * (rand() - 0.3), h - 90, x + 26 * (rand() - 0.5), h - 110); g.stroke();
  }
});
const bananaCard = leafCard(128, 512, (g, w, h) => {
  g.fillStyle = '#e4f0c8';
  g.beginPath(); g.moveTo(w / 2, 4);
  g.bezierCurveTo(w - 2, h * 0.2, w - 2, h * 0.8, w / 2, h - 4);
  g.bezierCurveTo(2, h * 0.8, 2, h * 0.2, w / 2, 4); g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) { const y = 60 + rand() * (h - 120), s = rand() < 0.5 ? -1 : 1; g.fillRect(w / 2 + s * 8, y, s * 70, 2); }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(160,180,120,1)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2, h - 4); g.stroke();
  g.strokeStyle = 'rgba(190,210,150,0.9)'; g.lineWidth = 1;
  for (let y = 20; y < h - 20; y += 7) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(6, y + 16); g.moveTo(w / 2, y); g.lineTo(w - 6, y + 16); g.stroke(); }
});

// 粒子贴图
export const sprites = {
  glow: canvasTex(canvas(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,230,180,1)'); r.addColorStop(0.25, 'rgba(255,170,90,0.55)'); r.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }), { repeat: false }),
  petal: canvasTex(canvas(32, 32, (g) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(16, 16, 12, 7, 0.5, 0, 7); g.fill();
  }), { repeat: false }),
  dot: canvasTex(canvas(32, 32, (g) => {
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  }), { repeat: false }),
  streak: canvasTex(canvas(8, 64, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 64);
    l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(255,255,255,0.8)');
    g.fillStyle = l; g.fillRect(3, 0, 2, 64);
  }), { repeat: false }),
};

// ---------- 室内饰面：木地板、壁纸、地毯、挂画、田垄 ----------
const floorTex = canvasTex(canvas(256, 256, (g, w, h) => {
  g.fillStyle = '#7d5638'; g.fillRect(0, 0, w, h);
  for (let row = 0; row < 8; row++) {
    const y = row * 32, off = (row % 2) * 64;
    g.fillStyle = `rgb(${104 + (row % 3) * 9},${70 + (row % 2) * 7},${45 + (row % 4) * 4})`;
    g.fillRect(0, y + 1, w, 30);
    g.strokeStyle = '#4d311f88'; g.lineWidth = 1;
    for (let x = -off; x < w; x += 128) { g.beginPath(); g.moveTo(x + 64, y); g.lineTo(x + 64, y + 32); g.stroke(); }
    g.strokeStyle = '#00000018';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0, y + 6 + k * 7); g.bezierCurveTo(70, y + 4 + k * 7, 160, y + 9 + k * 7, w, y + 5 + k * 7); g.stroke(); }
  }
}), { repeat: true });

const brickTex = canvasTex(canvas(256, 256, (g, w, h) => {
  g.fillStyle = '#6f6a60'; g.fillRect(0, 0, w, h);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const off = (row % 2) * 16, v = 100 + ((row * 7 + col * 13) % 5) * 7;
    g.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
    g.fillRect(col * 32 + off, row * 32, 30, 30);
  }
}), { repeat: true });

const paperTex = canvasTex(canvas(256, 256, (g, w, h) => {
  g.fillStyle = '#ecdfc4'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) { g.fillStyle = '#c9b48e55'; g.fillRect(x, 0, 2, h); }
  for (let i = 0; i < 900; i++) {
    const x = rand() * w, y = rand() * h;
    g.fillStyle = `rgba(120,96,60,${0.02 + rand() * 0.05})`;
    g.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
  }
}), { repeat: true });

const rugTex = canvasTex(canvas(256, 256, (g, w, h) => {
  g.fillStyle = '#7a2a2a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d6b47a'; g.lineWidth = 8; g.strokeRect(9, 9, w - 18, h - 18);
  g.strokeStyle = '#c49a58'; g.lineWidth = 2; g.strokeRect(23, 23, w - 46, h - 46);
  g.fillStyle = '#b98e52';
  for (let x = 40; x < w - 30; x += 40) for (let y = 40; y < h - 30; y += 40) {
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore();
  }
}), { repeat: false });

const scrollTex = canvasTex(canvas(256, 384, (g, w, h) => {
  g.fillStyle = '#e8ddc4'; g.fillRect(0, 0, w, h);
  const grd = g.createLinearGradient(0, 30, 0, h - 30);
  grd.addColorStop(0, '#b8c4bb'); grd.addColorStop(0.55, '#8fa59a'); grd.addColorStop(1, '#c8c7ae');
  g.fillStyle = grd;
  g.beginPath(); g.moveTo(18, h * 0.58);
  for (let x = 18; x <= w - 18; x += 16) g.lineTo(x, h * 0.55 - Math.abs(Math.sin(x * 0.075)) * 90 - Math.sin(x * 0.21) * 20);
  g.lineTo(w - 18, h * 0.72); g.lineTo(18, h * 0.72); g.closePath(); g.fill();
  g.fillStyle = '#4f5f5588';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(40 + rand() * 180, h * 0.62 - rand() * 60, 5 + rand() * 12, 0, 7); g.fill(); }
  g.strokeStyle = '#8a7a5e'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
}), { repeat: false });

const cropTex = canvasTex(canvas(128, 128, (g, w, h) => {
  g.fillStyle = '#7e8c4e'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 12) {
    g.fillStyle = x % 24 ? '#93a85c' : '#6c7c40'; g.fillRect(x, 0, 6, h);
    g.strokeStyle = '#d8c46a55'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + 3, 0); g.lineTo(x + 3, h); g.stroke();
  }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(230,214,140,${rand() * 0.4})`; g.fillRect(rand() * w, rand() * h, 1, 3); }
}), { repeat: true });

// 匾额：一张图集，每格 512×128，右起横书
export const PLAQUES = ['省亲别墅', '顾恩思义', '大观楼', '潇湘馆', '怡红快绿', '蘅芷清芬', '稻香村', '秋爽斋', '藕香榭', '栊翠庵',
  '凸碧山庄', '凹晶溪馆', '暖香坞', '缀锦楼', '滴翠亭', '沁芳', '红香圃', '蓼汀花溆', '芦雪广', '缀锦阁', '含芳阁', '晓翠堂', '沁芳闸', '曲径通幽', '杏帘在望', '大观园'];
const PL_ROWS = Math.ceil(PLAQUES.length / 2);
const plaqueCanvas = canvas(1024, PL_ROWS * 128, (g) => {
  PLAQUES.forEach((text, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 128;
    const imperial = i < 3;
    g.fillStyle = imperial ? '#1f3a5a' : '#2b1f18'; g.fillRect(x + 4, y + 4, 504, 120);
    g.strokeStyle = '#b8923a'; g.lineWidth = 8; g.strokeRect(x + 10, y + 10, 492, 108);
    g.fillStyle = '#e2bf6a';
    const n = text.length, fs = Math.min(84, 440 / n);
    g.font = `bold ${fs}px "Kaiti SC","STKaiti","KaiTi","BiauKai","Songti SC","Noto Serif SC",serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < n; k++) g.fillText(text[k], x + 256 + ((n - 1) / 2 - k) * (440 / n), y + 66);
  });
});
export const plaqueTex = canvasTex(plaqueCanvas, { repeat: false });
export function plaqueUV(text) {
  const i = Math.max(0, PLAQUES.indexOf(text));
  const u0 = (i % 2) * 0.5, v1 = 1 - Math.floor(i / 2) / PL_ROWS;
  return [u0, v1 - 1 / PL_ROWS, u0 + 0.5, v1];
}

// 着色器补丁：积雪、风动、三向投影
const SNOW_FRAG = `
  float snowK = uSnow * smoothstep(0.3, 0.85, vWN.y);
  // 斜向、不可公度的低频起伏（原 sin(x)·sin(z) 在俯瞰时成规则方格）
  snowK *= 0.88 + 0.07 * sin(vWP.x * 0.31 + vWP.z * 0.17) * sin(vWP.z * 0.27 - vWP.x * 0.12 + vWP.y)
               + 0.05 * sin(vWP.x * 1.13 - vWP.z * 0.71 + vWP.y * 0.9) * sin(vWP.z * 1.37 + vWP.x * 0.53);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.96), clamp(snowK, 0.0, 1.0));`;

export function patch(mat, opt = {}) {
  const { snow = false, wind = 0, tri = 0, grass = false, lattice = false, droop = false } = opt;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWN; varying vec3 vWP; uniform float uTime; uniform float uWind;
        ${grass ? 'attribute float aGrass; varying float vGrass;' : ''}
        ${droop ? 'attribute float aDroop;' : ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wn0 = mat3(instanceMatrix) * wn0;
        #endif
        vWN = normalize(mat3(modelMatrix) * wn0);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${grass ? 'vGrass = aGrass;' : ''}
        ${wind ? `{
          vec3 base = vec3(0.0);
          #ifdef USE_INSTANCING
            base = instanceMatrix[3].xyz;
          #endif
          float ph = dot(base.xz, vec2(0.21, 0.13));
          float hh = ${droop ? '0.2 + aDroop' : 'max(position.y, 0.0)'};
          float sway = ${wind.toFixed(3)} * uWind * hh;
          transformed.x += sin(uTime * 1.4 + ph) * sway + sin(uTime * 3.7 + ph * 2.0 + position.y) * sway * 0.3;
          transformed.z += cos(uTime * 1.1 + ph * 1.3) * sway * 0.7;
        }` : ''}`)
      .replace('#include <project_vertex>', `
        vec4 wp0 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0;
        #endif
        vWP = (modelMatrix * wp0).xyz;
        #include <project_vertex>`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWN; varying vec3 vWP; uniform float uSnow; uniform float uNight; uniform float uLantern; uniform vec3 uGrassTint;
        ${grass ? 'varying float vGrass;' : ''}`)
      .replace('#include <map_fragment>', tri ? `{
          vec3 bw = pow(abs(vWN), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
          vec2 s = vec2(${tri.toFixed(3)});
          vec4 tc = texture2D(map, vWP.zy * s) * bw.x + texture2D(map, vWP.xz * s) * bw.y + texture2D(map, vWP.xy * s) * bw.z;
          diffuseColor *= tc;
        }` : '#include <map_fragment>')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${grass ? 'diffuseColor.rgb *= mix(vec3(1.0), uGrassTint, vGrass);' : ''}
        ${snow ? SNOW_FRAG : ''}`)
      .replace('#include <emissivemap_fragment>', lattice
        ? '#include <emissivemap_fragment>\n totalEmissiveRadiance *= uNight;'
        : '#include <emissivemap_fragment>');
  };
  mat.customProgramCacheKey = () => JSON.stringify(opt);
  return mat;
}

const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

const plasterMap = photo(plasterUrl, 1);
const stoneMap = photo(plasterUrl, 1);
const pebbleMap = photo(pebbleUrl, 1);
const rockMap = photo(rockUrl, 1);
const rockNor = photo(rockNorUrl, 1, false);
export const grassMap = photo(grassUrl, 1);
export const groundMap = photo(groundUrl, 1);

export const MAT = {
  tile: std({ color: 0x9aa1a8, map: tileMap, normalMap: tileNor, roughness: 0.82 }, { snow: true }),
  tileGreen: std({ color: 0x5f9a72, map: tileMap, normalMap: tileNor, roughness: 0.42 }, { snow: true }),
  thatch: std({ color: 0xffffff, map: thatchMap, normalMap: thatchNor, roughness: 1 }, { snow: true }),
  under: std({ color: 0x5a3a2c, roughness: 0.9 }),
  eave: std({ color: 0x45484d, roughness: 0.8 }, { snow: true }),
  ridge: std({ color: 0x55595f, roughness: 0.75 }, { snow: true }),
  colRed: std({ color: 0x8e3024, roughness: 0.55 }),
  colDark: std({ color: 0x4e3024, roughness: 0.65 }),
  beam: std({ color: 0x35534f, roughness: 0.7 }),
  wood: std({ color: 0x6a4630, roughness: 0.8 }, { snow: true }),
  plaster: std({ color: 0xf2eee6, map: plasterMap, roughness: 0.95 }, { snow: true }),
  mud: std({ color: 0xc49a5e, map: plasterMap, roughness: 1 }, { snow: true }),
  soil: std({ color: 0x6b5238, map: plasterMap, roughness: 1 }, { snow: true }),
  road: std({ color: 0xa18a67, map: plasterMap, roughness: 1 }, { snow: true }),
  temple: std({ color: 0xa8543e, map: plasterMap, roughness: 0.95 }, { snow: true }),
  stone: std({ color: 0xdedad2, map: stoneMap, roughness: 0.75 }, { snow: true }),
  stoneGrey: std({ color: 0x8e908c, map: stoneMap, roughness: 0.9 }, { snow: true }),
  tiger: std({ color: 0xcfc6b6, map: rockMap, roughness: 0.95 }, { snow: true }),
  paving: std({ color: 0xd4ccbc, map: pebbleMap, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { snow: true }),
  lattice: std({ color: 0xffffff, map: latticeMap, emissive: 0xffb866, emissiveMap: latticeEmis, emissiveIntensity: 1.6, roughness: 0.8 }, { lattice: true }),
  bamboo: std({ color: 0xa39455, roughness: 0.7 }, { snow: true }),
  brook: std({ color: 0x4d7069, roughness: 0.16, emissive: 0x1c2c2e }),
  plaque: new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.55 }),
  lantern: new THREE.MeshStandardMaterial({ color: 0xb8301f, emissive: 0xff5a28, emissiveIntensity: 0, roughness: 0.6 }),
  rock: std({ color: 0x9c9587, map: rockMap, normalMap: rockNor, roughness: 0.95 }, { snow: true, tri: 0.35 }),
  bark: std({ color: 0x5a4a3e, roughness: 1 }, { snow: true }),
  foliage: std({ color: 0xffffff, roughness: 0.92 }, { snow: true, wind: 0.012 }),
  bambooLeaf: std({ map: bambooLeaf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 }, { wind: 0.03 }),
  willow: std({ map: willowCard, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }, { wind: 0.05, droop: true }),
  reed: std({ map: reedCard, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95 }, { wind: 0.06 }),
  banana: std({ map: bananaCard, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7 }, { wind: 0.02 }),
  culm: std({ color: 0x6f8f4a, roughness: 0.6 }, { wind: 0.012 }),
  flower: std({ color: 0xffffff, roughness: 0.8 }, { wind: 0.02 }),
  lotus: std({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide }),
  terrain: std({ vertexColors: true, map: grassMap, roughness: 0.97 }, { snow: true, grass: true }),
  field: std({ vertexColors: true, map: groundMap, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { snow: true }),
  // 室内
  floorWood: std({ color: 0xffffff, map: floorTex, roughness: 0.58 }),
  floorBrick: std({ color: 0xffffff, map: brickTex, roughness: 0.86 }),
  paperWall: std({ color: 0xffffff, map: paperTex, roughness: 0.96 }),
  lacquer: std({ color: 0x72251e, roughness: 0.42 }),
  lacquerBlack: std({ color: 0x2b211c, roughness: 0.4 }),
  gold: std({ color: 0xc9a45a, metalness: 0.62, roughness: 0.32 }),
  brass: std({ color: 0x8b6b3e, metalness: 0.68, roughness: 0.38 }),
  porcelain: std({ color: 0xe8eef0, roughness: 0.16 }),
  celadon: std({ color: 0x93b0a2, roughness: 0.25 }),
  silkRed: std({ color: 0xa83c38, roughness: 0.86 }),
  silkPink: std({ color: 0xdca4a6, roughness: 0.88 }),
  silkGreen: std({ color: 0x6f8f78, roughness: 0.88 }),
  silkBlue: std({ color: 0x637b95, roughness: 0.88 }),
  silkWhite: std({ color: 0xf0e8da, roughness: 0.9 }),
  silkGold: std({ color: 0xc7a468, roughness: 0.8 }),
  bookBlue: std({ color: 0x405c74, roughness: 0.86 }),
  bookTan: std({ color: 0xb29a6e, roughness: 0.86 }),
  bookGreen: std({ color: 0x59705a, roughness: 0.86 }),
  ink: std({ color: 0x1b1815, roughness: 0.4 }),
  candle: std({ color: 0xf3e6c8, emissive: 0xffb45a, emissiveIntensity: 0.55, roughness: 0.7 }),
  mirror: std({ color: 0xc9d6d2, metalness: 0.35, roughness: 0.2 }),
  painting: std({ color: 0xffffff, map: scrollTex, roughness: 0.92 }),
  rugRed: std({ color: 0xffffff, map: rugTex, roughness: 0.95 }),
  rugGreen: std({ color: 0x9bb09a, map: rugTex, roughness: 0.95 }),
  crop: std({ color: 0xffffff, map: cropTex, roughness: 1 }, { snow: true }),
  person: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
};
MAT.lantern.userData.glow = true;
