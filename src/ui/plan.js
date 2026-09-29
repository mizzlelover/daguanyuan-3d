// 平面图（SVG）：小地图与索引共用。
import { GARDEN, PLACES, LAKES, STREAMS, HILLS, PATHS } from '../scene/layout.js';

const W = GARDEN.x1 - GARDEN.x0, D = GARDEN.z1 - GARDEN.z0;
export const planToSvg = (x, z) => [x - GARDEN.x0, z - GARDEN.z0];

export function planSvg(sites, { labels = true, debug = false } = {}) {
  const p = (x, z) => planToSvg(x, z).map((v) => v.toFixed(1)).join(',');
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 ${W + 12} ${D + 12}" class="plan">`);
  out.push(`<defs><radialGradient id="hillg"><stop offset="0" stop-color="#7d8c6c" stop-opacity=".55"/><stop offset="1" stop-color="#7d8c6c" stop-opacity="0"/></radialGradient></defs>`);
  out.push(`<rect x="0" y="0" width="${W}" height="${D}" rx="3" class="plan-ground"/>`);
  for (const h of HILLS) {
    const [cx, cy] = planToSvg(h.x, h.z);
    out.push(`<circle cx="${cx}" cy="${cy}" r="${h.r * 1.25}" fill="url(#hillg)" opacity="${Math.min(1, h.h / 12)}"/>`);
  }
  for (const s of PATHS) out.push(`<polyline points="${s.map(([x, z]) => p(x, z)).join(' ')}" class="plan-path"/>`);
  for (const s of STREAMS) out.push(`<polyline points="${s.pts.map(([x, z]) => p(x, z)).join(' ')}" class="plan-stream" stroke-width="${s.w}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const poly of LAKES) out.push(`<polygon points="${poly.map(([x, z]) => p(x, z)).join(' ')}" class="plan-lake" stroke-width="3" stroke-linejoin="round"/>`);
  out.push(`<rect x="0" y="0" width="${W}" height="${D}" rx="3" class="plan-wall"/>`);
  for (const s of sites) {
    const pl = PLACES[s.id];
    const [cx, cy] = planToSvg(pl.x, pl.z);
    out.push(`<g class="plan-site" data-site="${s.id}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">`);
    out.push(`<circle r="11" class="plan-hit"/><circle r="3.6" class="plan-dot"/>`);
    if (labels) out.push(`<text y="-7" text-anchor="middle">${s.short}</text>`);
    out.push(`</g>`);
  }
  if (debug) out.push(`<text x="4" y="${D - 4}" font-size="8">N ↑ · ${W}×${D}m</text>`);
  out.push(`<g id="planCam"><path d="M0,-9 L5,4 L0,1.5 L-5,4Z" class="plan-cam"/></g>`);
  out.push(`</svg>`);
  return out.join('');
}
