#!/usr/bin/env node
/**
 * generate-map-svg.js
 *
 * OpenStreetMap 데이터에서 마포구 SVG 배경 맵을 생성.
 * Sprint 2 Phase A1.
 *
 * 실행: node scripts/generate-map-svg.js
 *       node scripts/generate-map-svg.js --no-cache  (캐시 무시 재다운로드)
 *
 * 출력:
 *   public/map/mapo-bg.svg            SVG 배경 맵
 *   scripts/cache/osm-*.json          Overpass API 응답 캐시
 *   scripts/cache/dong-centroids.json 동별 중심좌표 (Phase A4 블록 배치용)
 */

import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..');
const CACHE_DIR = join(__dirname, 'cache');
const OUTPUT_DIR = join(PROJECT_ROOT, 'public', 'map');
const NO_CACHE = process.argv.includes('--no-cache');

// ─── Configuration ──────────────────────────────────────────

// Mapo-gu bounding box (extended south for Han River)
const BBOX = {
  south: 37.525,
  west: 126.885,
  north: 37.592,
  east: 126.970,
};

const SVG_W = 1400;
const SVG_H = 1000;
const PAD = 60;

// Korean name → game dong ID
const DONG_MAP = {
  '성산제2동': 'seongsan2', '성산2동': 'seongsan2',
  '공덕동': 'gongdeok',
  '상암동': 'sangam',
  '아현동': 'ahyeon',
  '서강동': 'seogang',
  '서교동': 'seogyo',
  '신수동': 'sinsu',
  '용강동': 'yonggang',
  '도화동': 'dohwa',
  '망원제1동': 'mangwon1', '망원1동': 'mangwon1',
  '성산제1동': 'seongsan1', '성산1동': 'seongsan1',
  '망원제2동': 'mangwon2', '망원2동': 'mangwon2',
  '염리동': 'yeomni',
  '합정동': 'hapjeong',
  '대흥동': 'daeheung',
  '연남동': 'yeonnam',
};

// Station name → display label
const STATION_LABEL = {
  '홍대입구역': '홍대입구', '홍대입구': '홍대입구',
  '합정역': '합정', '합정': '합정',
  '상수역': '상수', '상수': '상수',
  '공덕역': '공덕', '공덕': '공덕',
  '마포역': '마포', '마포': '마포',
  '디지털미디어시티역': 'DMC', '디지털미디어시티': 'DMC',
  '월드컵경기장역': '월드컵경기장', '월드컵경기장': '월드컵경기장',
  '마포구청역': '마포구청', '마포구청': '마포구청',
  '망원역': '망원', '망원': '망원',
  '광흥창역': '광흥창', '광흥창': '광흥창',
  '대흥역': '대흥', '대흥': '대흥',
  '신촌역': '신촌', '신촌': '신촌',
  '이대역': '이대', '이대': '이대',
  '아현역': '아현', '아현': '아현',
  '애오개역': '애오개', '애오개': '애오개',
};

// SVG palette (pastel/game UI tone)
const C = {
  bg:       '#F5F0E8',
  water:    '#A8D8EA',
  waterS:   '#8CBDD0',
  road:     '#E0D8D0',
  roadBig:  '#D0C8C0',
  dongFill: '#FDFAF2',
  dongS:    '#C0B8A8',
  mapoS:    '#908070',
  label:    '#6B6050',
  station:  '#E85050',
  stLabel:  '#504040',
};

// Dong fill colors (subtle pastel variation)
const DONG_COLORS = [
  '#FFF8F0', '#F5FFF0', '#F0F5FF', '#FFF0F5',
  '#FFFFF0', '#F0FFF5', '#F5F0FF', '#FFF5E8',
  '#F0FFFF', '#FFF0F0', '#F5F5FF', '#FFF8F8',
  '#F8FFF8', '#F0F5FF', '#FFF0F5', '#F5FFF0',
];

// ─── Overpass API ────────────────────────────────────────────

const OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function ovQuery(ql, retries = 5) {
  for (let attempt = 0; attempt < retries; attempt++) {
    const url = OVERPASS_URLS[attempt % OVERPASS_URLS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: `data=${encodeURIComponent(ql)}`,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      if (res.status === 429 || res.status === 504) {
        const wait = (attempt + 1) * 8000;
        console.log(`    (${res.status} — retry in ${wait / 1000}s, server: ${new URL(url).host})`);
        await sleep(wait);
        continue;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Overpass ${res.status}: ${body.slice(0, 300)}`);
      }
      const text = await res.text();
      if (text.startsWith('<')) {
        // HTML error page returned as 200
        const wait = (attempt + 1) * 5000;
        const wait2 = (attempt + 1) * 8000;
        console.log(`    (HTML response — retry in ${wait2 / 1000}s)`);
        await sleep(wait2);
        continue;
      }
      return JSON.parse(text);
    } catch (err) {
      if (attempt === retries - 1) throw err;
      if (err.message.includes('Overpass')) throw err;
      const wait = (attempt + 1) * 8000;
      console.log(`    (network error — retry in ${wait / 1000}s)`);
      await sleep(wait);
    }
  }
  throw new Error('All Overpass retries exhausted');
}

async function cached(name, fn) {
  mkdirSync(CACHE_DIR, { recursive: true });
  const fp = join(CACHE_DIR, `osm-${name}.json`);
  if (!NO_CACHE && existsSync(fp)) {
    console.log(`  [cache] ${name}`);
    return JSON.parse(readFileSync(fp, 'utf-8'));
  }
  console.log(`  [fetch] ${name}...`);
  const data = await fn();
  writeFileSync(fp, JSON.stringify(data), 'utf-8');
  return data;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ─── Projection (equirectangular + cos correction) ──────────

let P;

function initProj() {
  const { south, west, north, east } = BBOX;
  const midLat = (south + north) / 2;
  const cos = Math.cos(midLat * Math.PI / 180);
  const geoW = (east - west) * cos;
  const geoH = north - south;
  const aw = SVG_W - 2 * PAD;
  const ah = SVG_H - 2 * PAD;
  const scale = Math.min(aw / geoW, ah / geoH);
  const ox = PAD + (aw - geoW * scale) / 2;
  const oy = PAD + (ah - geoH * scale) / 2;
  P = { scale, ox, oy, cos, west, north };
}

function xy(lat, lon) {
  const x = P.ox + (lon - P.west) * P.cos * P.scale;
  const y = P.oy + (P.north - lat) * P.scale;
  return [+(x.toFixed(1)), +(y.toFixed(1))];
}

// ─── Geometry helpers ────────────────────────────────────────

function near(a, b) {
  return Math.abs(a.lat - b.lat) < 0.0001 && Math.abs(a.lon - b.lon) < 0.0001;
}

/**
 * Assemble ordered rings from a relation's outer members.
 * Each member has role + geometry: [{lat, lon}, ...]
 */
function assembleRings(members) {
  const outers = members.filter(
    m => (m.role === 'outer' || m.role === '') && m.geometry?.length > 0
  );
  if (outers.length === 0) return [];
  if (outers.length === 1) return [outers[0].geometry];

  const segs = outers.map(m => [...m.geometry]);
  const rings = [];
  const used = new Set();

  while (used.size < segs.length) {
    let start = -1;
    for (let i = 0; i < segs.length; i++) {
      if (!used.has(i)) { start = i; break; }
    }
    if (start === -1) break;

    const ring = [...segs[start]];
    used.add(start);

    let changed = true;
    while (changed) {
      changed = false;
      const tail = ring[ring.length - 1];
      for (let i = 0; i < segs.length; i++) {
        if (used.has(i)) continue;
        const s = segs[i];
        if (near(tail, s[0])) {
          ring.push(...s.slice(1));
          used.add(i); changed = true; break;
        }
        if (near(tail, s[s.length - 1])) {
          ring.push(...[...s].reverse().slice(1));
          used.add(i); changed = true; break;
        }
      }
    }
    rings.push(ring);
  }
  return rings;
}

function toPath(pts, close = false) {
  if (!pts?.length) return '';
  const coords = pts.map(p => xy(p.lat, p.lon));
  let d = 'M' + coords[0].join(',');
  for (let i = 1; i < coords.length; i++) d += 'L' + coords[i].join(',');
  if (close) d += 'Z';
  return d;
}

function centroid(pts) {
  let lat = 0, lon = 0;
  for (const p of pts) { lat += p.lat; lon += p.lon; }
  return { lat: lat / pts.length, lon: lon / pts.length };
}

// ─── Data fetching ───────────────────────────────────────────

async function fetchData() {
  const bb = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
  // Expanded south for river
  const bbWater = `${BBOX.south - 0.01},${BBOX.west},${BBOX.south + 0.008},${BBOX.east}`;

  console.log('Fetching OSM data for Mapo-gu...\n');

  const mapo = await cached('mapo', () => ovQuery(`
    [out:json][timeout:30];
    relation["name"="마포구"]["boundary"="administrative"];
    out geom;
  `));
  await sleep(5000);

  // Mapo-gu = admin_level 6, 행정동 = admin_level 7 or 8
  const dongs = await cached('dongs', () => ovQuery(`
    [out:json][timeout:30];
    area["name"="마포구"]["admin_level"="6"]->.a;
    (
      relation(area.a)["boundary"="administrative"]["admin_level"="7"];
      relation(area.a)["boundary"="administrative"]["admin_level"="8"];
    );
    out geom;
  `));
  await sleep(5000);

  const water = await cached('water', () => ovQuery(`
    [out:json][timeout:60];
    (
      way["natural"="water"](${bbWater});
      way["waterway"="riverbank"](${bbWater});
    );
    out geom;
  `));
  await sleep(5000);

  const roads = await cached('roads', () => ovQuery(`
    [out:json][timeout:30];
    way["highway"~"^(motorway|trunk|primary|secondary)$"](${bb});
    out geom;
  `));
  await sleep(5000);

  const stations = await cached('stations', () => ovQuery(`
    [out:json][timeout:30];
    node["railway"="station"](${bb});
    out body;
  `));

  return { mapo, dongs, water, roads, stations };
}

// ─── SVG layer renderers ─────────────────────────────────────

function renderWater(waterData, mapoData) {
  const paths = [];

  // 1. Han River: extract southern boundary of Mapo-gu and extend south
  const mapoRing = getMaPoRing(mapoData);
  if (mapoRing.length > 0) {
    // Find southern boundary points (lat < median latitude)
    const lats = mapoRing.map(p => p.lat);
    const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
    // Collect points that are in the southern half
    const southernPts = mapoRing.filter(p => p.lat < midLat + 0.002);
    // Sort west to east by longitude
    southernPts.sort((a, b) => a.lon - b.lon);

    if (southernPts.length > 5) {
      // Build river polygon: southern boundary + extend south to SVG edge
      const riverPts = [
        { lat: BBOX.south - 0.01, lon: BBOX.west - 0.02 },  // bottom-left
        { lat: BBOX.south - 0.01, lon: BBOX.east + 0.02 },  // bottom-right
      ];
      // Add southern boundary points (east to west, reversed for closed polygon)
      const eastToWest = [...southernPts].reverse();
      const river = [...riverPts.slice(0, 1), ...riverPts.slice(1, 2), ...eastToWest];
      const d = toPath(river, true);
      if (d) {
        paths.push(`<path d="${d}" fill="${C.water}" stroke="none"/>`);
      }
    }
  }

  // 2. Small water features from OSM (ponds, islands)
  if (waterData?.elements?.length) {
    for (const el of waterData.elements) {
      if (el.type !== 'way' || !el.geometry?.length) continue;
      const g = el.geometry;
      const closed = near(g[0], g[g.length - 1]);
      const d = toPath(g, closed);
      if (!d) continue;
      if (closed) {
        paths.push(`<path d="${d}" fill="${C.water}" stroke="${C.waterS}" stroke-width="0.5"/>`);
      }
    }
  }

  if (paths.length === 0) {
    // Final fallback: simple blue band
    const [x1, y1] = xy(BBOX.south + 0.005, BBOX.west - 0.01);
    const [x2, y2] = xy(BBOX.south - 0.01, BBOX.east + 0.01);
    return `<g id="water"><rect x="${Math.min(x1, x2)}" y="${Math.min(y1, y2)}" width="${Math.abs(x2 - x1)}" height="${Math.abs(y2 - y1)}" fill="${C.water}"/></g>`;
  }
  return `<g id="water">\n  ${paths.join('\n  ')}\n</g>`;
}

function getMaPoRing(mapoData) {
  if (!mapoData?.elements?.length) return [];
  const el = mapoData.elements.find(e => e.type === 'relation');
  if (!el) return [];
  const rings = assembleRings(el.members);
  return rings.length > 0 ? rings[0] : [];
}

function renderDongs(data) {
  const fills = [];
  const borders = [];
  const labels = [];
  const centroids_out = {};

  if (!data?.elements?.length) {
    return { svg: '<!-- no dongs -->', labels: '', centroids: {} };
  }

  let ci = 0;
  for (const el of data.elements) {
    if (el.type !== 'relation') continue;
    const name = el.tags?.name;
    if (!name) continue;
    const dongId = DONG_MAP[name];
    if (!dongId) continue;
    if (centroids_out[dongId]) continue; // skip duplicate matches

    const rings = assembleRings(el.members);
    if (rings.length === 0) continue;

    const ring = rings[0];
    const d = toPath(ring, true);
    if (!d) continue;

    const fill = DONG_COLORS[ci % DONG_COLORS.length];
    ci++;

    fills.push(`<path d="${d}" fill="${fill}" opacity="0.6"/>`);
    borders.push(`<path d="${d}" fill="none" stroke="${C.dongS}" stroke-width="0.8" stroke-dasharray="4,3"/>`);

    const c = centroid(ring);
    const [cx, cy] = xy(c.lat, c.lon);
    centroids_out[dongId] = { lat: c.lat, lon: c.lon, svgX: cx, svgY: cy };
    labels.push(`<text x="${cx}" y="${cy}" class="dong-label">${name}</text>`);
  }

  const svg = `<g id="dongs">\n  ${fills.join('\n  ')}\n  ${borders.join('\n  ')}\n</g>`;
  const labelsGroup = `<g id="dong-labels">\n  ${labels.join('\n  ')}\n</g>`;
  return { svg, labels: labelsGroup, centroids: centroids_out };
}

function renderRoads(data) {
  if (!data?.elements?.length) return '<!-- no roads -->';

  const paths = [];
  for (const el of data.elements) {
    if (el.type !== 'way' || !el.geometry?.length) continue;
    const hw = el.tags?.highway;
    const w = (hw === 'motorway' || hw === 'trunk') ? 3 : hw === 'primary' ? 2 : 1.2;
    const color = (hw === 'motorway' || hw === 'trunk') ? C.roadBig : C.road;
    const d = toPath(el.geometry);
    if (d) paths.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }

  return `<g id="roads">\n  ${paths.join('\n  ')}\n</g>`;
}

function renderMapoBorder(data) {
  if (!data?.elements?.length) return '<!-- no mapo boundary -->';

  const el = data.elements.find(e => e.type === 'relation');
  if (!el) return '<!-- no mapo relation -->';

  const rings = assembleRings(el.members);
  if (rings.length === 0) return '<!-- empty mapo ring -->';

  const d = toPath(rings[0], true);
  return `<g id="mapo-border">\n  <path d="${d}" fill="none" stroke="${C.mapoS}" stroke-width="2.5"/>\n</g>`;
}

function renderStations(data) {
  if (!data?.elements?.length) return '<!-- no stations -->';

  const markers = [];
  const seen = new Set();

  for (const el of data.elements) {
    if (el.type !== 'node' || !el.lat || !el.lon) continue;
    const name = el.tags?.name;
    if (!name) continue;

    const label = STATION_LABEL[name] || STATION_LABEL[name.replace('역', '')];
    if (!label) continue;
    if (seen.has(label)) continue;
    seen.add(label);

    const [sx, sy] = xy(el.lat, el.lon);
    markers.push(`<circle cx="${sx}" cy="${sy}" r="4" fill="${C.station}" stroke="white" stroke-width="1.5"/>`);
    markers.push(`<text x="${sx}" y="${sy - 8}" class="st-label">${label}</text>`);
  }

  return `<g id="stations">\n  ${markers.join('\n  ')}\n</g>`;
}

// ─── SVG assembly ────────────────────────────────────────────

function generateSVG(data) {
  const dongResult = renderDongs(data.dongs);

  const layers = [
    `<rect width="${SVG_W}" height="${SVG_H}" fill="${C.bg}"/>`,
    renderWater(data.water, data.mapo),
    dongResult.svg,
    renderRoads(data.roads),
    renderMapoBorder(data.mapo),
    renderStations(data.stations),
    dongResult.labels,
  ];

  const svg = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_W} ${SVG_H}" width="${SVG_W}" height="${SVG_H}">`,
    `<style>`,
    `  .dong-label { font: 600 12px 'Pretendard', sans-serif; fill: ${C.label}; text-anchor: middle; dominant-baseline: central; }`,
    `  .st-label { font: 500 9px 'Pretendard', sans-serif; fill: ${C.stLabel}; text-anchor: middle; }`,
    `</style>`,
    ...layers,
    `</svg>`,
  ].join('\n');

  return { svg, dongCentroids: dongResult.centroids };
}

// ─── Main ────────────────────────────────────────────────────

async function main() {
  console.log('=== Mapo-gu SVG Map Generator (Sprint 2 A1) ===\n');

  initProj();
  const data = await fetchData();

  // Stats
  console.log('\nData summary:');
  console.log(`  Mapo boundary: ${data.mapo.elements?.length || 0} elements`);
  console.log(`  Dong boundaries: ${data.dongs.elements?.length || 0} elements`);
  console.log(`  Water features: ${data.water.elements?.length || 0} elements`);
  console.log(`  Roads: ${data.roads.elements?.length || 0} elements`);
  console.log(`  Stations: ${data.stations.elements?.length || 0} elements`);

  console.log('\nGenerating SVG...');
  const { svg, dongCentroids } = generateSVG(data);

  // Write SVG
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const svgPath = join(OUTPUT_DIR, 'mapo-bg.svg');
  writeFileSync(svgPath, svg, 'utf-8');

  // Write dong centroids (for Phase A4: block placement)
  const centroidsPath = join(CACHE_DIR, 'dong-centroids.json');
  writeFileSync(centroidsPath, JSON.stringify(dongCentroids, null, 2), 'utf-8');

  // Summary
  const matchedDongs = Object.keys(dongCentroids);
  const allDongIds = [...new Set(Object.values(DONG_MAP))];
  const missingDongs = allDongIds.filter(id => !dongCentroids[id]);

  console.log(`\n  SVG: ${svgPath} (${(svg.length / 1024).toFixed(0)} KB)`);
  console.log(`  Centroids: ${centroidsPath}`);
  console.log(`  Matched dongs: ${matchedDongs.length}/${allDongIds.length}`);
  if (missingDongs.length > 0) {
    console.log(`  Missing: ${missingDongs.join(', ')}`);
    console.log('\n  (Missing dongs might use different names in OSM.)');
    console.log('  (Check: https://www.openstreetmap.org/search?query=마포구)');
  }

  console.log('\nDone!');
}

main().catch(err => {
  console.error('\nError:', err.message);
  if (err.message.includes('fetch')) {
    console.error('Hint: Overpass API might be down or rate-limited. Try again later.');
  }
  process.exit(1);
});
