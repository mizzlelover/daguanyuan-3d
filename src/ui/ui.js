// 界面渲染：卡片、目录、诗笺、名签、园图、园事
import * as THREE from 'three';
import { SITES } from '../data/sites.js';
import { PEOPLE } from '../data/people.js';
import { planSvg, planToSvg } from './plan.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const D = '零一二三四五六七八九';
export function cn(n) {
  if (n < 10) return D[n];
  if (n < 20) return '十' + (n % 10 ? D[n % 10] : '');
  if (n < 100) return D[Math.floor(n / 10)] + '十' + (n % 10 ? D[n % 10] : '');
  const h = Math.floor(n / 100), r = n % 100;
  return D[h] + '百' + (r === 0 ? '' : r < 10 ? '零' + D[r] : (r < 20 ? '一' : '') + cn(r));
}
export const hui = (n) => `第${cn(n)}回`;
export const SEASON_CN = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
export const TIME_CN = { day: '昼', dusk: '昏', night: '夜' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const siteById = (id) => SITES.find((s) => s.id === id);
export const siteIndex = (id) => SITES.findIndex((s) => s.id === id);

// ---------- 景点卡片 ----------
export function cardHTML(s) {
  const h = [];
  h.push(`<h2>${esc(s.name)}${s.alias ? `<small>${esc(s.alias.join(' · '))}</small>` : ''}</h2>`);
  if (s.resident) h.push(`<p class="who">${esc(s.resident)}居此 · 号${esc(s.hao)}</p>`);
  h.push(`<p class="brief">${esc(s.brief)}</p>`);
  if (s.desc) h.push(`<blockquote class="orig">${esc(s.desc.text)}<cite>${hui(s.desc.hui)}</cite></blockquote>`);
  if (s.couplet) {
    h.push(`<div class="couplet"><span>${esc(s.couplet[1])}</span><span>${esc(s.couplet[0])}</span></div>`);
    h.push(`<p class="couplet-note">对联${s.coupletNote ? ` · ${esc(s.coupletNote)}` : ''}</p>`);
  }
  if (s.stories.length) {
    h.push(`<h3>情节</h3>`);
    s.stories.forEach((st, i) => {
      h.push(`<div class="story" data-i="${i}"><button type="button" aria-expanded="false"><span class="hui">${hui(st.hui)}</span><b>${esc(st.title)}</b><span class="stag">${SEASON_CN[st.season]}·${TIME_CN[st.time]}</span></button>
        <div class="detail"><p>${esc(st.summary)}</p>${st.quote ? `<q>${esc(st.quote)}</q>` : ''}
        <div class="row"><button type="button" class="enter" data-i="${i}">入此景 · ${SEASON_CN[st.season]}${TIME_CN[st.time]}${st.weather === 'rain' ? '雨' : ''}</button></div></div></div>`);
    });
  }
  if (s.poems.length) {
    h.push(`<h3>诗词</h3><ul class="poemlist">`);
    s.poems.forEach((p, i) => h.push(`<li><button type="button" data-poem="${i}"><span>《${esc(p.title)}》</span><span class="by">${esc(p.author)} · ${hui(p.hui)}</span></button><p class="firstline">${esc(p.lines[0])}</p></li>`));
    h.push(`</ul>`);
  }
  return h.join('');
}

// ---------- 室内 ----------
export function roomHTML(r) {
  if (!r) return '';
  return `<section class="roombox">
    <div class="roomhead"><h3>室内 · ${esc(r.name)}</h3><span class="owner">${esc(r.owner)}</span></div>
    <p class="roombrief">${esc(r.brief)}</p>
    <ul class="roomdetails">${r.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
    <blockquote class="orig">${esc(r.quote)}<cite>${hui(r.hui)}</cite></blockquote>
    <div class="row"><button type="button" class="enter-room">入室细看</button><span class="roomhint">拖动环顾 · Esc 出门</span></div>
  </section>`;
}

// ---------- 人物 ----------
export function personHTML(p, info) {
  const where = info.hidden ? '深宫 · 省亲夜方见' : `${info.siteName} · ${info.act}${info.walking ? ' · 正往别处去' : ''}`;
  return `<div class="phead">
    <span class="pseal" aria-hidden="true">${esc(p.short[0])}</span>
    <div><h2>${esc(p.name)}<small>${esc(p.title)}</small></h2>
    <p class="who">${esc(where)}</p></div>
  </div>
  <p class="brief">${esc(p.bio)}</p>
  <h3>心语</h3>
  <blockquote class="pline">“${esc(p.line)}”</blockquote>
  <p class="pmeta">居 ${esc(info.homeName)}${info.leaderName ? ` · 随${esc(info.leaderName)}左右` : ''}${info.p.pin ? ' · 簪发' : ''}</p>
  <div class="row pacts"><button type="button" class="go-person">近前相看</button></div>`;
}

// ---------- 园事 ----------
export function eventsHTML(list, ambience) {
  const names = new Map(PEOPLE.map((p) => [p.id, p.short]));
  const order = ['spring', 'summer', 'autumn', 'winter'];
  const out = [];
  for (const season of order) {
    const part = list.filter((ev) => ev.season === season).sort((a, b) => a.hui - b.hui);
    if (!part.length) continue;
    out.push(`<div class="ev-group">${SEASON_CN[season]} · 园事</div>`);
    for (const ev of part) {
      const s = siteById(ev.site);
      const now = ev.season === ambience.season && ev.time === ambience.time;
      const cast = ev.cast.map((c) => names.get(c.id) || '').filter(Boolean).join('、');
      out.push(`<button type="button" class="ev-item${now ? ' now' : ''}" data-event="${ev.id}">
        <span class="ev-when">${SEASON_CN[ev.season]}<br>${TIME_CN[ev.time]}</span>
        <span class="ev-main"><b>${esc(ev.title)}${now ? '<em>此刻</em>' : ''}</b>
          <small>${hui(ev.hui)} · ${esc(s ? s.name : '园中')} · ${esc(cast)}</small>
          <span>${esc(ev.brief)}</span></span>
        <span class="ev-go">观演</span>
      </button>`);
    }
  }
  return out.join('');
}

// ---------- 诗笺 ----------
export function poemHTML(p) {
  const body = [`<span class="ttl">${esc(p.title)}</span>`, `<span class="au">${esc(p.author)}</span>`];
  p.lines.forEach((l, i) => {
    if (l.startsWith('…')) body.push(`<span class="gap">……</span>`);
    else body.push(`<span class="ln">${esc(l)}</span>`);
    if (p.stanza && (i + 1) % p.stanza === 0 && i < p.lines.length - 1) body.push(`<span class="gap">　</span>`);
  });
  return body.join('');
}
export function poemFoot(p, site) {
  return `${hui(p.hui)} · ${esc(site.name)}${p.note ? `<br>${esc(p.note)}` : ''}`;
}

// ---------- 目录 ----------
function hl(text, q) {
  const t = esc(text);
  if (!q) return t;
  return t.split(esc(q)).join(`<mark>${esc(q)}</mark>`);
}
const item = (k, t, sub, s, data) => `<button type="button" class="idx-item" ${data}><span class="k">${k}</span><span class="t">${t}${sub ? `<small>${sub}</small>` : ''}</span><span class="s">${s}</span></button>`;
function allStories() {
  const out = [];
  SITES.forEach((s) => s.stories.forEach((st, i) => out.push({ s, st, i })));
  return out.sort((a, b) => a.st.hui - b.st.hui || siteIndex(a.s.id) - siteIndex(b.s.id));
}
export function indexHTML(tab, q, roster = null) {
  q = q.trim();
  const match = (...xs) => !q || xs.some((x) => x && String(x).includes(q));
  const out = [];
  if (tab === 'sites') {
    SITES.forEach((s, i) => {
      if (!match(s.name, s.brief, s.resident, s.hao, (s.alias || []).join(), s.desc?.text)) return;
      out.push(item(`第${cn(i + 1)}处`, hl(s.name, q), hl(s.brief, q), s.resident ? hl(s.resident, q) : '', `data-site="${s.id}"`));
    });
  } else if (tab === 'hui') {
    let last = 0;
    for (const { s, st, i } of allStories()) {
      if (!match(st.title, st.summary, st.quote, s.name, st.who.join())) continue;
      if (st.hui !== last) { out.push(`<div class="idx-group">${hui(st.hui)}</div>`); last = st.hui; }
      out.push(item(`${SEASON_CN[st.season]}·${TIME_CN[st.time]}`, hl(st.title, q), hl(st.summary, q), hl(s.name, q), `data-site="${s.id}" data-story="${i}"`));
    }
  } else if (tab === 'poems') {
    const list = [];
    SITES.forEach((s) => s.poems.forEach((p, i) => list.push({ s, p, i })));
    list.sort((a, b) => a.p.hui - b.p.hui);
    for (const { s, p, i } of list) {
      if (!match(p.title, p.author, p.lines.join(''), s.name)) continue;
      const line = q && !p.title.includes(q) ? p.lines.find((l) => l.includes(q)) || p.lines[0] : p.lines[0];
      out.push(item(hui(p.hui), `《${hl(p.title, q)}》`, hl(line, q), `${hl(p.author, q)} · ${esc(s.short)}`, `data-site="${s.id}" data-poem="${i}"`));
    }
  } else if (roster) {
    for (const it of roster) {
      if (!match(it.name, it.title, it.siteName, it.homeName, it.act, it.p.bio)) continue;
      out.push(item(it.hidden ? '深宫' : it.siteName, hl(it.name, q), hl(it.title, q),
        it.hidden ? '省亲夜现身' : hl(it.act, q) + (it.walking ? ' · 行' : ''), `data-person="${it.id}"`));
    }
  } else {
    const people = new Map();
    const add = (name, rec) => { if (!people.has(name)) people.set(name, []); people.get(name).push(rec); };
    for (const r of allStories()) r.st.who.forEach((w) => add(w, r));
    const order = [...people.entries()].sort((a, b) => b[1].length - a[1].length);
    for (const [name, recs] of order) {
      const rs = recs.filter(({ s, st }) => match(name, st.title, st.summary, s.name));
      if (!rs.length) continue;
      out.push(`<div class="idx-group">${hl(name, q)} · ${rs.length} 处</div>`);
      rs.forEach(({ s, st, i }) => out.push(item(hui(st.hui), esc(st.title), '', esc(s.name), `data-site="${s.id}" data-story="${i}"`)));
    }
  }
  return out.length ? out.join('') : `<p class="idx-empty">没有找到“${esc(q)}”</p>`;
}

// ---------- 三维名签 ----------
export class Labels {
  constructor(root, anchors, onPick) {
    this.root = root; this.items = [];
    for (const s of SITES) {
      const a = anchors[s.id];
      if (!a) continue;
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'tag'; el.textContent = s.short;
      el.setAttribute('aria-label', s.name);
      el.addEventListener('click', (e) => { e.stopPropagation(); onPick(s.id); });
      root.appendChild(el);
      this.items.push({ id: s.id, el, p: new THREE.Vector3(a.x, a.y, a.z) });
    }
    this.v = new THREE.Vector3();
  }
  setActive(id) { this.items.forEach((it) => it.el.classList.toggle('on', it.id === id)); }
  update(camera, w, h) {
    const cp = camera.position;
    for (const it of this.items) {
      const d = it.p.distanceTo(cp);
      this.v.copy(it.p).project(camera);
      const vis = this.v.z < 1 && Math.abs(this.v.x) < 1.1 && Math.abs(this.v.y) < 1.1 && d < 520 && d > 4;
      if (!vis) { if (it.shown !== false) { it.el.style.opacity = 0; it.el.style.visibility = 'hidden'; it.shown = false; } continue; }
      const x = (this.v.x * 0.5 + 0.5) * w, y = (-this.v.y * 0.5 + 0.5) * h;
      const s = THREE.MathUtils.clamp(140 / d, 0.62, 1.15);
      const o = THREE.MathUtils.clamp((520 - d) / 120, 0, 1) * (it.el.classList.contains('on') ? 1 : 0.94);
      it.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${s.toFixed(3)})`;
      it.el.style.opacity = o.toFixed(2);
      it.el.style.zIndex = String(1000 - Math.round(d));
      if (it.shown !== true) { it.el.style.visibility = 'visible'; it.shown = true; }
    }
  }
}

// ---------- 园图 ----------
export class MiniMap {
  constructor(root, onPick) {
    root.innerHTML = planSvg(SITES);
    this.svg = root.querySelector('svg');
    this.cam = root.querySelector('#planCam');
    $$('.plan-site', root).forEach((g) => g.addEventListener('click', () => onPick(g.dataset.site)));
  }
  setActive(id) { $$('.plan-site', this.svg).forEach((g) => g.classList.toggle('on', g.dataset.site === id)); }
  update(pos, yaw) {
    const [x, y] = planToSvg(THREE.MathUtils.clamp(pos.x, -150, 150), THREE.MathUtils.clamp(pos.z, -180, 185));
    this.cam.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(-yaw * 180 / Math.PI).toFixed(1)})`);
  }
}
