import * as THREE from 'three';
import { World } from './scene/world.js';
import { Controls } from './controls.js';
import { SITES, TOUR } from './data/sites.js';
import { PLACES, LAND, heightAt } from './scene/layout.js';
import { loading } from './scene/materials.js';
import { $, $$, cn, hui, cardHTML, poemHTML, poemFoot, indexHTML, Labels, MiniMap, siteById, siteIndex, SEASON_CN, TIME_CN } from './ui/ui.js';

const canvas = $('#c');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  showError('此浏览器无法启用 WebGL，三维场景无法显示。请换用新版 Chrome、Edge、Safari 或 Firefox。');
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setSize(innerWidth, innerHeight);

const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.4, 6000);
const world = new World(renderer, camera);
const controls = new Controls(camera, canvas);
const lite = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || innerWidth < 760;
world.quality = lite ? 'lite' : 'high';

const S = { site: null, tour: null, labels: true, voice: true, season: 'spring', time: 'day', weather: '' };
// 底部景点条只列八处主要景致（宝黛钗居所在前），其余收入「诸景」面板
const MAJOR = ['xiaoxiang', 'yihong', 'hengwu', 'qinfangting', 'daoxiang', 'qiushuang', 'longcui', 'hongxiang'];

function showError(msg) {
  const e = $('#loadErr'); e.textContent = msg; e.classList.remove('hidden');
}
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms);
}
const setProgress = (k, msg) => {
  $('#loadRing').setAttribute('stroke-dashoffset', String(1 - k));
  if (msg !== undefined) $('#loadStep').textContent = msg || ' ';
};

// ---------- 选景 ----------
function anchorOf(id) {
  const a = world.anchors[id], p = PLACES[id];
  return { target: new THREE.Vector3(a.x, (a.ground ?? LAND) + 2, a.z), view: p ? p.view : [0, 22, 40] };
}
function flyToSite(id, dur = 2.4, viewOverride) {
  const { target, view } = anchorOf(id);
  controls.flyTo(target, viewOverride || view, dur);
}
function selectSite(id, { fly = true, openCard = true } = {}) {
  const s = siteById(id);
  if (!s) return;
  S.site = id;
  $$('#sites button[data-site], #sitesGrid button').forEach((b) => b.classList.toggle('on', b.dataset.site === id));
  labels.setActive(id); map.setActive(id);
  if (openCard) showCard(s);
  if (fly) flyToSite(id);
}
function showCard(s) {
  const card = $('#card');
  $('#cardBody').innerHTML = cardHTML(s);
  card.classList.remove('hidden');
  card.scrollTop = 0;
  document.body.classList.add('cardopen');
  setMapMin(true, true);
  $$('.story > button', card).forEach((b) => b.addEventListener('click', () => {
    const box = b.parentElement, open = !box.classList.contains('open');
    $$('.story.open', card).forEach((x) => { x.classList.remove('open'); x.firstElementChild.setAttribute('aria-expanded', 'false'); });
    box.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open));
  }));
  $$('.story .enter', card).forEach((b) => b.addEventListener('click', () => enterStory(s, s.stories[+b.dataset.i])));
  $$('[data-poem]', card).forEach((b) => b.addEventListener('click', () => openPoem(s, s.poems[+b.dataset.poem])));
}
// 景点卡片与右上园图同处一侧：开卡时临时收起园图，关卡时恢复用户原先的状态
let mapUserMin = false;
function setMapMin(min, auto) {
  if (!auto) mapUserMin = min;
  const m = auto ? (min || mapUserMin) : min;
  $('#map').classList.toggle('min', m); $('#mapToggle').textContent = m ? '＋' : '－';
}
function closeCard() {
  $('#card').classList.add('hidden');
  document.body.classList.remove('cardopen');
  setMapMin(false, true);
  S.site = null; labels.setActive(null); map.setActive(null);
  $$('#sites button[data-site], #sitesGrid button').forEach((b) => b.classList.remove('on'));
}
function openStory(s, i) {
  selectSite(s.id);
  requestAnimationFrame(() => {
    const box = $(`#card .story[data-i="${i}"]`);
    if (box && !box.classList.contains('open')) box.firstElementChild.click();
    box?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

// 入此景：切换到情节发生时的季节、时辰
function enterStory(s, st) {
  setAmbience(st.season, st.time, st.weather || (st.hui === 76 || st.hui === 75 ? 'moon' : ''));
  flyToSite(s.id, 2.6);
  showCaption(`${hui(st.hui)}`, `${s.name} · ${st.title}`, st.quote || st.summary, st.quote ? st.summary : '');
  clearTimeout(enterStory.h);
  enterStory.h = setTimeout(() => { if (!S.tour) hideCaption(); }, 16000);
}
function showCaption(no, title, orig, gloss) {
  $('#capNo').textContent = no; $('#capTitle').textContent = title;
  $('#capOrig').textContent = orig; $('#capGloss').textContent = gloss || '';
  $('#capGloss').classList.toggle('hidden', !gloss);
  const c = $('#caption'); c.classList.remove('hidden');
  const p = c.firstElementChild; p.style.animation = 'none'; p.offsetWidth; p.style.animation = '';
}
function hideCaption() { $('#caption').classList.add('hidden'); }
// 主动关闭字幕：同时取消 16 秒自动隐藏的定时器
function dismissCaption() { clearTimeout(enterStory.h); hideCaption(); }

// ---------- 时令 ----------
function setAmbience(season, time, weather = '', instant = false) {
  S.season = season; S.time = time; S.weather = weather;
  world.setAmbience(season, time, weather || null, instant);
  $('#btnSeason').textContent = `${SEASON_CN[season]} · ${TIME_CN[time]}${weather === 'rain' ? ' · 雨' : weather === 'moon' ? ' · 月' : ''}`;
  syncSeg('season', season); syncSeg('time', time); syncSeg('weather', weather);
}
function syncSeg(opt, v) { $$(`.seg[data-opt="${opt}"] button`).forEach((b) => b.classList.toggle('on', b.dataset.v === v)); }

// ---------- 诗笺 ----------
function openPoem(site, p) {
  $('#poemBody').innerHTML = poemHTML(p);
  $('#poemFoot').innerHTML = poemFoot(p, site);
  $('#poemView').classList.remove('hidden');
  const v = $('#poemBody'); v.scrollLeft = v.scrollWidth;
}

// ---------- 目录 ----------
let tab = 'sites';
function renderIndex() {
  $('#indexList').innerHTML = indexHTML(tab, $('#search').value);
  $$('#indexList .idx-item').forEach((b) => b.addEventListener('click', () => {
    const s = siteById(b.dataset.site);
    closePanels();
    if (b.dataset.poem !== undefined) { selectSite(s.id); openPoem(s, s.poems[+b.dataset.poem]); }
    else if (b.dataset.story !== undefined) openStory(s, +b.dataset.story);
    else selectSite(s.id);
  }));
}
function openIndex(t) {
  closePanels();
  if (t) tab = t;
  $$('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  $('#indexPanel').classList.remove('hidden');
  renderIndex();
  setTimeout(() => $('#search').focus({ preventScroll: true }), 50);
}
function closePanels() { $$('.pop, .sheet, #poemView').forEach((p) => p.classList.add('hidden')); $('#sceneNote').classList.remove('paneldim'); }

// ---------- 贾政游园 ----------
const TOUR_MP3 = {};
for (const [k, url] of Object.entries(import.meta.glob('./assets/voice/tour_*.mp3', { eager: true, query: '?url', import: 'default' }))) TOUR_MP3[+k.match(/(\d+)\.mp3$/)[1]] = url;
const audio = new Audio();
let voices = [];
const GOOD_VOICE = /Natural|Neural|Online|Premium|Enhanced|增强|高品质/i;
const loadVoices = () => {
  voices = (speechSynthesis?.getVoices?.() || []).filter((v) => /^zh|cmn/i.test(v.lang));
  const score = (v) => (GOOD_VOICE.test(v.name) ? 4 : 0) + (/zh-CN|cmn/i.test(v.lang) ? 2 : 0) + (v.localService ? 0 : 1);
  voices.sort((a, b) => score(b) - score(a));
};
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function stopVoice() { audio.onended = audio.onerror = null; audio.pause(); speechSynthesis?.cancel?.(); }
function speakTTS(text, done) {
  if (!voices.length) return false;
  const u = new SpeechSynthesisUtterance(text.replace(/[“”‘’]/g, ''));
  u.voice = voices[0]; u.lang = u.voice.lang; u.rate = 0.9;
  u.onend = done; u.onerror = done;
  speechSynthesis.speak(u);
  return true;
}
function speak(text, done, idx) {
  if (!S.voice) return false;
  stopVoice();
  const url = TOUR_MP3[idx];
  if (!url) return speakTTS(text, done);
  let fell = false;
  const fallback = () => { if (fell) return; fell = true; audio.onended = audio.onerror = null; if (!speakTTS(text, done)) setTimeout(done, 3000 + text.length * 200); };
  audio.src = url; audio.onended = done; audio.onerror = fallback;
  audio.play().catch((e) => { if (e.name !== 'AbortError') fallback(); });
  return true;
}
function startTour(i = 0) {
  closePanels(); closeCard();
  if (controls.mode === 'walk') setMode('orbit');
  setAmbience('spring', 'day', '');
  S.tour = { i: -1, paused: false, timer: null };
  document.body.classList.add('touring');
  $('#tourCtl').classList.remove('hidden');
  tourStep(i);
}
function tourStep(i) {
  const T = S.tour;
  if (!T) return;
  if (i >= TOUR.length) { stopTour(); toast('游园毕。点「诸景」再访他处，或「目录」按回目细看'); return; }
  i = Math.max(0, i);
  T.i = i; clearTimeout(T.timer); stopVoice();
  const step = TOUR[i], s = siteById(step.site);
  const prevSame = i > 0 && TOUR[i - 1].site === step.site;
  const v = PLACES[step.site]?.view || [0, 22, 40];
  const view = prevSame ? [v[0] + 35, v[1] - 4, v[2] * 0.8] : v;
  if (step.site === 'qinfangzha') flyToSite('qinfangzha', 3, [-40, 20, 40]); else flyToSite(step.site, prevSame ? 3.2 : 3, view);
  labels.setActive(step.site); map.setActive(step.site);
  $$('#sites button[data-site]').forEach((b) => b.classList.toggle('on', b.dataset.site === step.site));
  showCaption(`第${cn(i + 1)}幕 / ${cn(TOUR.length)}`, `${s.name} · ${step.title}`, step.orig, step.gloss);
  $('#tPos').textContent = `第${cn(i + 1)}幕 · ${s.short}`;
  schedule();
}
function schedule() {
  const T = S.tour;
  if (!T || T.paused) return;
  const step = TOUR[T.i], myI = T.i;
  const next = () => { if (S.tour && S.tour.i === myI && !S.tour.paused) T.timer = setTimeout(() => tourStep(myI + 1), 1600); };
  if (!speak(step.orig, next, myI)) T.timer = setTimeout(() => tourStep(myI + 1), 4000 + step.orig.length * 230 + step.gloss.length * 60);
}
function togglePause() {
  const T = S.tour; if (!T) return;
  T.paused = !T.paused;
  $('#tPlay').classList.toggle('paused', T.paused);
  clearTimeout(T.timer);
  // mp3 可原地暂停续播；浏览器语音只能停掉重读
  if (T.paused) { if (audio.onended && !audio.paused) audio.pause(); else stopVoice(); }
  else if (audio.onended && audio.ended) tourStep(T.i + 1);
  else if (audio.onended && audio.paused && !audio.ended && audio.currentTime > 0) audio.play().catch(() => schedule());
  else schedule();
}
function stopTour() {
  if (!S.tour) return;
  clearTimeout(S.tour.timer); stopVoice();
  S.tour = null;
  document.body.classList.remove('touring');
  $('#tourCtl').classList.add('hidden');
  $('#tPlay').classList.remove('paused');
  hideCaption();
}

// ---------- 模式 ----------
function setMode(m) {
  controls.setMode(m);
  $('#btnMode').textContent = m === 'walk' ? '俯瞰' : '漫步';
  if (m === 'walk') toast('漫步：拖动环顾，W A S D 行走，双击某处走过去');
}

// ---------- 界面初始化 ----------
let labels, map;
function initUI() {
  $('#sites').innerHTML = MAJOR.map((id, i) => { const s = siteById(id); return `<button type="button" class="major" data-site="${id}" title="${s.name} (${i + 1})">${s.short}</button>`; }).join('')
    + `<button type="button" id="btnSites" title="园中二十处景致全览">诸景</button>`;
  $$('#sites button[data-site]').forEach((b) => b.addEventListener('click', () => { stopTour(); selectSite(b.dataset.site); }));
  $('#sitesGrid').innerHTML = SITES.map((s) => `<button type="button" data-site="${s.id}" title="${s.name}"><span class="nm">${s.short}</span><span class="ow">${s.resident || ''}</span></button>`).join('');
  $$('#sitesGrid button').forEach((b) => b.addEventListener('click', () => { closePanels(); stopTour(); selectSite(b.dataset.site); }));
  labels = new Labels($('#labels'), world.anchors, (id) => { stopTour(); selectSite(id); });
  map = new MiniMap($('#mapBody'), (id) => { stopTour(); selectSite(id); });
  $('#mapToggle').addEventListener('click', () => setMapMin(!$('#map').classList.contains('min')));
  $('#card .close').addEventListener('click', closeCard);
  $('#capClose').addEventListener('click', dismissCaption);
  $('#btnTour').addEventListener('click', () => startTour(0));
  $('#tPrev').addEventListener('click', () => tourStep(S.tour.i - 1));
  $('#tNext').addEventListener('click', () => tourStep(S.tour.i + 1));
  $('#tPlay').addEventListener('click', togglePause);
  $('#tExit').addEventListener('click', stopTour);
  $('#btnIndex').addEventListener('click', () => openIndex());
  $('#btnMode').addEventListener('click', () => setMode(controls.mode === 'walk' ? 'orbit' : 'walk'));
  const pop = (id) => { const p = $(id), was = p.classList.contains('hidden'); closePanels(); if (was) p.classList.remove('hidden'); };
  // 诸景面板与左下场景说明同侧，弹出时暂隐说明，关上恢复
  $('#btnSites').addEventListener('click', () => { pop('#sitesPanel'); $('#sceneNote').classList.toggle('paneldim', !$('#sitesPanel').classList.contains('hidden')); });
  $('#btnSeason').addEventListener('click', () => pop('#seasonPanel'));
  $('#btnMore').addEventListener('click', () => pop('#morePanel'));
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; $$('.tabs button').forEach((x) => x.classList.toggle('on', x === b)); renderIndex(); }));
  $('#search').addEventListener('input', renderIndex);
  $$('.sheet .x, #poemView .x').forEach((b) => b.addEventListener('click', closePanels));
  $('#poemView').addEventListener('click', (e) => { if (e.target.id === 'poemView') closePanels(); });
  $$('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const opt = seg.dataset.opt, v = b.dataset.v;
    if (opt === 'season') setAmbience(v, S.time, S.weather);
    else if (opt === 'time') setAmbience(S.season, v, S.weather);
    else if (opt === 'weather') setAmbience(S.season, v === 'moon' ? 'night' : S.time, v);
    else if (opt === 'quality') { world.setQuality(v); syncSeg('quality', v); toast(v === 'high' ? '高画质：倒影与细阴影' : '轻量：关闭倒影'); }
    else if (opt === 'labels') { S.labels = v === 'on'; $('#labels').classList.toggle('off', !S.labels); syncSeg('labels', v); }
    else if (opt === 'voice') {
      S.voice = v === 'on'; syncSeg('voice', v);
      stopVoice();
      if (S.tour) { clearTimeout(S.tour.timer); schedule(); }
    }
  }));
  syncSeg('quality', world.quality); syncSeg('labels', 'on'); syncSeg('voice', 'on');
  $('#actReset').addEventListener('click', () => { closePanels(); closeCard(); stopTour(); if (controls.mode === 'walk') setMode('orbit'); controls.flyTo(new THREE.Vector3(0, 2, 10), [0, 38, 320], 2.5); });
  $('#actHelp').addEventListener('click', () => { closePanels(); $('#helpPanel').classList.remove('hidden'); });
  $('#actHide').addEventListener('click', () => { closePanels(); toggleUI(); });
  $('#btnShowUI').addEventListener('click', toggleUI);
  $('#actShot').addEventListener('click', () => {
    renderer.render(world.scene, camera);
    canvas.toBlob((b) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = `大观园-${SEASON_CN[S.season]}${TIME_CN[S.time]}.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
    closePanels();
  });

  controls.onClick = (e) => {
    closePanels();
    const { site } = world.pick(ndc(e));
    if (site && siteById(site)) { stopTour(); selectSite(site, { fly: false }); }
  };
  controls.onDblClick = (e) => {
    const { site, ground } = world.pick(ndc(e));
    stopTour();
    if (controls.mode === 'walk') { if (ground) controls.walkTo(ground); return; }
    if (site && siteById(site)) selectSite(site);
    else if (ground) controls.flyTo(ground.clone().setY(ground.y + 1.5), [THREE.MathUtils.radToDeg(controls.theta), Math.max(18, 90 - THREE.MathUtils.radToDeg(controls.phi)), Math.min(controls.r, 60)], 1.6);
  };
  addEventListener('keydown', onKey);
}
const ndc = (e) => new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
function toggleUI() {
  const h = document.body.classList.toggle('hideui');
  $('#btnShowUI').classList.toggle('hidden', !h);
}
function onKey(e) {
  if (e.target.closest?.('input, textarea')) { if (e.key === 'Escape') closePanels(); return; }
  const k = e.key;
  if (k === 'Escape') {
    const open = $$('.pop, .sheet, #poemView').some((p) => !p.classList.contains('hidden'));
    if (open) closePanels(); else if (S.tour) stopTour(); else if (!$('#caption').classList.contains('hidden')) dismissCaption(); else if (!$('#card').classList.contains('hidden')) closeCard();
  } else if (k === 'Enter' && !S.tour && e.target === document.body) startTour(0);
  else if (k === ' ' && S.tour) { e.preventDefault(); togglePause(); }
  else if (k === 'ArrowRight' && S.tour) tourStep(S.tour.i + 1);
  else if (k === 'ArrowLeft' && S.tour) tourStep(S.tour.i - 1);
  else if (k === 't' || k === 'T') openIndex();
  else if (k === 'h' || k === 'H') toggleUI();
  else if (k === 'g' || k === 'G') setMode(controls.mode === 'walk' ? 'orbit' : 'walk');
  else if (/^[0-9]$/.test(k) && !e.metaKey && !e.ctrlKey) { const id = MAJOR[(+k + 9) % 10]; if (id) { stopTour(); selectSite(id); } }
}

// ---------- 场景说明（最近的景点）----------
let noteId = undefined;
function updateNote() {
  const p = controls.mode === 'walk' ? controls.walkPos : controls.target;
  let best = null, bd = 70;
  for (const s of SITES) { const a = world.anchors[s.id]; if (!a) continue; const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; best = s; } }
  if (controls.r > 200 && controls.mode === 'orbit') best = null;
  const id = best ? best.id : null;
  if (id === noteId) return;
  noteId = id;
  const n = $('#sceneNote');
  n.classList.add('dim');
  setTimeout(() => {
    if (best) { $('#noteNo').textContent = `第${cn(siteIndex(best.id) + 1)}处`; $('#noteName').textContent = best.name; $('#noteText').textContent = best.brief; }
    else { $('#noteNo').textContent = '大观园'; $('#noteName').textContent = '天上人间诸景备'; $('#noteText').textContent = '元妃省亲而建，赐名“大观园”。点底部景致前往，「诸景」尽览二十处，「贾政游园」随第十七回逐幕讲解。'; }
    n.classList.remove('dim');
  }, 350);
}

// ---------- 启动 ----------
let texDone = false;
loading.onLoad = () => { texDone = true; };
loading.onError = (url) => console.warn('贴图加载失败', url);
async function boot() {
  try {
    await world.build((k, msg) => setProgress(k * 0.92, msg));
    const t0 = performance.now();
    while (!texDone && performance.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 60));
    initUI();
    setAmbience('spring', 'day', '', true);
    controls.target.set(0, 2, 20); controls.r = 470; controls.theta = 0.25; controls.phi = 0.72; controls.apply();
    controls.flyTo(new THREE.Vector3(0, 2, 10), [0, 36, 330], 4.2);
    updateNote();
    setProgress(1, '');
    $('#ui').classList.remove('hidden');
    $('#load').classList.add('fade');
    setTimeout(() => $('#load').remove(), 1400);
    booted = true;
  } catch (e) {
    console.error(e);
    showError('场景加载出错：' + (e.message || e) + '。请刷新重试。');
  }
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (world.water && world.quality === 'high') world.setQuality('high');
});

const timer = new THREE.Timer();
timer.connect(document);
let noteT = 0;
let booted = false;
renderer.setAnimationLoop(() => {
  timer.update();
  if (!booted) return;
  const dt = timer.getDelta(), t = timer.getElapsed();
  controls.update(dt);
  world.update(dt, t);
  labels.update(camera, innerWidth, innerHeight);
  map.update(camera.position, controls.mode === 'walk' ? controls.yaw : controls.theta);
  if ((noteT += dt) > 0.5) { noteT = 0; updateNote(); }
  renderer.render(world.scene, camera);
});

boot();
