// 室内陈设：各厅堂的家具、帷帐、灯具，以及入室镜位与室内灯光。
// 在 hall() 的局部坐标系中搭建（正面 +z，地坪 y=base），再由 Builder 合并。
import * as THREE from 'three';
import { INTERIORS } from '../data/interiors.js';

export const ROOMS = {};   // siteId -> { data, pos, yaw, pitch, lightPos, site }
const UP = new THREE.Vector3(0, 1, 0);

// ---------- 小件 ----------
function table(b, base, x, z, h = 0.8, key = 'wood', legKey = 'wood', w = 1.16, d = 0.62) {
  b.box(key, w, 0.07, d, x, base + h - 0.07, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(legKey, 0.045, h - 0.07, x + sx * (w / 2 - 0.1), base, z + sz * (d / 2 - 0.1), 6);
}
function chair(b, key = 'wood') {
  b.box(key, 0.48, 0.06, 0.44, 0, 0.44, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(key, 0.028, 0.44, sx * 0.18, 0, sz * 0.16, 5);
  for (const sx of [-1, 1]) b.cyl(key, 0.03, 0.55, sx * 0.2, 0.44, -0.19, 5);
  b.box(key, 0.44, 0.08, 0.05, 0, 0.94, -0.19);
  b.box(key, 0.44, 0.22, 0.03, 0, 0.7, -0.19);
}
function stool(b, r = 0.24, h = 0.45, key = 'wood') {
  b.cyl(key, r, 0.06, 0, h - 0.06, 0, 12);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; b.cyl(key, 0.025, h - 0.06, Math.sin(a) * r * 0.6, 0, Math.cos(a) * r * 0.6, 5); }
}
function vase(b, x, z, y, kind = 'porcelain', h = 0.42) {
  b.cyl(kind, h * 0.25, h, x, y, z, 12, h * 0.4);
  b.cyl(kind, h * 0.18, 0.05, x, y + h, z, 10, h * 0.34);
  b.cyl('ink', 0.012, h * 0.7, x, y + h, z, 4);
  for (let i = 0; i < 4; i++) b.cyl('bookGreen', 0.008, h * 0.5, x + (i - 1.5) * 0.06, y + h * 0.8, z + (i % 2) * 0.04, 4);
}
function flowers(b, x, z, y, color = 'silkPink', n = 9, spread = 0.28, h = 0.55) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.399, r = spread * ((i % 5) / 5), xx = x + Math.cos(a) * r, zz = z + Math.sin(a) * r, hh = h * (0.65 + (i % 4) * 0.12);
    b.cyl('bookGreen', 0.006, hh, xx, y, zz, 3);
    b.cyl(color, 0.05, 0.03, xx, y + hh, zz, 8, 0.06);
  }
}
function books(b, x, z, y, n = 5, key = 'bookBlue') {
  for (let i = 0; i < n; i++) b.box(i % 3 ? key : i % 2 ? 'bookTan' : 'bookGreen', 0.26, 0.055, 0.18, x + (i % 2) * 0.02, y + i * 0.056, z);
}
function brushpot(b, x, z, y) {
  b.cyl('celadon', 0.08, 0.2, x, y, z, 10);
  for (let i = 0; i < 7; i++) { const a = i * 1.1; b.cyl('wood', 0.008, 0.42, x + Math.cos(a) * 0.04, y + 0.12, z + Math.sin(a) * 0.04, 3); }
}
function inkstone(b, x, z, y) { b.box('lacquerBlack', 0.24, 0.04, 0.16, x, y, z); b.box('ink', 0.14, 0.015, 0.09, x, y + 0.045, z); }
function paper(b, x, z, y) { b.box('silkWhite', 0.38, 0.008, 0.26, x, y, z, 0.08); }
function teaSet(b, x, z, y) {
  b.cyl('porcelain', 0.09, 0.1, x, y, z, 10); b.cyl('porcelain', 0.05, 0.035, x + 0.18, y, z + 0.04, 8); b.cyl('porcelain', 0.05, 0.035, x - 0.14, y, z + 0.08, 8);
}
function lamp(b, x, z, y, h = 0.9) {
  b.cyl('lacquerBlack', 0.05, h, x, y, z, 6);
  b.cyl('silkRed', 0.16, 0.22, x, y + h, z, 8, 0.12);
  b.cyl('candle', 0.035, 0.08, x, y + h + 0.02, z, 6);
}
function hangingLantern(b, x, z, y) {
  b.cyl('wood', 0.012, 0.6, x, y - 0.6, z, 4);
  b.cyl('candle', 0.13, 0.2, x, y - 0.82, z, 8, 0.09);
  b.cyl('silkRed', 0.15, 0.05, x, y - 0.61, z, 8);
}
function screen(b, x, z, y, rot, w = 2.2, h = 1.8, panels = 3) {
  b.push(x, y, z, rot);
  for (let i = 0; i < panels; i++) {
    const pw = w / panels, px = -w / 2 + pw * (i + 0.5);
    b.box('lacquerBlack', pw - 0.04, h, 0.07, px, 0.18, 0);
    b.box('painting', pw - 0.16, h - 0.22, 0.075, px, 0.29, 0.005);
    b.box('wood', pw - 0.04, 0.18, 0.12, px, 0, 0);
  }
  b.pop();
}
function shelf(b, x, z, y, rot, w = 2.2, h = 2.1, d = 0.34) {
  b.push(x, y, z, rot);
  b.box('lacquerBlack', w, h, 0.05, 0, 0, -d / 2);
  for (const sx of [-1, 1]) b.box('lacquerBlack', 0.06, h, d, sx * (w / 2 - 0.03), 0, 0);
  for (let k = 0; k < 5; k++) {
    b.box('lacquerBlack', w, 0.045, d, 0, 0.08 + k * (h - 0.15) / 4.6, 0);
    if (k < 4) for (let i = 0; i < 7; i++) {
      const bw = (w - 0.2) / 7, key = ['bookBlue', 'bookTan', 'bookGreen'][(i + k) % 3];
      b.box(key, bw - 0.03, 0.2 + ((i * 3 + k) % 3) * 0.035, 0.17, -w / 2 + 0.1 + bw * (i + 0.5), 0.105 + k * (h - 0.15) / 4.6, 0.02);
    }
  }
  b.pop();
}
function scroll(b, x, y, z, w, h, rot = 0) {
  b.push(x, y, z, rot);
  b.box('wood', w + 0.1, 0.05, 0.05, 0, h + 0.02, 0);
  b.box('wood', w + 0.1, 0.05, 0.05, 0, -0.03, 0);
  b.box('painting', w, h, 0.025, 0, 0, 0);
  b.pop();
}
function bed(b, x, z, y, rot, o = {}) {
  const w = o.w ?? 1.65, d = o.d ?? 2.15, curtain = o.curtain || 'silkRed', canopy = o.canopy !== false;
  b.push(x, y, z, rot);
  b.box('wood', w + 0.16, 0.3, d + 0.12, 0, 0, 0);
  b.box('silkWhite', w - 0.06, 0.16, d - 0.12, 0, 0.3, -0.02);
  b.box(o.quilt || 'silkRed', w - 0.03, 0.12, d * 0.62, 0, 0.42, d * 0.14);
  b.box('silkWhite', w * 0.55, 0.12, 0.34, 0, 0.46, -d * 0.33);
  if (canopy) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl('wood', 0.045, 2.05, sx * (w / 2 + 0.03), 0.3, sz * (d / 2), 6);
    b.box('wood', w + 0.18, 0.1, d + 0.14, 0, 2.3, 0);
    b.box('silkWhite', w + 0.22, 0.06, d + 0.18, 0, 2.38, 0);
    for (const sx of [-1, 1]) b.box(curtain, 0.06, 1.55, d * 0.75, sx * (w / 2 + 0.05), 0.72, d * 0.04);
    b.box(curtain, w * 0.66, 0.3, 0.06, 0, 2.1, d / 2 + 0.02);
    b.box('silkGold', w + 0.3, 0.07, 0.07, 0, 2.02, d / 2 + 0.04);
  }
  b.pop();
}
function daybed(b, x, z, y, rot, mat = 'silkGreen') {
  b.push(x, y, z, rot);
  b.box('wood', 1.8, 0.35, 0.8, 0, 0, 0);
  b.box(mat, 1.7, 0.12, 0.72, 0, 0.35, 0);
  b.box('silkWhite', 0.32, 0.1, 0.4, 0, 0.47, -0.2);
  b.box('wood', 0.05, 0.6, 0.08, -0.85, 0.35, -0.33);
  b.box('wood', 0.05, 0.6, 0.08, 0.85, 0.35, -0.33);
  b.pop();
}
function brazier(b, x, z, y) {
  b.cyl('brass', 0.3, 0.12, x, y + 0.22, z, 14, 0.38);
  b.cyl('brass', 0.12, 0.25, x, y, z, 10, 0.16);
  b.cyl('candle', 0.24, 0.06, x, y + 0.32, z, 12);
  for (let i = 0; i < 5; i++) b.box('ink', 0.1, 0.05, 0.1, x + Math.cos(i * 1.3) * 0.12, y + 0.34, z + Math.sin(i * 1.3) * 0.12);
}
function incense(b, x, z, y) {
  b.cyl('brass', 0.16, 0.08, x, y + 0.16, z, 12, 0.2);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; b.cyl('brass', 0.02, 0.18, x + Math.cos(a) * 0.1, y, z + Math.sin(a) * 0.1, 4); }
  for (let i = 0; i < 3; i++) b.cyl('wood', 0.005, 0.35, x + (i - 1) * 0.03, y + 0.2, z, 3, 0.002);
}
function qin(b, x, z, y, rot) {
  b.push(x, y + 0.72, z, rot);
  b.box('lacquerBlack', 1.1, 0.06, 0.22, 0, 0, 0);
  for (let i = 0; i < 7; i++) b.box('silkWhite', 1.02, 0.004, 0.006, 0, 0.065, -0.09 + i * 0.03);
  b.pop();
  b.box('wood', 0.9, 0.72, 0.3, x, y, z);
}
function goBoard(b, x, z, y) {
  b.box('wood', 0.52, 0.1, 0.52, x, y + 0.36, z);
  for (let i = 0; i < 5; i++) { b.box('ink', 0.48, 0.006, 0.01, x, y + 0.47, z - 0.2 + i * 0.1); b.box('ink', 0.01, 0.006, 0.48, x - 0.2 + i * 0.1, y + 0.47, z); }
  for (const [dx, dz] of [[-0.08, 0.1], [0.12, -0.02], [0.04, 0.18], [-0.16, -0.12]]) b.cyl(dz > 0 ? 'ink' : 'porcelain', 0.035, 0.03, x + dx, y + 0.47, z + dz, 10);
  b.box('wood', 0.4, 0.36, 0.4, x, 0, z);
}
function mirrorStand(b, x, z, y, rot) {
  b.push(x, y, z, rot);
  b.box('wood', 0.7, 0.08, 0.35, 0, 0, 0);
  for (const sx of [-1, 1]) b.box('wood', 0.06, 1.5, 0.06, sx * 0.32, 0.05, -0.1);
  b.box('mirror', 0.62, 0.8, 0.04, 0, 0.72, -0.08);
  b.box('silkGold', 0.7, 0.07, 0.06, 0, 1.48, -0.08);
  b.box('lacquer', 0.5, 0.5, 0.3, 0.0, 0.08, 0.35);
  b.pop();
}
function dresser(b, x, z, y, rot) {
  b.push(x, y, z, rot);
  b.box('lacquer', 1.1, 0.8, 0.5, 0, 0, 0);
  b.box('silkGold', 1.12, 0.05, 0.52, 0, 0.8, 0);
  b.box('mirror', 0.48, 0.4, 0.02, 0.22, 0.9, 0.22);
  b.cyl('porcelain', 0.06, 0.12, -0.25, 0.85, 0.12, 8);
  b.box('lacquerBlack', 0.3, 0.05, 0.2, -0.2, 0.85, -0.05);
  b.pop();
}
function wardrobe(b, x, z, y, rot) {
  b.push(x, y, z, rot);
  b.box('lacquer', 1.1, 2.1, 0.55, 0, 0, 0);
  for (const sx of [-1, 1]) { b.box('lacquerBlack', 0.03, 1.85, 0.02, sx * 0.275, 0.12, 0.28); b.cyl('brass', 0.03, 0.04, sx * 0.08, 1.0, 0.28, 8); }
  b.box('lacquerBlack', 1.14, 0.08, 0.58, 0, 2.1, 0);
  b.pop();
}
function cabinet(b, x, z, y, rot, w = 1.4, h = 0.9) {
  b.push(x, y, z, rot);
  b.box('wood', w, h, 0.48, 0, 0, 0);
  b.box('lacquerBlack', w * 0.46, h * 0.55, 0.02, -w * 0.24, h * 0.2, 0.25);
  b.box('lacquerBlack', w * 0.46, h * 0.55, 0.02, w * 0.24, h * 0.2, 0.25);
  b.box('silkGold', w * 0.94, 0.03, 0.03, 0, h * 0.52, 0.255);
  b.pop();
}
function easel(b, x, z, y, rot) {
  b.push(x, y, z, rot);
  for (const sx of [-1, 1]) b.beam('wood', new THREE.Vector3(sx * 0.32, 0, 0), new THREE.Vector3(sx * 0.18, 1.7, -0.1), 0.045);
  b.beam('wood', new THREE.Vector3(-0.4, 0.7, 0.15), new THREE.Vector3(0.4, 0.7, 0.15), 0.05);
  b.box('painting', 0.75, 0.95, 0.03, 0, 0.45, 0.18);
  b.pop();
}
function spinningWheel(b, x, z, y, rot) {
  b.push(x, y, z, rot);
  b.box('wood', 0.8, 0.08, 0.35, 0, 0, 0);
  b.add('wood', new THREE.TorusGeometry(0.32, 0.035, 6, 20), new THREE.Matrix4().makeTranslation(-0.2, 0.62, 0));
  b.cyl('wood', 0.03, 0.6, -0.2, 0.02, 0, 6);
  for (let i = 0; i < 6; i++) b.beam('wood', new THREE.Vector3(-0.2, 0.62, 0), new THREE.Vector3(-0.2 + Math.cos(i) * 0.3, 0.62 + Math.sin(i) * 0.3, 0), 0.015);
  b.box('wood', 0.3, 0.05, 0.05, 0.22, 0.34, 0);
  b.pop();
}
function farmTools(b, x, z, y, rot) {
  b.push(x, y, z, rot);
  for (let i = 0; i < 3; i++) b.beam('wood', new THREE.Vector3(-0.2 + i * 0.18, 0, 0), new THREE.Vector3(-0.2 + i * 0.18, 1.4, 0.2), 0.035);
  b.box('stoneGrey', 0.18, 0.06, 0.28, 0.2, 1.3, 0.2);
  b.pop();
}
function statue(b, x, z, y) {
  b.box('stoneGrey', 0.9, 0.4, 0.6, x, y, z);
  b.cyl('gold', 0.26, 0.5, x, y + 0.4, z, 12, 0.3);
  b.cyl('gold', 0.16, 0.42, x, y + 0.9, z, 10, 0.2);
  const head = new THREE.SphereGeometry(0.2, 12, 10);
  b.add('gold', head, new THREE.Matrix4().makeTranslation(x, y + 1.45, z));
  b.add('gold', new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y + 1.47, z));
}
function throne(b, x, z, y) {
  b.box('stoneGrey', 3.2, 0.35, 2.0, x, y, z);
  b.box('lacquer', 1.5, 0.5, 1.0, x, y + 0.35, z);
  b.box('silkGold', 1.3, 0.18, 0.85, x, y + 0.85, z);
  b.box('gold', 1.7, 2.2, 0.16, x, y + 0.5, z - 0.72);
  const dragon = new THREE.TorusGeometry(0.36, 0.05, 8, 24);
  b.add('gold', dragon, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y + 1.65, z - 0.6));
  for (const sx of [-1, 1]) b.cyl('gold', 0.05, 2.0, x + sx * 0.8, y + 0.4, z - 0.7, 8);
}
function jar(b, x, z, y, s = 1) { b.cyl('mud', 0.24 * s, 0.5 * s, x, y, z, 12, 0.3 * s); b.cyl('wood', 0.18 * s, 0.06, x, y + 0.5 * s, z, 12); }

// ---------- 房间 ----------
function shell(b, W, D, base, colH, o) {
  const inner = { x: W / 2 - 0.2, z: D / 2 - 0.2 };
  const floor = o.floor || 'floorWood';
  b.box(floor, W - 0.5, 0.07, D - 0.5, 0, base, 0);
  b.box('wood', W - 0.4, 0.16, 0.16, 0, base + 0.07, -D / 2 + 0.3);
  b.box('wood', 0.16, 0.16, D - 0.5, -W / 2 + 0.3, base + 0.07, 0);
  b.box('wood', 0.16, 0.16, D - 0.5, W / 2 - 0.3, base + 0.07, 0);
  if (!o.open) {
    const wall = o.wall || 'paperWall';
    b.box(wall, W - 0.4, colH - 0.35, 0.08, 0, base, -D / 2 + 0.22);
    b.box(wall, 0.08, colH - 0.35, D - 0.4, -W / 2 + 0.22, base, 0);
    b.box(wall, 0.08, colH - 0.35, D - 0.4, W / 2 - 0.22, base, 0);
    b.box('wood', W - 0.4, 0.85, 0.06, 0, base, -D / 2 + 0.18);
    for (const sx of [-1, 1]) b.box('wood', 0.06, 0.85, D - 0.4, sx * (W / 2 - 0.18), base, 0);
    b.box('wood', W - 0.3, 0.14, D - 0.3, 0, base + colH - 0.3, 0);
    for (let i = -1; i <= 1; i++) b.box('beam', W - 0.5, 0.16, 0.15, 0, base + colH - 0.15, i * D * 0.22);
    b.box('paperWall', W - 0.5, 0.02, D - 0.5, 0, base + colH - 0.31, 0);
  }
  return inner;
}
function rug(b, W, D, base, key = 'rugRed') { b.box(key, Math.min(4.2, W * 0.55), 0.015, Math.min(3.2, D * 0.42), 0, base + 0.075, 0.2); }

export function buildRoomInterior(b, id, o) {
  const data = INTERIORS[id];
  if (!data) return;
  const W = o.W, D = o.D, base = o.base ?? 0.5, colH = o.colH ?? 3.2, zOff = o.zOff || 0;
  const open = ['waterside', 'moon', 'watermoon', 'peony'].includes(data.style);
  b.push(0, 0, zOff, 0);
  const inner = shell(b, W, D, base, colH, { open, wall: data.style === 'temple' ? 'paperWall' : undefined, floor: ['farm', 'temple'].includes(data.style) ? 'floorBrick' : undefined });
  const B = (fn) => fn();
  const back = -D / 2 + 0.55, left = -W / 2 + 0.6, right = W / 2 - 0.6;

  if (data.style === 'study') {
    rug(b, W, D, base, 'rugGreen');
    shelf(b, left + 0.2, back + 0.25, base, Math.PI / 2, 2.5, 2.2, 0.34);
    table(b, base, -0.7, -0.7, 0.8, 'wood');
    b.push(-0.7, base, 0.05, Math.PI); chair(b); b.pop();
    paper(b, -0.7, -0.7, base + 0.82); brushpot(b, -1.05, -0.62, base + 0.82); inkstone(b, -0.4, -0.6, base + 0.82);
    books(b, -1.2, -0.85, base + 0.82, 3, 'bookGreen');
    daybed(b, right - 0.5, back + 0.8, base, Math.PI / 2, 'silkGreen');
    qin(b, 1.8, -0.9, base, 0.35);
    b.cyl('wood', 0.26, 0.8, 1.9, base, -2.0, 8, 0.34);
    vase(b, 1.9, -2.0, base + 0.8, 'celadon', 0.34); flowers(b, 1.9, -2.0, base + 1.12, 'bookGreen', 7, 0.24, 0.42);
    scroll(b, 0.9, base + 1.5, -D / 2 + 0.29, 0.7, 1.4, 0);
    scroll(b, 2.2, base + 1.35, -D / 2 + 0.29, 0.55, 1.1, 0);
    screen(b, -2.3, 1.3, base, 0.5, 2.1, 1.75);
    lamp(b, 2.4, 0.4, base, 1.05);
  } else if (data.style === 'bower') {
    rug(b, W, D, base, 'rugRed');
    bed(b, right - 1.4, back + 1.05, base, 0, { curtain: 'silkRed', quilt: 'silkRed' });
    mirrorStand(b, left + 0.2, back + 0.5, base, Math.PI / 2);
    dresser(b, -0.8, back + 0.1, base, 0);
    shelf(b, left + 0.1, 0.1, base, Math.PI / 2, 2.2, 2.1, 0.32);
    screen(b, -1.5, 1.4, base, 0.4, 1.9, 1.7);
    table(b, base, 1.25, -0.55, 0.75, 'lacquer', 'lacquerBlack'); teaSet(b, 1.15, -0.55, base + 0.78);
    vase(b, 1.55, -0.35, base + 0.78, 'porcelain', 0.3); flowers(b, 1.55, -0.35, base + 1.0, 'silkPink', 8, 0.2, 0.35);
    cabinet(b, 2.2, -0.7, base, Math.PI / 2, 1.2, 0.9);
    scroll(b, 0.2, base + 1.55, -D / 2 + 0.29, 0.75, 1.35, 0);
    scroll(b, 2.3, base + 1.5, -D / 2 + 0.29, 0.6, 1.2, 0);
    lamp(b, -2.5, 1.0, base, 1.0);
  } else if (data.style === 'plain') {
    bed(b, 0.55, back + 1.0, base, 0, { curtain: 'silkBlue', quilt: 'silkWhite' });
    table(b, base, -1.8, -0.4, 0.8, 'wood');
    vase(b, -1.8, -0.4, base + 0.82, 'celadon', 0.32); flowers(b, -1.8, -0.4, base + 1.12, 'silkGold', 6, 0.2, 0.4);
    books(b, -1.9, -0.75, base + 0.82, 2, 'bookTan'); teaSet(b, -1.5, -0.1, base + 0.82);
    b.push(-1.8, base, 0.35, Math.PI); chair(b); b.pop();
    b.push(-0.95, base, -0.4, -Math.PI / 2); chair(b); b.pop();
    cabinet(b, left + 0.2, 0.6, base, Math.PI / 2, 1.1, 0.85);
    wardrobe(b, right - 0.3, back + 0.7, base, 0);
    scroll(b, 0.2, base + 1.55, -D / 2 + 0.29, 0.6, 1.3, 0);
    incense(b, 0.4, 0.4, base);
    // 雪洞：白墙上一枝素菊
    vase(b, 2.1, -0.9, base, 'porcelain', 0.34); flowers(b, 2.1, -0.9, base + 0.34, 'silkWhite', 5, 0.18, 0.38);
  } else if (data.style === 'grand') {
    rug(b, W, D, base, 'rugGreen');
    // 大案正对门，案后圈椅
    table(b, base, 0, -0.4, 0.82, 'wood', 'wood', 2.6, 1.1);
    for (const sx of [-1, 1]) vase(b, sx * 2.4, back + 0.7, base, 'celadon', 0.68);
    shelf(b, left + 0.15, back + 0.3, base, Math.PI / 2, 3.0, 2.2, 0.36);
    b.push(0, base, -1.35, 0); chair(b); b.pop();
    for (const sx of [-1, 1]) { b.push(sx * 1.7, base, 0.9, -sx * Math.PI / 2); chair(b); b.pop(); }
    b.box('wood', 0.56, 0.82, 0.56, right - 0.7, base, -1.1);
    vase(b, right - 0.7, -1.1, base + 0.82, 'celadon', 0.52); flowers(b, right - 0.7, -1.1, base + 1.34, 'silkGold', 14, 0.38, 0.55);
    books(b, -0.8, -0.65, base + 0.84, 4, 'bookTan'); brushpot(b, 0.8, -0.7, base + 0.84); inkstone(b, 0.2, -0.55, base + 0.84);
    scroll(b, -1.4, base + 1.45, -D / 2 + 0.29, 0.85, 1.6, 0);
    scroll(b, 1.4, base + 1.45, -D / 2 + 0.29, 0.85, 1.6, 0);
    daybed(b, -W / 2 + 1.1, 1.0, base, Math.PI / 2, 'silkGreen');
    lamp(b, 2.5, 0.6, base, 1.1);
  } else if (data.style === 'waterside') {
    rug(b, W, D, base, 'rugGreen');
    table(b, base, 0.6, 0.3, 0.72, 'bamboo', 'bamboo');
    teaSet(b, 0.6, 0.25, base + 0.74);
    for (const [x, z, r] of [[1.5, -0.35, -0.95], [1.5, 0.95, -2.2], [-0.35, 0.3, Math.PI / 2]]) { b.push(x, base, z, r); chair(b, 'bamboo'); b.pop(); }
    b.box('bamboo', 0.9, 0.06, 0.5, -1.7, base + 0.7, -0.3);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl('bamboo', 0.04, 0.7, -1.7 + sx * 0.38, base, -0.3 + sz * 0.18, 5);
    brazier(b, 1.7, 0.8, base);
    for (let i = 0; i < 5; i++) { vase(b, -2.2 + i * 0.22, -D / 2 + 0.9, base, 'celadon', 0.3); flowers(b, -2.2 + i * 0.22, -D / 2 + 0.9, base + 0.3, i % 2 ? 'silkGold' : 'silkWhite', 5, 0.16, 0.4); }
    for (const sx of [-1, 1]) b.cyl('wood', 0.02, 1.2, sx * (W / 2 - 1.3), base + 0.8, D / 2 - 0.6, 4);
  } else if (data.style === 'studio') {
    rug(b, W, D, base, 'rugGreen');
    table(b, base, -0.9, -0.4, 0.8, 'wood');
    b.box('silkWhite', 2.0, 0.02, 1.2, -0.9, base + 0.82, -0.4);
    easel(b, 1.5, -0.4, base, 0.3);
    for (let i = 0; i < 4; i++) { b.cyl('porcelain', 0.05, 0.04, -1.32 + i * 0.14, base + 0.82, -0.6, 8); b.cyl(['silkRed', 'silkGold', 'bookGreen', 'silkBlue'][i], 0.04, 0.02, -1.32 + i * 0.14, base + 0.86, -0.6, 8); }
    brushpot(b, -0.55, -0.55, base + 0.82);
    cabinet(b, right - 0.3, back + 0.4, base, 0, 1.5, 0.95);
    daybed(b, -W / 2 + 1.2, -1.2, base, Math.PI / 2, 'silkPink');
    brazier(b, 1.7, 1.1, base);
    scroll(b, 0.2, base + 1.4, -D / 2 + 0.29, 0.9, 1.1, 0);
    scroll(b, 1.6, base + 1.4, -D / 2 + 0.29, 0.7, 0.95, 0);
    for (let i = 0; i < 3; i++) lamp(b, -W / 2 + 0.7, -1.9 + i * 0.65, base, 0.75);
  } else if (data.style === 'quiet') {
    rug(b, W, D, base, 'rugGreen');
    daybed(b, -1.7, back + 0.7, base, 0, 'silkBlue');
    goBoard(b, 1.2, -0.4, base);
    b.push(1.2, base, 0.55, Math.PI); chair(b); b.pop(); b.push(1.2, base, -1.35, 0); chair(b); b.pop();
    qin(b, right - 0.9, 0.7, base, -0.4);
    mirrorStand(b, -0.4, back + 0.5, base, 0);
    wardrobe(b, right - 0.35, back + 0.65, base, 0);
    table(b, base, 0.2, 1.0, 0.72, 'wood'); teaSet(b, 0.2, 1.0, base + 0.74);
    scroll(b, -1.4, base + 1.35, -D / 2 + 0.29, 0.6, 1.1, 0);
    lamp(b, 2.2, 1.0, base, 0.9);
  } else if (data.style === 'temple') {
    statue(b, 0, back + 0.7, base);
    for (const sx of [-1, 1]) { incense(b, sx * 1.3, back + 1.4, base); b.cyl('candle', 0.04, 0.5, sx * 1.6, base + 0.35, back + 1.3, 8); }
    b.box('lacquer', 2.4, 0.1, 1.2, 0, base + 0.7, -0.3);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl('wood', 0.06, 0.7, sx * 1.0, base, -0.3 + sz * 0.45, 6);
    b.box('silkRed', 2.1, 0.06, 0.95, 0, base + 0.8, -0.3);
    for (const sx of [-1, 1]) { b.push(sx * 0.55, base, 0.6, 0); b.box('silkGold', 0.55, 0.1, 0.55, 0, 0, 0); b.pop(); }
    table(b, base, right - 1.2, 0.3, 0.75, 'lacquerBlack');
    b.box('bookTan', 0.5, 0.08, 0.35, right - 1.2, base + 0.77, 0.3);
    for (let i = 0; i < 4; i++) b.box('bookBlue', 0.06, 0.04, 0.28, right - 1.55 + i * 0.08, base + 0.78, 0.3);
    vase(b, left + 0.9, back + 1.7, base, 'celadon', 0.4); flowers(b, left + 0.9, back + 1.7, base + 0.4, 'silkPink', 6, 0.25, 0.5);
    for (let i = 0; i < 3; i++) b.box('silkGold', 0.5, 0.02, 0.5, -0.55 + i * 0.55, base + 0.08, 0.65);
    lamp(b, 1.9, 1.1, base, 0.8);
  } else if (data.style === 'farm') {
    b.box('floorBrick', W - 0.5, 0.07, D - 0.5, 0, base, 0);
    daybed(b, -1.4, back + 0.8, base, 0, 'silkWhite');
    table(b, base, 0.9, 0.2, 0.72, 'wood');
    for (const [x, z] of [[0.2, 0.2], [1.6, 0.2], [0.9, 0.95]]) { b.push(x, base, z, 0); stool(b, 0.2, 0.42, 'wood'); b.pop(); }
    b.cyl('porcelain', 0.12, 0.1, 0.9, base + 0.74, 0.25, 10); jar(b, 1.6, -0.4, base, 0.7); jar(b, -0.1, -1.4, base, 0.55);
    spinningWheel(b, right - 1.0, 0.1, base, Math.PI / 2);
    farmTools(b, left + 0.5, -0.4, base, 0.2);
    for (let i = 0; i < 4; i++) { b.box('thatch', 0.35, 0.12, 0.2, -0.2 + i * 0.4, base + 0.9, -1.4); b.cyl('wood', 0.008, 1.86, -0.2 + i * 0.4, base + 1.02, -1.4, 3); }
    cabinet(b, 0.3, back + 0.1, base, 0, 1.3, 0.8);
    vase(b, -1.9, 1.1, base, 'mud', 0.3);
  } else if (data.style === 'imperial') {
    rug(b, W, D, base, 'rugRed');
    throne(b, 0, back + 1.1, base);
    screen(b, 0, back + 0.25, base, 0, 4.2, 2.5, 5);
    for (const sx of [-1, 1]) { incense(b, sx * 1.7, back + 2.1, base); b.cyl('gold', 0.055, 2.0, sx * 2.2, base, back + 1.3, 8); b.cyl('silkGold', 0.16, 0.28, sx * 2.2, base + 1.9, back + 1.3, 8); }
    for (const sx of [-1, 1]) { b.cyl('wood', 0.06, 2.6, sx * (W / 2 - 1.0), base, 0.3, 8); b.box('silkRed', 0.5, 2.0, 0.06, sx * (W / 2 - 1.0), base + 0.4, 0.3); }
    lamp(b, -1.2, 1.6, base, 1.15); lamp(b, 1.2, 1.6, base, 1.15);
    for (let i = 0; i < 4; i++) b.cyl('stoneGrey', 0.1, 0.32, -1.8 + i * 1.2, base, D / 2 - 1.2, 8);
  } else if (data.style === 'snow') {
    rug(b, W, D, base, 'rugRed');
    // 地炕
    b.box('floorBrick', 3.0, 0.4, 1.6, -0.6, base, back + 1.0);
    b.box('silkRed', 2.7, 0.12, 1.35, -0.6, base + 0.4, back + 1.0);
    b.box('silkWhite', 0.7, 0.12, 0.4, -0.6, base + 0.5, back + 0.55);
    b.box('stoneGrey', 1.2, 0.4, 0.65, 1.5, base, -0.7);
    brazier(b, 1.5, -0.7, base + 0.4);
    table(b, base, 0, 0.6, 0.72, 'wood');
    for (const [x, z] of [[-0.8, 0.6], [0.8, 0.6], [0, 1.35]]) { b.push(x, base, z, 0); stool(b, 0.22, 0.42, 'wood'); b.pop(); }
    teaSet(b, 0.2, 0.55, base + 0.74); b.cyl('brass', 0.1, 0.18, -0.4, base + 0.74, 0.6, 8);
    for (let i = 0; i < 6; i++) b.box('silkWhite', 0.3, 0.005, 0.4, -0.8 + (i % 3) * 0.8, base + 0.725, 0.1 + Math.floor(i / 3) * 0.4);
    scroll(b, 0.2, base + 1.5, -D / 2 + 0.29, 0.7, 1.3, 0);
    jar(b, left + 0.7, 0.3, base, 0.8);
    lamp(b, -2.2, 0.8, base, 0.9);
  } else if (data.style === 'moon') {
    rug(b, W, D, base, 'rugGreen');
    b.cyl('wood', 0.95, 0.08, 0, base + 0.72, 0.2, 18);
    b.cyl('wood', 0.14, 0.7, 0, base, 0.2, 10);
    for (let i = 0; i < 5; i++) { const a = i * 1.256; b.push(Math.sin(a) * 1.35, base, 0.2 + Math.cos(a) * 1.35, a + Math.PI); chair(b, 'wood'); b.pop(); }
    for (let i = 0; i < 4; i++) { const a = i * 1.57; b.cyl('porcelain', 0.12, 0.07, Math.sin(a) * 0.55, base + 0.8, 0.2 + Math.cos(a) * 0.55, 12); }
    b.cyl('brass', 0.14, 0.24, 0.2, base + 0.8, 0.1, 10); b.cyl('brass', 0.05, 0.2, 0.2, base + 1.02, 0.1, 6);
    vase(b, -1.9, -D / 2 + 1.0, base, 'celadon', 0.4); flowers(b, -1.9, -D / 2 + 1.0, base + 0.4, 'silkGold', 10, 0.3, 0.55);
    // 狼皮褥子
    b.box('silkWhite', 0.8, 0.05, 0.8, -2.2, base + 0.46, 0.7);
    b.push(-2.2, base, 0.7, -0.2); chair(b); b.pop();
  } else if (data.style === 'watermoon') {
    b.cyl('wood', 0.8, 0.07, 0, base + 0.7, 0, 16);
    for (let i = 0; i < 4; i++) { const a = i * 1.57; b.push(Math.sin(a) * 1.1, base, Math.cos(a) * 1.1, a + Math.PI); chair(b, 'wood'); b.pop(); }
    qin(b, -1.7, 0.2, base, Math.PI / 2);
    teaSet(b, 0.3, 0.2, base + 0.78);
    lamp(b, 1.5, -1.0, base, 1.0);
    for (let i = 0; i < 2; i++) b.box('silkBlue', 0.55, 0.08, 0.55, -0.6 + i * 1.2, base + 0.08, D / 2 - 1.1);
    vase(b, 2.2, -D / 2 + 1.1, base, 'porcelain', 0.35); flowers(b, 2.2, -D / 2 + 1.1, base + 0.35, 'silkWhite', 4, 0.18, 0.4);
  } else if (data.style === 'peony') {
    rug(b, W, D, base, 'rugRed');
    b.box('wood', 2.5, 0.35, 1.3, 0, base, back + 0.9);
    b.box('silkPink', 2.3, 0.12, 1.1, 0, base + 0.35, back + 0.9);
    b.box('silkWhite', 0.6, 0.12, 0.35, -0.6, base + 0.45, back + 0.6);
    table(b, base, 0, 0.7, 0.7, 'stoneGrey');
    for (const [x, z] of [[-0.9, 0.7], [0.9, 0.7], [0, 1.45]]) { b.push(x, base, z, 0); stool(b, 0.22, 0.42, 'wood'); b.pop(); }
    b.cyl('porcelain', 0.12, 0.18, 0.3, base + 0.72, 0.65, 10); b.cyl('porcelain', 0.05, 0.05, -0.3, base + 0.72, 0.72, 8);
    b.box('silkPink', 0.45, 0.02, 0.45, 0.5, base + 0.72, 0.95);
    for (let i = 0; i < 8; i++) b.cyl('silkPink', 0.035, 0.015, -1.5 + i * 0.4, base + 0.65, -0.2 + Math.sin(i) * 0.5, 6);
    vase(b, 1.9, -1.2, base, 'celadon', 0.4); flowers(b, 1.9, -1.2, base + 0.4, 'silkPink', 12, 0.36, 0.5);
  } else if (data.style === 'gate') {
    rug(b, W, D, base, 'rugRed');
    b.box('wood', 3.0, 0.1, 0.9, 0, base + 0.45, -D / 2 + 1.1);
    for (const sx of [-1, 1]) b.box('wood', 0.15, 0.45, 0.8, sx * 1.3, base, -D / 2 + 1.1);
    b.at(0, base, -D / 2 + 1.5, 0, () => screen(b, 0, 0, 0, 0, 2.6, 1.9, 3));
    for (const sx of [-1, 1]) {
      b.box('wood', 3.2, 0.1, 0.7, sx * 2.0, base + 0.48, -D / 2 + 1.5);
      for (const k of [-1, 1]) b.box('wood', 0.1, 0.48, 0.6, sx * 2.0 + k * 1.4, base, -D / 2 + 1.5);
    }
    b.cyl('wood', 0.07, 2.6, 2.2, base, 0.2, 8); b.cyl('silkRed', 0.18, 0.28, 2.2, base + 2.0, 0.2, 8);
    scroll(b, -1.8, base + 1.4, -D / 2 + 0.29, 0.55, 1.2, 0);
    b.box('wood', 0.5, 0.9, 0.3, 1.6, base, -D / 2 + 0.9);
    for (let i = 0; i < 5; i++) b.cyl('brass', 0.025, 0.14, 1.5 + (i % 3) * 0.12, base + 0.9, -D / 2 + 0.85, 5);
  }

  // 门内帘栊、灯
  if (!open && data.style !== 'gate') {
    for (const sx of [-1, 1]) b.box(data.style === 'temple' ? 'silkGold' : 'silkWhite', 0.16, 2.1, 0.06, sx * (W / 2 - 0.75), base + 0.35, D / 2 - 0.3);
    if (data.style !== 'plain') hangingLantern(b, -W / 2 + 1.0, 0.8, base + colH - 0.35);
  }
  if (data.style !== 'gate') hangingLantern(b, W / 2 - 1.0, 0.8, base + colH - 0.35);

  b.pop();

  // 入室镜位：站在门槛内，面向屋内
  const camL = new THREE.Vector3(0, base + 1.58, zOff + Math.min(D / 2 - 0.55, 2.2));
  const dir = new THREE.Vector3(0, 0, -1).transformDirection(b.m);
  const pos = camL.applyMatrix4(b.m);
  const lightPos = new THREE.Vector3(0, base + colH - 0.55, zOff).applyMatrix4(b.m);
  ROOMS[id] = {
    ...data, site: id,
    pos: { x: pos.x, y: pos.y, z: pos.z },
    yaw: Math.atan2(-dir.x, -dir.z), pitch: -0.1,
    lightPos: { x: lightPos.x, y: lightPos.y, z: lightPos.z },
  };
}

// 室内暖气：只点亮离镜头最近的几间，避免满园点光源
export function makeRoomLights(scene) {
  const group = new THREE.Group(); group.name = 'roomLights';
  for (const r of Object.values(ROOMS)) {
    const l = new THREE.PointLight(0xffbd83, 0, 9, 1.4);
    l.position.set(r.lightPos.x, r.lightPos.y, r.lightPos.z);
    l.userData.room = r; group.add(l); r.light = l;
  }
  scene.add(group);
  return group;
}
export function updateRoomLights(cam, activeId = null) {
  const arr = Object.values(ROOMS).filter((r) => r.light);
  arr.sort((a, b) => Math.hypot(a.pos.x - cam.x, a.pos.z - cam.z) - Math.hypot(b.pos.x - cam.x, b.pos.z - cam.z));
  arr.forEach((r, i) => {
    const near = Math.hypot(r.pos.x - cam.x, r.pos.z - cam.z);
    const on = r.site === activeId || i < 2 && near < 16;
    r.light.visible = on;
    r.light.intensity = on ? (r.site === activeId ? 9 : 3.6 * Math.max(0, 1 - near / 16)) : 0;
  });
}
