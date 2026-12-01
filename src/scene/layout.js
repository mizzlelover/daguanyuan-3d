// 大观园总平面。1 单位 = 1 米；x 向东，z 向南（北为 -z）；水面标高 0。
// 布局依第十七回贾政游园路线与第十七回贾珍所述水系：
// “此水从那闸起流至那洞口，从东北山坳里引到那村庄里，又开一道岔口，引至西南上，共总流到这里，仍旧合在一处，从那墙下出去。”
// 并参照北京大观园（南菜园）复建格局：正门居南，省亲别墅居中轴北部，大主山横亘园北，沁芳闸在东北。

export const GARDEN = { x0: -140, x1: 140, z0: -170, z1: 170 };
export const LAND = 0.6; // 平地标高
export const WATER_DEPTH = -1.6;

// 景点位置。rot：建筑正面朝向（弧度，0 = 坐北朝南，正面朝 +z）。
// view：[镜头方位角(度，0=从南看), 俯角(度), 距离]
export const PLACES = {
  zhengmen:    { x: 0,    z: 166,  rot: 0,            view: [0, 16, 46] },
  qujing:      { x: 0,    z: 136,  rot: 0,            view: [-20, 14, 34] },
  qinfangting: { x: 4,    z: 76,   rot: 0,            view: [35, 18, 38] },
  xiaoxiang:   { x: -86,  z: 110,  rot: 0,            view: [20, 40, 46] },
  daoxiang:    { x: -118, z: 38,   rot: Math.PI / 2,  view: [70, 28, 56] },
  liaoting:    { x: -62,  z: -20,  rot: Math.PI / 2,  view: [70, 16, 36] },
  hengwu:      { x: -92,  z: -80,  rot: 0,            view: [15, 32, 52] },
  xingqin:     { x: 0,    z: -50,  rot: 0,            view: [0, 20, 80] },
  yihong:      { x: 82,   z: 94,   rot: 0,            view: [-25, 30, 58] },
  qinfangzha:  { x: 104,  z: -140, rot: 0,            view: [-30, 22, 46] },
  dicui:       { x: 36,   z: 30,   rot: 0,            view: [30, 16, 36] },
  qiushuang:   { x: 108,  z: 38,   rot: -Math.PI / 2, view: [-70, 28, 46] },
  ouxiang:     { x: -38,  z: 34,   rot: Math.PI / 2,  view: [80, 16, 38] },
  nuanxiang:   { x: -76,  z: 46,   rot: 0,            view: [10, 30, 40] },
  zilingzhou:  { x: 64,   z: 8,    rot: -Math.PI / 2, view: [-70, 20, 40] },
  longcui:     { x: 64,   z: -100, rot: 0,            view: [20, 26, 44] },
  luxue:       { x: -56,  z: 6,    rot: Math.PI / 2,  view: [60, 22, 36] },
  tubi:        { x: -30,  z: -134, rot: 0,            view: [10, 22, 38] },
  aojing:      { x: -56,  z: -92,  rot: Math.PI / 2,  view: [60, 14, 34] },
  hongxiang:   { x: 38,   z: -52,  rot: 0,            view: [20, 26, 38] },
};

// 水体：湖面多边形 + 溪流折线（带宽度）
export const LAKES = [
  // 园心大池
  [[-50, 12], [-34, -2], [0, 0], [26, -6], [50, 2], [62, 22], [52, 46], [22, 60], [-14, 58], [-44, 48], [-58, 30]],
  // 凸碧山下的小池（凹晶馆所临）
  [[-53, -100], [-34, -106], [-12, -102], [-6, -92], [-22, -86], [-50, -87]],
];
export const STREAMS = [
  // 沁芳闸入水 → 东北山坳 → 入大池
  { w: 7, pts: [[112, -172], [110, -150], [100, -128], [90, -104], [85, -78], [80, -52], [68, -26], [46, -4]] },
  // 大池出南口 → 沁芳桥 → 绕怡红院南 → 东南墙下出园
  { w: 8, pts: [[6, 54], [4, 70], [4, 84], [18, 98], [44, 114], [80, 126], [110, 142], [142, 160]] },
  // 大池西北岔口 → 蓼汀花溆石洞 → 稻香村 → 西南折回 → 潇湘馆北 → 仍旧合于大池
  { w: 6, pts: [[-40, 2], [-52, -12], [-64, -20], [-84, -6], [-96, 20], [-93, 50], [-86, 70], [-72, 82], [-54, 86], [-36, 80], [-24, 66], [-20, 54]] },
];

// 山：高斯丘
export const HILLS = [
  { name: '大主山', x: -34, z: -140, h: 19, r: 34 },
  { x: 8, z: -146, h: 13, r: 28 },
  { x: -76, z: -136, h: 11, r: 30 },
  { x: 42, z: -142, h: 9, r: 26 },
  { x: -112, z: -128, h: 7, r: 22 },
  { name: '翠嶂', x: 0, z: 132, h: 4, r: 11 },
  { name: '稻香村后山', x: -120, z: -8, h: 8, r: 20 },
  { name: '蓼汀山洞', x: -64, z: -30, h: 8, r: 14 },
  { name: '花冢山坡', x: 92, z: -122, h: 5, r: 14 },
  { x: 130, z: -40, h: 4, r: 20 },
  { x: -130, z: 140, h: 4, r: 18 },
];

// 建筑基座（地形在此压平）：[x, z, 半宽, 半深]（已旋转后的包围盒）
export const PADS = [
  ['zhengmen', 0, 162, 16, 8], ['xiaoxiang', -86, 110, 16, 14], ['daoxiang', -118, 38, 16, 22],
  ['hengwu', -92, -80, 18, 16], ['xingqin', 0, -50, 22, 30], ['yihong', 82, 94, 20, 16],
  ['qiushuang', 108, 38, 14, 16], ['nuanxiang', -76, 46, 12, 10], ['zilingzhou', 64, 8, 9, 12],
  ['longcui', 64, -100, 12, 12], ['hongxiang', 38, -52, 12, 10], ['tubi', -30, -134, 9, 7],
  ['aojing', -56, -92, 6, 6, LAND + 0.5], ['luxue', -56, 6, 7, 8],
];

// 园路（只走陆地；跨水处另设桥）
export const PATHS = [
  [[0, 164], [-10, 150], [-14, 136], [-6, 118], [-6, 100], [-6, 76], [-4, 76]],
  [[12, 76], [26, 70], [48, 58], [66, 36], [76, 16], [64, -18], [44, -26], [20, -24], [0, -20]],
  [[-6, 100], [-30, 104], [-60, 108], [-72, 110]],
  [[-6, 100], [30, 104], [58, 106], [64, 100]],
  [[-60, 108], [-50, 70], [-62, 42], [-66, 22], [-54, -2]],
  [[0, -20], [0, -86], [-14, -110], [-26, -126]],
  [[0, -32], [-40, -40], [-70, -60], [-86, -64]],
  [[0, -32], [26, -40], [30, -50]],
  [[44, -26], [52, -60], [60, -86]],
  [[76, 16], [96, 30], [100, 38]],
  [[76, 16], [74, 10]],
  [[-66, 22], [-72, 34]],
  [[-60, 108], [-76, 88], [-100, 60], [-108, 46]],
  [[-54, -2], [-40, -30], [-36, -60], [-44, -84]],
  [[80, -52], [92, -80], [100, -110], [104, -126]],
];

// ---------- 几何辅助 ----------
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}
export function polylineDist(px, pz, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  return d;
}
function inPoly(px, pz, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
// 到水边的有符号距离：水内为负
export function waterDist(px, pz) {
  let d = Infinity;
  for (const s of STREAMS) d = Math.min(d, polylineDist(px, pz, s.pts) - s.w / 2);
  for (const poly of LAKES) {
    const e = polylineDist(px, pz, [...poly, poly[0]]);
    d = Math.min(d, inPoly(px, pz, poly) ? -e : e);
  }
  return d;
}

// 平滑值噪声（地形起伏用）
function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function hillHeight(x, z) {
  let h = 0;
  for (const k of HILLS) {
    const d2 = (x - k.x) ** 2 + (z - k.z) ** 2;
    h += k.h * Math.exp(-d2 / (k.r * k.r));
  }
  // 山体上叠加起伏，令山形不呆板
  return h * (0.82 + 0.36 * noise(x * 0.06, z * 0.06));
}

const smooth = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };

// 未压平的原始地形
function rawHeight(x, z) {
  let h = LAND + hillHeight(x, z) + (noise(x * 0.11, z * 0.11) - 0.5) * 0.35;
  const wd = waterDist(x, z);
  const wet = 1 - smooth(-1.5, 3.5, wd); // 1 = 水中
  return h * (1 - wet) + WATER_DEPTH * wet;
}

// 园外田野：愈远地势愈缓升，与园内地形无缝衔接
export function outsideRise(x, z) {
  if (x > GARDEN.x0 && x < GARDEN.x1 && z > GARDEN.z0 && z < GARDEN.z1) return 0;
  const d = Math.max(0, Math.max(GARDEN.x0 - x, x - GARDEN.x1, GARDEN.z0 - z, z - GARDEN.z1));
  return Math.min(d, 60) * 0.02 + noise(x * 0.02, z * 0.02) * 2 * Math.min(1, d / 40);
}

const padCenterH = PADS.map(([, x, z, , , fixed]) => fixed ?? Math.max(LAND, rawHeight(x, z)));
export function padHeight(id) {
  const i = PADS.findIndex((p) => p[0] === id);
  return i >= 0 ? padCenterH[i] : null;
}

export function heightAt(x, z) {
  let h = rawHeight(x, z);
  for (let i = 0; i < PADS.length; i++) {
    const [, px, pz, hw, hd] = PADS[i];
    const dx = Math.abs(x - px) - hw, dz = Math.abs(z - pz) - hd;
    const d = Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
    const w = 1 - smooth(0, 6, d);
    if (w > 0) h = h * (1 - w) + padCenterH[i] * w;
  }
  const rise = outsideRise(x, z);
  return rise ? Math.max(h, LAND) + rise : h;
}

// 景点地面标高（建筑放置用）
export function groundAt(id) {
  const p = PLACES[id];
  return padHeight(id) ?? Math.max(LAND, heightAt(p.x, p.z));
}
