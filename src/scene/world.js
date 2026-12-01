// 场景总装：构建、画质、时令、拾取
import * as THREE from 'three';
import { buildTerrain, buildPaths, buildField } from './terrain.js';
import { makeWater } from './water.js';
import { buildSites, ANCHORS } from './sites3d.js';
import { ROOMS, makeRoomLights, updateRoomLights } from './interior.js';
import { buildRocks } from './rocks.js';
import { buildPlants, setPlantSeason } from './plants.js';
import { Atmosphere } from './sky.js';
import { Weather, buildGlows, buildChimneySmoke, weatherFor } from './particles.js';
import { GLOWS } from './arch.js';
import { CHIMNEYS } from './village.js';
import { MAT, U } from './materials.js';
import { heightAt, LAND } from './layout.js';

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

export class World {
  constructor(renderer, camera) {
    this.r = renderer; this.cam = camera;
    this.scene = new THREE.Scene();
    camera.layers.enable(1);
    this.quality = 'high';
    this.anchors = ANCHORS;
  }

  async build(progress = () => {}) {
    const s = this.scene;
    progress(0.08, '铺地叠山');
    await frame();
    this.atmo = new Atmosphere(s, this.r);
    s.add(buildTerrain());
    const paths = buildPaths(); paths.layers.set(1); s.add(paths);
    this.field = buildField(); s.add(this.field);
    progress(0.3, '起造楼阁');
    await frame();
    const sites = buildSites();
    s.add(sites);
    this.sites = sites;
    this.roomLights = makeRoomLights(s);
    this.rooms = ROOMS;
    this.activeRoom = null;
    progress(0.55, '点石栽花');
    await frame();
    this.rocks = buildRocks();
    s.add(this.rocks);
    this.plants = buildPlants();
    // 小型植物不进倒影
    const big = new Set([MAT.foliage, MAT.bark, MAT.willow]);
    this.plants.children.forEach((m) => { if (!big.has(m.material)) m.layers.set(1); });
    s.add(this.plants);
    // 事件取景避障只用建筑、山石与乔木，不含人、水、地面
    this.occluders = [sites, this.rocks, this.plants];
    this.glows = buildGlows(GLOWS); s.add(this.glows);
    this.weather = new Weather(s);
    this.smoke = buildChimneySmoke(CHIMNEYS); s.add(this.smoke.group);
    progress(0.7, '引泉入园');
    await frame();
    this.setQuality(this.quality);
    this.setAmbience('spring', 'day', null, true);
    progress(0.8, '调和丹青');
    await frame();
    try { await this.r.compileAsync(s, this.cam); } catch { /* 旧浏览器同步编译 */ }
    progress(1, '');
  }

  setQuality(q) {
    this.quality = q;
    const hi = q === 'high';
    this.r.setPixelRatio(Math.min(devicePixelRatio, hi ? 1.75 : 1));
    const sun = this.atmo.sun;
    const size = hi ? 4096 : 2048;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
    }
    this.r.shadowMap.needsUpdate = true;
    if (this.water) { this.scene.remove(this.water); this.water.dispose?.(); this.water.material.dispose(); }
    this.water = makeWater(hi, this.r);
    if (hi) this.water.getReflectionCamera(this.cam).layers.set(0);
    this.water.position.y = 0;
    this.scene.add(this.water);
  }

  setAmbience(season, time, weather = null, instant = false) {
    this.atmo.set(season, time, weather, instant);
    setPlantSeason(season);
    this.field.userData.setSeason(season);
    MAT.crop.color.setHex({ spring: 0xb8c96a, summer: 0x7f9f4e, autumn: 0xd0ae58, winter: 0x8a7c62 }[season]);
    const kind = weatherFor(season, time, weather);
    this.weather.set(kind);
    this.smoke.group.visible = kind !== 'rain';
    this.ambience = { season, time, weather };
  }

  update(dt, t) {
    U.uTime.value = t;
    this.atmo.update(dt, this.cam);
    this.weather.update(this.cam, Math.max(LAND, heightAt(this.cam.position.x, this.cam.position.z)));
    this.smoke.update(dt, t);
    updateRoomLights(this.cam.position, this.activeRoom);
  }

  // 由屏幕坐标求：命中的景点 id 与地面点
  pick(ndc) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.cam);
    const o = ray.ray.origin, d = ray.ray.direction;
    let best = null, bt = Infinity;
    const sph = new THREE.Sphere(), hit = new THREE.Vector3();
    for (const [id, a] of Object.entries(ANCHORS)) {
      if (id === 'huazhong') continue;
      sph.center.set(a.x, (a.ground ?? LAND) + 4, a.z); sph.radius = id === 'xingqin' ? 20 : 10;
      if (ray.ray.intersectSphere(sph, hit)) { const t = hit.distanceTo(o); if (t < bt) { bt = t; best = id; } }
    }
    // 地面点（沿射线步进求交）
    let ground = null, t = 0;
    for (let i = 0; i < 1200; i++) {
      t += 0.5 + t * 0.01;
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y <= Math.max(heightAt(x, z), LAND - 0.6)) { ground = new THREE.Vector3(x, Math.max(heightAt(x, z), LAND), z); break; }
    }
    if (ground && best && bt > ground.distanceTo(o) + 25) best = null;
    return { site: best, ground };
  }
}
