// 二十处景点的建筑组合，以及园墙、园路桥、驳岸、园中花木。
// 局部坐标：建筑正面朝 +z；各处尺度与形制依原文描写。
import * as THREE from 'three';
import { Builder, tube } from './geom.js';
import { hall, pavilion, corridor, wall, archBridge, flatBridge, paifang, cottage, fence, lantern, plaque, stoneTable, boat } from './arch.js';
import { PLACES, PADS, GARDEN, heightAt, groundAt, waterDist, polylineDist, PATHS, STREAMS, LAKES, LAND } from './layout.js';
import { plant, grove } from './plants.js';
import { rock, rockery } from './rocks.js';
import { buildVillage } from './village.js';

export const ANCHORS = {};
const BLOCK = []; // 已占地的圆 [x, z, r]

function free(x, z, m = 1.5) {
  if (x < GARDEN.x0 + 3 || x > GARDEN.x1 - 3 || z < GARDEN.z0 + 3 || z > GARDEN.z1 - 3) return false;
  if (waterDist(x, z) < m) return false;
  for (const [, px, pz, hw, hd] of PADS) if (Math.abs(x - px) < hw + m && Math.abs(z - pz) < hd + m) return false;
  for (const line of PATHS) if (polylineDist(x, z, line) < 1.2 + m * 0.5) return false;
  for (const [bx, bz, r] of BLOCK) if ((x - bx) ** 2 + (z - bz) ** 2 < (r + m) ** 2) return false;
  return true;
}
const onLand = (m = 1) => (x, z) => waterDist(x, z) > m;

// 在景点局部坐标系中搭建
function site(b, id, labelH, fn) {
  const p = PLACES[id], y = groundAt(id);
  b.push(p.x, y, p.z, p.rot);
  const W = (lx, lz) => { const v = new THREE.Vector3(lx, 0, lz).applyMatrix4(b.m); return [v.x, v.z]; };
  const P = (type, lx, lz, s = 1, o) => { const [x, z] = W(lx, lz); plant(type, x, z, s, o); };
  const G = (type, lx, lz, r, n, s = 1, ok = onLand(1), o) => { const [x, z] = W(lx, lz); return grove(type, x, z, r, n, s, ok, o); };
  const R = (lx, lz, size, kind, o) => { const [x, z] = W(lx, lz); rock(x, z, size, kind, o); };
  fn({ W, P, G, R, y });
  b.pop();
  ANCHORS[id] = { x: p.x, y: y + labelH, z: p.z, ground: y };
}

// 围墙院落：gates [{side:'s'|'e'|'n'|'w', off, w, kind, plaque}]
function court(b, hw, hd, gates, o = {}) {
  const at = (s, off = 0) => (s === 's' ? hw + off : s === 'e' ? 2 * hw + hd - off : s === 'n' ? 3 * hw + 2 * hd - off : 4 * hw + 3 * hd + off);
  wall(b, [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd], [-hw, hd]], {
    h: o.h ?? 2.9, t: 0.38, mat: o.mat, base: o.base === undefined ? 'stoneGrey' : o.base, copingMat: o.copingMat,
    gaps: gates.map((g) => ({ at: at(g.side, g.off || 0), w: g.w || 2.6, kind: g.kind || 'door', plaque: g.plaque })),
  });
}
const pave = (b, w, d, x = 0, z = 0, mat = 'paving') => b.box(mat, w, 0.06, d, x, 0, z);
// 尺许宽的小渠：两侧石沿夹一线水面（pts 为局部坐标 Vector3）
function channel(b, pts, w = 0.36) {
  const off = (d) => pts.map((p, i) => {
    const t = new THREE.Vector3().subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
    return new THREE.Vector3(p.x - t.z * d, 0, p.z + t.x * d);
  });
  tube(b, 'brook', pts.map((p) => new THREE.Vector3(p.x, 0.03, p.z)), w + 0.04, 0.012);
  for (const s of [-1, 1]) tube(b, 'stoneGrey', off(s * (w / 2 + 0.07)), 0.14, 0.1);
}

export function buildSites() {
  const b = new Builder();
  BLOCK.push([0, 132, 13], [-58, -16, 9], [105, -139, 6], [92, -124, 4], [36, 30, 5], [-38, 34, 9]);

  // 1 正门：五间，桶瓦泥鳅脊，无朱粉涂饰，白石台矶
  site(b, 'zhengmen', 10, ({ P }) => {
    b.at(0, 0, 4, 0, () => hall(b, { bays: [3.2, 3.4, 4, 3.4, 3.2], depth: 6, base: 0.9, colH: 3.7, front: 'gate', back: 'gate', sides: 'wall', col: 'colDark', roof: { type: 'xuanshan', round: true, H: 2.6 }, over: 1.2, doorOpen: true, interior: 'zhengmen' }));
    pave(b, 26, 8, 0, 13, 'stone');
    pave(b, 12, 8, 0, -4);
    for (const sx of [-1, 1]) P('pine', sx * 11, -4, 0.8);
  });

  // 2 翠嶂 · 曲径通幽：迎面一带翠嶂，羊肠小径
  site(b, 'qujing', 9, ({ R, P, y }) => {
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 11, x = Math.cos(a) * d * 1.3, z = -4 + Math.sin(a) * d;
      const [wx, wz] = [PLACES.qujing.x + x, PLACES.qujing.z + z];
      if (polylineDist(wx, wz, PATHS[0]) < 2.2) continue;
      R(x, z, 0.8 + rnd() * 1.8 * (1 - d / 14), rnd() < 0.4 ? 'hu' : 'huang');
    }
    for (const [x, z] of [[4, 4], [-3, -9], [7, -6], [-8, -2]]) P('vine', x, z, 1);
    for (const [x, z] of [[9, -10], [-12, -8], [11, 2]]) P('pine', x, z, 0.7);
    // 镜面白石，题“曲径通幽”
    b.at(6.5, heightAt(PLACES.qujing.x + 6.5, PLACES.qujing.z + 8) - y, 8, -0.25, () => {
      b.box('stone', 3, 2.2, 0.5, 0, 0, 0);
      plaque(b, '曲径通幽', 0, 1.1, 0.27, 2.4, 0.6);
    });
  });

  // 3 沁芳亭桥：石桥三港，桥上有亭
  site(b, 'qinfangting', 8, () => {
    archBridge(b, { L: 17.5, w: 3.8, rise: 1.3, flat: 2.6, y0: 0.05, arches: [{ x: -4.8, r: 1.5 }, { x: 0, r: 1.9 }, { x: 4.8, r: 1.5 }] });
    b.at(0, 1.35, 0, 0, () => pavilion(b, { n: 4, R: 1.75, base: 0.05, colH: 2.6, H: 1.9, lift: 0.5, plaque: '沁芳' }));
  });

  // 4 潇湘馆：一带粉垣，数楹修舍，千百竿翠竹
  site(b, 'xiaoxiang', 8, ({ G, P, R, W }) => {
    court(b, 14, 12, [{ side: 'e', kind: 'door', plaque: '潇湘馆', w: 2.4 }, { side: 'n', off: -6, kind: 'moon', w: 3 }]);
    b.at(0, 0, -4.5, 0, () => hall(b, { bays: [2.8, 3.2, 2.8], depth: 5.2, base: 0.45, colH: 3.0, front: 'lattice', back: 'window', sides: 'wall', roof: { type: 'xieshan', round: true, H: 2.1, lift: 0.4 }, doorOpen: true, interior: 'xiaoxiang' }));
    b.at(9, 0, -6.5, -Math.PI / 2, () => hall(b, { bays: [2.6, 2.6], depth: 4, base: 0.35, colH: 2.7, front: 'window', roof: { type: 'xuanshan', round: true, H: 1.6 } }));
    b.at(0, 0, 0, 0, () => corridor(b, [[12.6, 0.5], [5.5, 0.5], [5.5, -1.3]], { w: 1.8, colH: 2.4, y: 0.25 }));
    pave(b, 1.5, 6, 0, 1.5); pave(b, 5.5, 1.5, 2.6, 0.5);
    // 一脉清泉：后院墙下引入，绕阶缘屋至前院，盘旋竹下，出西墙
    const brook = new THREE.CatmullRomCurve3([[-7.2, -12.3], [-6.9, -9.6], [-6.3, -6.8], [-6.2, -3.8], [-5.1, -1.3], [-3.2, 0.1], [-2.1, 1.3], [-3, 2.4], [-4.8, 3.3], [-7.4, 4.4], [-9.6, 6.4], [-12, 6], [-14.4, 6.8]]
      .map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(90);
    channel(b, brook);
    const brookW = brook.map((p) => W(p.x, p.z));
    const inCourt = (x, z) => { const [lx, lz] = [x - PLACES.xiaoxiang.x, z - PLACES.xiaoxiang.z]; return !(Math.abs(lx) < 1.6 && lz > -2) && !(lz < 2 && lz > -1 && lx > 1) && polylineDist(x, z, brookW) > 0.5; };
    // 院内竹退到西墙、东南角与屋后，屋前留出庭院
    G('bamboo', -11, 0, 5, 42, 1, inCourt, { sx: 0.5, sz: 2, minD: 0.7 });
    G('bamboo', 10.5, 8, 3, 18, 1, inCourt, { minD: 0.7 });
    G('bamboo', 0, -10, 5, 26, 1.05, inCourt, { sx: 2, sz: 0.3, minD: 0.7 });
    G('bamboo', -8, -18, 9, 64, 1.05, onLand(1), { sx: 1.6, sz: 0.5, minD: 0.65 });
    G('bamboo', -19, 0, 10, 64, 1.05, onLand(1), { sx: 0.4, minD: 0.65 });
    G('bamboo', 0, 18.5, 12, 40, 1, onLand(1), { sz: 0.35, minD: 0.75 });
    P('pear', -3.2, -10, 1); P('banana', 4.5, -9.8, 1); P('banana', 6, -9.2, 0.85);
    R(-2.5, 4, 0.7, 'hu'); R(3, 7.5, 0.9, 'huang');
  });

  // 5 稻香村：黄泥矮墙、稻茎掩护，数楹茅屋，青篱，土井，杏花如喷火蒸霞
  site(b, 'daoxiang', 7, ({ G, P, W }) => {
    court(b, 16, 10.5, [{ side: 's', kind: 'open', w: 2.4 }], { h: 1.5, mat: 'mud', base: null, copingMat: 'thatch' });
    b.at(0, 0, -4, 0, () => cottage(b, { w: 7.5, d: 4.6, h: 2.6, interior: 'daoxiang' }));
    plaque(b, '稻香村', 0, 2.2, -4 + 2.3 + 0.14, 1.9, 0.5);
    b.at(-10, 0, 1.5, Math.PI / 2, () => cottage(b, { w: 5, d: 3.8, h: 2.3 }));
    b.at(10, 0, 1.5, -Math.PI / 2, () => cottage(b, { w: 5, d: 3.8, h: 2.3 }));
    for (const sx of [-1, 1]) fence(b, [[sx * 1.6, 10.8], [sx * 1.8, 16], [sx * 3.5, 21]], { mat: 'bamboo' });
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) P('shrub', sx * (2.6 + k * 0.2), 11.5 + k * 2, 0.75);
    // 土井、桔槔
    b.at(7, 0, 15, 0, () => {
      b.cyl('stoneGrey', 0.75, 0.7, 0, 0, 0, 12); b.cyl('eave', 0.55, 0.72, 0, 0.01, 0, 12);
      b.cyl('wood', 0.07, 2.6, 1.5, 0, 0, 6);
      b.beam('wood', new THREE.Vector3(-1.2, 1.4, 0), new THREE.Vector3(3.8, 3.4, 0), 0.08);
      b.cyl('wood', 0.02, 1.4, -1.1, 0.1, 0, 4);
    });
    // 杏帘：竹竿挑出酒幌
    b.at(-6, 0, 14, 0, () => {
      b.cyl('bamboo', 0.07, 6.5, 0, 0, 0, 6);
      b.beam('bamboo', new THREE.Vector3(0, 6.2, 0), new THREE.Vector3(2.4, 6.3, 0), 0.06);
      b.at(1.4, 0, 0, 0, () => plaque(b, '杏帘在望', 0, 4.9, 0.05, 1.8, 1.1));
    });
    const outside = (x, z) => onLand(1.5)(x, z) && !(Math.abs(x - PLACES.daoxiang.x) < 13 && Math.abs(z - PLACES.daoxiang.z) < 18);
    G('apricot', 0, -17, 16, 22, 1, outside);
    G('apricot', -21, 0, 9, 10, 1, outside);
    G('apricot', 21, 2, 7, 7, 1, outside);
    G('apricot', 0, 6, 7, 5, 0.9, (x, z) => { const [lx, lz] = [PLACES.daoxiang.z - z, x - PLACES.daoxiang.x]; return Math.abs(lx) > 2.5 && lz > 3.5 && lz < 9.5 && Math.abs(lx) < 14; });
    P('sophora', 13, -12, 1);
  });

  // 6 蓼汀花溆：水声潺湲，泻出石洞，萝薜倒垂
  {
    const c = [-58, -16], d = [0.55, -0.83];
    for (const s of [-1, 1]) {
      const bx = c[0] + d[0] * s * 5.2, bz = c[1] + d[1] * s * 5.2;
      rockery(bx, bz, 3.2, 10, [1.2, 2.6], 'mix', s + 3);
      rock(bx, bz, 2.4, 'huang', { tall: 1.6 });
    }
    const ang = Math.atan2(-d[1], d[0]);
    rock(c[0], c[1], 2.2, 'huang', { y: 3.1, sx: 3.4, sy: 0.55, sz: 1.3, ry: ang, lift: 0.4 });
    rock(c[0] - 1.5, c[1] - 1.6, 1.6, 'huang', { y: 4.0, sx: 2.2, sy: 0.6, ry: ang + 0.3, lift: 0.3 });
    for (const s of [-1, 1]) plant('vine', c[0] + d[0] * s * 4, c[1] + d[1] * s * 4, 1.1, { y: 2.5 });
    b.at(c[0] + d[0] * 3.6 + 1.6, heightAt(c[0] + d[0] * 3.6 + 1.6, c[1] + d[1] * 3.6 + 2.2) + 0.2, c[1] + d[1] * 3.6 + 2.2, 0.6, () => {
      b.box('stone', 2.8, 1.5, 0.45, 0, 0, 0); plaque(b, '蓼汀花溆', 0, 0.6, 0.25, 2.2, 0.55);
    });
    b.at(-46, 0, -6, 0.9, () => boat(b, { L: 6.5 }));
    ANCHORS.liaoting = { x: c[0], y: 9, z: c[1], ground: 0.6 };
  }

  // 7 蘅芜苑：插天的大玲珑山石遮住房屋，一株花木也无，只见异草
  site(b, 'hengwu', 10, ({ R, G }) => {
    court(b, 16, 13, [{ side: 's', kind: 'door', plaque: '蘅芷清芬', w: 2.6 }], { h: 3.3 });
    b.at(0, 0, -5.5, 0, () => hall(b, { bays: [3, 3.2, 3.6, 3.2, 3], depth: 6.5, porch: 1.4, base: 0.55, colH: 3.3, roof: { type: 'xieshan', round: true, H: 2.6, lift: 0.45 }, doorOpen: true, interior: 'hengwu' }));
    R(0, 7.5, 1.7, 'hu', { tall: 2.5, ry: 0.4 });
    R(-2.6, 8.8, 1.1, 'hu', { tall: 1.7 }); R(2.8, 8.2, 1.0, 'hu', { tall: 1.9 });
    for (const [x, z, s] of [[-4.5, 6.5, 0.8], [4.8, 6.2, 0.9], [-1.5, 10.5, 0.7], [1.8, 10.8, 0.6], [-6, 9, 0.7], [6.5, 9.5, 0.6]]) R(x, z, s, 'huang');
    G('vine', 0, 8, 6, 16, 1, () => true, { minD: 0.9 });
    G('vine', 0, 11.6, 14, 10, 0.8, () => true, { sz: 0.08 });
    G('pine', 0, -22, 14, 7, 1, onLand(2));
  });

  // 8 省亲别墅：玉石牌坊、顾恩思义殿、大观楼及缀锦阁、含芳阁
  site(b, 'xingqin', 22, ({ P }) => {
    b.at(0, 0, 24, 0, () => paifang(b, { text: '省亲别墅', w: 11, h: 6.6 }));
    wall(b, [[-20, 15], [20, 15], [20, -29], [-20, -29], [-20, 15]], { h: 3.4, t: 0.5, base: 'stoneGrey', gaps: [{ at: 20, w: 5, kind: 'door' }] });
    pave(b, 39, 43, 0, -7, 'stone');
    b.at(0, 0, 2, 0, () => hall(b, { bays: [3.6, 4, 4.6, 4, 3.6], depth: 9, base: 1.3, colH: 4.3, col: 'colRed', front: 'lattice', back: 'lattice', roof: { type: 'xieshan', H: 4, lift: 0.7, mat: 'tileGreen' }, over: 1.5, plaque: '顾恩思义', lanterns: true, doorOpen: true, interior: 'xingqin' }));
    for (const s of [-1, 1]) b.at(s * 15, 0, 4, -s * Math.PI / 2, () => hall(b, { bays: [3, 3.2, 3], depth: 5, base: 0.6, colH: 3.2, col: 'colRed', roof: { type: 'xieshan', round: true, H: 2.2, lift: 0.45, mat: 'tileGreen' } }));
    b.at(0, 0, -18, 0, () => hall(b, { bays: [3.2, 3.6, 4, 3.6, 3.2], depth: 8, floors: 2, base: 1.0, colH: 3.6, col: 'colRed', roof: { type: 'xieshan', H: 3.4, lift: 0.7, mat: 'tileGreen' }, over: 1.4, plaque: '大观楼', lanterns: true }));
    for (const s of [-1, 1]) b.at(s * 15.2, 0, -18, 0, () => hall(b, { bays: [2.8, 3, 2.8], depth: 6, floors: 2, base: 0.8, colH: 3.2, col: 'colRed', roof: { type: 'xieshan', H: 2.6, lift: 0.6, mat: 'tileGreen' }, plaque: s > 0 ? '缀锦阁' : '含芳阁' }));
    for (const z of [8, 12]) for (const sx of [-1, 1]) {
      b.cyl('stone', 0.18, 2.2, sx * 3.5, 0, z, 8); b.box('stone', 0.6, 0.1, 0.6, sx * 3.5, 2.2, z);
      lantern(b, sx * 3.5, 2.75, z, 1.1);
    }
    for (const [x, z] of [[-12, 18], [12, 18], [-12, 26], [12, 26]]) P('pine', x, z, 0.85);
    for (const [x, z] of [[-17, 11], [17, 11]]) P('osmanthus', x, z, 0.9);
  });

  // 9 怡红院：粉墙环护，绿柳周垂；蕉棠两植；两边超手游廊
  site(b, 'yihong', 10, ({ P, R, G }) => {
    court(b, 18, 14, [{ side: 'w', off: 6, kind: 'moon', w: 3.2 }, { side: 's', kind: 'door', w: 2.4, plaque: '怡红快绿' }]);
    b.at(0, 0, -6.5, 0, () => hall(b, { bays: [3, 3.2, 3.6, 3.2, 3], depth: 7, porch: 1.5, base: 0.6, colH: 3.4, roof: { type: 'xieshan', H: 2.9, lift: 0.55 }, plaque: '怡红快绿', lanterns: true, doorOpen: true, interior: 'yihong' }));
    for (const sx of [-1, 1]) corridor(b, sx > 0 ? [[13.5, -4], [13.5, 11]] : [[-13.5, 11], [-13.5, -4]], { w: 2, y: 0.3, wall: 'plaster' });
    pave(b, 1.6, 12, 0, 6); pave(b, 20, 1.6, 0, 0.5);
    for (const [x, z, s] of [[-6, 5, 1.1], [-7.8, 6.8, 0.9], [-5, 7.4, 1], [-8.4, 4, 0.95], [-6.6, 2.8, 0.85]]) P('banana', x, z, s);
    P('crabapple', 6.5, 5, 1.25);
    R(-9.5, 9.5, 0.9, 'hu'); R(9.5, 9.8, 0.8, 'huang'); R(4, 9, 0.6, 'huang');
    for (const [x, z] of [[-21, -10], [-21, 4], [-8, 17], [3, 17], [14, 17], [21, 2], [21, -9], [-12, -17], [10, -17]]) P('willow', x, z, 0.9);
    for (const [x, z] of [[0, 25], [4, 26], [-5, 25.5], [9, 26.5], [-10, 25], [14, 27]]) P('furong', x, z, 1);
  });

  // 10 沁芳闸：通外河之闸；闸桥边桃花树下读西厢；花冢
  {
    b.at(105, 0.6, -139, -0.42, () => {
      archBridge(b, { L: 11, w: 3.4, rise: 1.25, y0: 0.05, arches: [{ x: 0, r: 2.3 }] });
      for (const sx of [-1, 1]) b.box('stone', 0.7, 3.8, 0.7, sx * 2.9, -1.9, -2.6);
      b.box('stone', 6.6, 0.55, 0.8, 0, 1.9, -2.6);
      plaque(b, '沁芳闸', 0, 2.55, -2.15, 1.9, 0.5);
    });
    grove('peach', 97, -136, 9, 10, 1, (x, z) => waterDist(x, z) > 1.5 && free(x, z, 0.5));
    grove('peach', 114, -128, 6, 5, 1, (x, z) => waterDist(x, z) > 1.5 && x < 136 && Math.hypot(x - 111, z + 126) > 4.5);
    rock(100.5, -133.5, 0.75, 'huang');
    const [tx, tz] = [92, -124], ty = heightAt(tx, tz);
    const mound = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    b.add('soil', mound, new THREE.Matrix4().makeScale(1.05, 0.55, 1.05).setPosition(tx, ty - 0.1, tz));
    b.box('stone', 0.6, 0.95, 0.16, tx, ty, tz + 1.5);
    for (let i = 0; i < 8; i++) plant('flowers', tx + Math.cos(i) * 2.4, tz + Math.sin(i) * 2.4, 0.8);
    ANCHORS.qinfangzha = { x: 105, y: 9, z: -139, ground: 0.6 };
    ANCHORS.huazhong = { x: tx, y: ty + 3, z: tz };
  }

  // 11 滴翠亭：盖造在池中水上，四面俱是游廊曲桥，雕镂槅子糊着纸
  {
    b.at(36, LAND, 30, 0, () => {
      b.box('stone', 7.4, 2.6, 7.4, 0, -2.6, 0);
      pavilion(b, { n: 4, R: 2.3, base: 0.12, lattice: true, entries: [0, Math.PI / 2], roofType: 'xieshan', H: 2.2, lift: 0.6, plaque: '滴翠亭' });
    });
    flatBridge(b, [[39.6, 30], [45, 33], [50, 29], [55, 32], [60.5, 31], [63, 31.5]], { y: LAND + 0.05 });
    flatBridge(b, [[36, 33.6], [34, 40], [38, 46], [34, 52], [30, 58.5], [29.5, 61]], { y: LAND + 0.05 });
    ANCHORS.dicui = { x: 36, y: 9, z: 30, ground: LAND };
  }

  // 12 秋爽斋：三间屋子并不曾隔断；梧桐芭蕉
  site(b, 'qiushuang', 9, ({ P, R }) => {
    court(b, 15, 11, [{ side: 's', kind: 'door', plaque: '秋爽斋', w: 2.6 }]);
    b.at(0, 0, -4, 0, () => hall(b, { bays: [3.4, 3.8, 3.4], depth: 6, base: 0.5, colH: 3.3, roof: { type: 'xieshan', round: true, H: 2.4, lift: 0.5 }, plaque: '晓翠堂', doorOpen: true, interior: 'qiushuang' }));
    pave(b, 1.6, 8, 0, 5);
    for (const [x, z, s] of [[-8, 4, 1], [-9.5, 5.8, 0.9], [-7.2, 6.4, 0.85]]) P('banana', x, z, s);
    P('wutong', 8, 5, 1); P('wutong', 10.5, -8, 0.95);
    R(-11, 8, 0.8, 'hu'); R(11.5, 8.5, 0.7, 'huang');
    for (const [x, z] of [[-18, -4], [18, 2], [-6, -16], [8, -16]]) P('wutong', x, z, 1);
  });

  // 13 藕香榭：盖在池中，四面有窗，左右有曲廊，后有曲折竹桥
  site(b, 'ouxiang', 8, ({ G }) => {
    b.box('stone', 14, 2.7, 10, 0, -2.4, 0);
    for (const sx of [-1, 1]) b.box('wood', 14, 0.5, 0.08, 0, 0.3, sx * 4.95);
    for (const sx of [-1, 1]) b.box('wood', 0.08, 0.5, 10, sx * 6.95, 0.3, 0);
    hall(b, { bays: [3, 3.4, 3], depth: 5.5, base: 0.3, colH: 3.1, front: 'window', back: 'window', sides: 'window', platform: false, roof: { type: 'xieshan', round: true, H: 2.3, lift: 0.5 }, plaque: '藕香榭', lanterns: true, doorOpen: true, interior: 'ouxiang' });
    for (let z = -6.5; z > -17; z -= 3) b.box('stoneGrey', 1.6, 2.2, 0.6, 0, -1.9, z);
    corridor(b, [[0, -5], [0, -20]], { w: 2, y: 0.35 });
    G('lotus', 0, 11, 9, 70, 1.2, (x, z) => waterDist(x, z) < -1.5, { minD: 1.1 });
    G('lotus', -9, -2, 7, 40, 1.1, (x, z) => waterDist(x, z) < -1.5, { minD: 1.1 });
    G('lotus', 9, 0, 6, 30, 1.1, (x, z) => waterDist(x, z) < -1.5, { minD: 1.1 });
  });
  flatBridge(b, [[-41.5, 29], [-44, 24], [-47.5, 21], [-48.5, 16.5], [-52, 13]], { mat: 'bamboo', w: 1.4, y: LAND });
  b.at(-30, 0, 22, 2.3, () => boat(b, { L: 5.5 }));
  for (const [x, z] of [[-60, 36], [-57, 42]]) plant('osmanthus', x, z, 1);

  // 14 暖香坞 / 蓼风轩
  site(b, 'nuanxiang', 8, ({ P }) => {
    court(b, 11, 9, [{ side: 'e', kind: 'door', plaque: '暖香坞', w: 2.2 }, { side: 'n', off: 4, kind: 'moon', w: 2.8 }]);
    b.at(0, 0, -3.2, 0, () => hall(b, { bays: [3, 3.2, 3], depth: 5, base: 0.45, colH: 3.0, roof: { type: 'xieshan', round: true, H: 2.0, lift: 0.4 }, doorOpen: true, interior: 'nuanxiang' }));
    b.at(-6.8, 0, 3.4, Math.PI / 2, () => hall(b, { bays: [2.6, 2.6], depth: 3.8, base: 0.35, colH: 2.6, front: 'window', roof: { type: 'xuanshan', round: true, H: 1.5 } }));
    P('plum', 4.5, 4.5, 1); P('plum', 7.5, 2.8, 0.9); P('pine', -15, -6, 0.8);
  });

  // 15 紫菱洲 · 缀锦楼：蓼花苇叶，翠荇香菱
  site(b, 'zilingzhou', 16, ({ G }) => {
    b.at(0, 0, -2, 0, () => hall(b, { bays: [3, 3.4, 3], depth: 6, floors: 2, base: 0.6, colH: 3.2, roof: { type: 'xieshan', H: 2.5, lift: 0.55 }, plaque: '缀锦楼', doorOpen: true, interior: 'zilingzhou' }));
    b.box('stone', 12, 0.45, 4.5, 0, 0, 4.2);
    b.box('wood', 12, 0.08, 0.1, 0, 1.2, 6.4); for (let k = -6; k <= 6; k += 1.5) b.box('wood', 0.1, 0.8, 0.1, k, 0.45, 6.4);
    G('liao', 0, 9.5, 7, 34, 1, (x, z) => { const w = waterDist(x, z); return w > -1.5 && w < 1.8; }, { sz: 0.35 });
    G('reed', 0, 10, 8, 30, 1, (x, z) => { const w = waterDist(x, z); return w > -2 && w < 1; }, { sz: 0.4 });
    G('lotus', 0, 15, 7, 30, 0.55, (x, z) => waterDist(x, z) < -1, { minD: 0.8 });
    G('willow', 0, -12, 8, 3, 1, onLand(2));
  });

  // 16 栊翠庵：十数株红梅，如胭脂一般
  site(b, 'longcui', 9, ({ G, P }) => {
    court(b, 11, 10.5, [{ side: 's', kind: 'door', plaque: '栊翠庵', w: 2.6 }], { mat: 'temple', h: 3.2 });
    b.at(0, 0, -4, 0, () => hall(b, { bays: [3, 3.6, 3], depth: 6, base: 0.7, colH: 3.4, col: 'colRed', roof: { type: 'xieshan', H: 2.7, lift: 0.6 }, doorOpen: true, interior: 'longcui' }));
    for (const s of [-1, 1]) b.at(s * 7.4, 0, 3.2, -s * Math.PI / 2, () => hall(b, { bays: [2.4, 2.4], depth: 3.6, base: 0.35, colH: 2.6, front: 'window', roof: { type: 'xuanshan', round: true, H: 1.4 } }));
    b.cyl('ridge', 0.45, 0.8, 0, 0, 3.5, 10, 0.3); b.cyl('ridge', 0.55, 0.12, 0, 0.8, 3.5, 10);
    pave(b, 1.6, 9, 0, 5);
    for (const [x, z] of [[-3.5, 1.5], [3.5, 1.5], [-3.8, 7.5], [3.6, 7.8]]) P('plum', x, z, 0.95);
    G('plum', 0, 16, 9, 9, 1, onLand(1.5));
    G('pine', 0, -18, 12, 5, 1, onLand(2));
  });

  // 17 芦雪庵：傍山临水，茅檐土壁，槿篱竹牖，四面芦苇掩覆
  site(b, 'luxue', 7, ({ G }) => {
    b.at(-3.6, 0, -1.8, 0, () => cottage(b, { w: 5.8, d: 4, h: 2.4, interior: 'luxue' }));
    b.at(3.4, 0, -1.2, 0, () => cottage(b, { w: 5, d: 3.6, h: 2.3 }));
    plaque(b, '芦雪广', -3.6, 2.1, 0.36, 1.6, 0.45);
    fence(b, [[-7.2, 3.2], [7.2, 3.2]], { h: 0.9 });
    G('reed', 0, 8, 10, 90, 1, (x, z) => { const w = waterDist(x, z); return w > -2.2 && w < 3; }, { minD: 0.7 });
    G('reed', -9, 0, 5, 30, 1, onLand(0), { minD: 0.8 });
    G('reed', 9, 0, 5, 30, 1, onLand(0), { minD: 0.8 });
  });

  // 18 凸碧山庄：山之高处
  site(b, 'tubi', 10, ({ G }) => {
    b.box('stone', 14, 0.6, 12, 0, -0.35, 0);
    hall(b, { bays: [3, 3.6, 3], depth: 6, base: 0.55, front: 'open', back: 'open', sides: 'open', rail: true, colH: 3.2, col: 'colRed', roof: { type: 'xieshan', H: 2.6, lift: 0.65 }, plaque: '凸碧山庄', interior: 'tubi' });
    G('osmanthus', 0, 9, 6, 4, 1, () => true, { sz: 0.3 });
    G('osmanthus', 0, -9, 6, 3, 1, () => true, { sz: 0.3 });
  });

  // 19 凹晶溪馆：山之低洼近水处
  site(b, 'aojing', 7, ({ P }) => {
    b.box('stone', 9, 2.8, 4.5, 0, -2.6, 5.4);
    for (let k = -4.4; k <= 4.4; k += 1.1) b.box('stone', 0.14, 0.7, 0.14, k, 0.18, 7.5);
    b.box('stone', 9, 0.1, 0.16, 0, 0.8, 7.5);
    hall(b, { bays: [2.8, 3.2, 2.8], depth: 4.6, base: 0.35, colH: 3.0, front: 'open', back: 'window', sides: 'window', rail: true, roof: { type: 'xieshan', round: true, H: 1.9, lift: 0.45 }, plaque: '凹晶溪馆', interior: 'aojing' });
    P('osmanthus', -6, 4, 0.8); P('willow', 6, 8, 0.8);
  });

  // 20 红香圃 · 芍药栏
  site(b, 'hongxiang', 8, ({ G, R, P }) => {
    b.at(0, 0, -3, 0, () => hall(b, { bays: [3, 3.4, 3], depth: 5, base: 0.45, front: 'open', back: 'wall', sides: 'open', rail: true, colH: 3.0, roof: { type: 'xieshan', round: true, H: 2.0, lift: 0.45 }, plaque: '红香圃', interior: 'hongxiang' }));
    b.box('stoneGrey', 12, 0.35, 3.2, 0, 0, 5.2);
    fence(b, [[-6.2, 3.5], [6.2, 3.5], [6.2, 6.9], [-6.2, 6.9], [-6.2, 3.5]], { mat: 'wood', h: 0.75, spacing: 0.6 });
    G('peony', 0, 5.2, 5.6, 60, 1.25, () => true, { sz: 0.27, minD: 0.45 });
    for (const [x, z, s, k] of [[8, 7, 1.2, 'huang'], [9.5, 5.5, 0.9, 'hu'], [10, 8.6, 0.8, 'huang']]) R(x, z, s, k);
    b.box('stone', 2, 0.45, 0.7, 8.6, 0, 9.8);
    P('crabapple', -9, 6, 1); P('peach', -9, -7, 0.9);
  });

  buildVillage(b);
  buildPerimeter(b);
  autoBridges(b);
  shoreRocks();
  gardenTrees();
  return b.build();
}

// 园墙：随地形起伏，水口处留门洞
function buildPerimeter(b) {
  const { x0, x1, z0, z1 } = GARDEN;
  wall(b, [[x0, z1], [x1, z1], [x1, z0], [x0, z0], [x0, z1]], {
    h: 3.3, t: 0.5, step: 3.5,
    ground: (x, z) => Math.max(LAND, heightAt(x, z)),
    bottom: (x, z, gy) => (waterDist(x, z) < 1.2 ? LAND + 0.9 : gy - 0.5),
    gaps: [{ at: -x0, w: 17.6, kind: 'open' }],
  });
}

// 园路过水处架平桥
function autoBridges(b) {
  for (const line of PATHS) {
    let run = null;
    const flush = (end) => {
      if (run && run.len > 0.8) {
        const [ax, az] = run.a, [ex, ez] = end, L = Math.hypot(ex - ax, ez - az) || 1, ux = (ex - ax) / L, uz = (ez - az) / L;
        flatBridge(b, [[ax - ux * 1.5, az - uz * 1.5], [ex + ux * 1.5, ez + uz * 1.5]], { y: LAND + 0.1, w: 2.2 });
      }
      run = null;
    };
    for (let i = 0; i < line.length - 1; i++) {
      const [x1, z1] = line[i], [x2, z2] = line[i + 1], L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / 0.5);
      for (let k = 0; k <= n; k++) {
        const x = x1 + ((x2 - x1) * k) / n, z = z1 + ((z2 - z1) * k) / n;
        if (heightAt(x, z) < 0.3) { if (!run) run = { a: [x, z], len: 0 }; else run.len += L / n; run.e = [x, z]; }
        else if (run) flush([x, z]);
      }
    }
    if (run) flush(run.e);
  }
}

// 驳岸：湖石、黄石沿水散置
function shoreRocks() {
  let s = 99;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const edge = (pts, closed, step) => {
    const P = closed ? [...pts, pts[0]] : pts;
    for (let i = 0; i < P.length - 1; i++) {
      const [x1, z1] = P[i], [x2, z2] = P[i + 1], L = Math.hypot(x2 - x1, z2 - z1);
      for (let d = 0; d < L; d += step * (0.6 + rnd() * 0.8)) {
        const x = x1 + ((x2 - x1) * d) / L, z = z1 + ((z2 - z1) * d) / L;
        if (!free(x, z, -3) && waterDist(x, z) > -3) continue;
        rock(x + (rnd() - 0.5), z + (rnd() - 0.5), 0.9 + rnd() * 1.1, rnd() < 0.25 ? 'hu' : 'huang', { y: 0.0, tall: rnd() < 0.25 ? 1.1 : 0.75 });
        if (rnd() < 0.35) rock(x + (rnd() - 0.5) * 2, z + (rnd() - 0.5) * 2, 0.5 + rnd() * 0.5, 'huang', { y: 0.2 });
      }
    }
  };
  LAKES.forEach((p) => edge(p, true, 2.8));
  STREAMS.forEach((st) => {
    const off = st.w / 2 + 0.2;
    for (const sg of [1, -1]) {
      const pts = st.pts.map(([x, z], i) => {
        const [ax, az] = st.pts[Math.max(0, i - 1)], [bx, bz] = st.pts[Math.min(st.pts.length - 1, i + 1)];
        const L = Math.hypot(bx - ax, bz - az) || 1;
        return [x - ((bz - az) / L) * off * sg, z + ((bx - ax) / L) * off * sg];
      });
      edge(pts, false, 5);
    }
  });
}

// 园中花木：水边垂柳，山上松柏，草地槐、梧、枫，竹丛、桃杏
function gardenTrees() {
  let s = 4242;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  LAKES.forEach((poly) => {
    const P = [...poly, poly[0]];
    for (let i = 0; i < P.length - 1; i++) {
      const [x1, z1] = P[i], [x2, z2] = P[i + 1], L = Math.hypot(x2 - x1, z2 - z1);
      for (let d = 4; d < L; d += 9 + rnd() * 6) {
        const x = x1 + ((x2 - x1) * d) / L, z = z1 + ((z2 - z1) * d) / L;
        const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
        const dl = Math.hypot(x - cx, z - cz), ox = x + ((x - cx) / dl) * 4.5, oz = z + ((z - cz) / dl) * 4.5;
        if (free(ox, oz, 1.2)) { plant('willow', ox, oz, 0.85 + rnd() * 0.3); BLOCK.push([ox, oz, 2.5]); }
      }
    }
  });
  STREAMS.forEach((st) => {
    for (let i = 0; i < st.pts.length - 1; i++) {
      const [x1, z1] = st.pts[i], [x2, z2] = st.pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1);
      for (let d = 3; d < L; d += 13 + rnd() * 8) {
        const sg = rnd() < 0.5 ? 1 : -1, off = st.w / 2 + 3.5;
        const x = x1 + ((x2 - x1) * d) / L - ((z2 - z1) / L) * off * sg, z = z1 + ((z2 - z1) * d) / L + ((x2 - x1) / L) * off * sg;
        if (free(x, z, 1.2)) { plant('willow', x, z, 0.8 + rnd() * 0.3); BLOCK.push([x, z, 2.5]); }
      }
    }
  });
  // 散植
  const pick = (y) => {
    const r = rnd();
    if (y > LAND + 5) return r < 0.6 ? 'pine' : r < 0.8 ? 'maple' : 'sophora';
    if (y > LAND + 2) return r < 0.35 ? 'pine' : r < 0.6 ? 'maple' : r < 0.8 ? 'wutong' : 'osmanthus';
    return r < 0.3 ? 'sophora' : r < 0.5 ? 'wutong' : r < 0.62 ? 'maple' : r < 0.74 ? 'peach' : r < 0.84 ? 'crabapple' : 'osmanthus';
  };
  for (let i = 0; i < 5200; i++) {
    const x = GARDEN.x0 + 6 + rnd() * (GARDEN.x1 - GARDEN.x0 - 12), z = GARDEN.z0 + 6 + rnd() * (GARDEN.z1 - GARDEN.z0 - 12);
    const y = heightAt(x, z);
    const dens = y > LAND + 2 ? 0.75 : 0.2;
    if (rnd() > dens || !free(x, z, 2.5)) continue;
    plant(pick(y), x, z, 0.85 + rnd() * 0.35);
    BLOCK.push([x, z, 3.2]);
  }
  // 竹丛与灌木
  for (let i = 0; i < 18; i++) {
    const x = GARDEN.x0 + 10 + rnd() * (GARDEN.x1 - GARDEN.x0 - 20), z = GARDEN.z0 + 10 + rnd() * (GARDEN.z1 - GARDEN.z0 - 20);
    if (free(x, z, 3)) { grove('bamboo', x, z, 3.5, 30, 1, (a, c) => free(a, c, 0.5)); BLOCK.push([x, z, 4]); }
  }
  for (let i = 0; i < 1600; i++) {
    const x = GARDEN.x0 + 5 + rnd() * (GARDEN.x1 - GARDEN.x0 - 10), z = GARDEN.z0 + 5 + rnd() * (GARDEN.z1 - GARDEN.z0 - 10);
    if (rnd() < 0.5 && free(x, z, 1)) { plant(rnd() < 0.8 ? 'shrub' : 'flowers', x, z, 0.7 + rnd() * 0.5); if (rnd() < 0.5) plant('flowers', x + 1, z + 0.6, 0.8); }
  }
  // 园中水面荷叶
  for (let i = 0; i < 500; i++) {
    const x = -50 + rnd() * 112, z = -4 + rnd() * 64;
    if (waterDist(x, z) < -2.5 && Math.hypot(x - 36, z - 30) > 6) plant('lotus', x, z, 0.8 + rnd() * 0.6);
  }
}
