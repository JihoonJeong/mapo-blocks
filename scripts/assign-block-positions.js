#!/usr/bin/env node
/**
 * assign-block-positions.js
 *
 * 동 폴리곤 내부에 96블록의 mapPosition 좌표를 배치하고 blocks.json을 업데이트.
 * Sprint 2 Phase A4.
 *
 * 의존: scripts/cache/osm-dongs.json (generate-map-svg.js 실행 후 생성)
 *
 * 실행: node scripts/assign-block-positions.js
 * 출력: scenarios/mapo/blocks.json (mapPosition 필드 추가)
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..');
const CACHE_DIR = join(__dirname, 'cache');

// ─── Must match generate-map-svg.js projection ─────────────

const BBOX = { south: 37.525, west: 126.885, north: 37.592, east: 126.970 };
const SVG_W = 1400;
const SVG_H = 1000;
const PAD = 60;

const BLOCK_W = 42;
const BLOCK_H = 38;
const BLOCK_GAP = 6; // gap between blocks

// Dong name → game dong ID (same as SVG script)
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

// ─── Projection (identical to SVG script) ───────────────────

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

// ─── Geometry ───────────────────────────────────────────────

function near(a, b) {
  return Math.abs(a.lat - b.lat) < 0.0001 && Math.abs(a.lon - b.lon) < 0.0001;
}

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
          ring.push(...s.slice(1)); used.add(i); changed = true; break;
        }
        if (near(tail, s[s.length - 1])) {
          ring.push(...[...s].reverse().slice(1)); used.add(i); changed = true; break;
        }
      }
    }
    rings.push(ring);
  }
  return rings;
}

/** Point-in-polygon (ray casting) — works on SVG coordinates */
function pointInPolygon(px, py, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Shrink polygon toward centroid by a factor (0-1) */
function shrinkPolygon(polygon, factor) {
  const cx = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
  const cy = polygon.reduce((s, p) => s + p[1], 0) / polygon.length;
  return polygon.map(([x, y]) => [
    cx + (x - cx) * factor,
    cy + (y - cy) * factor,
  ]);
}

// ─── Block placement ────────────────────────────────────────

/**
 * Place N blocks within a polygon (no overlaps guaranteed).
 * Strategy: scan-line — fill rows top-to-bottom within polygon.
 * Then spread blocks evenly using farthest-point selection.
 */
function placeBlocks(svgPolygon, count) {
  const inner = shrinkPolygon(svgPolygon, 0.90);

  // Generate all valid grid slots (non-overlapping block positions)
  const xs = inner.map(p => p[0]);
  const ys = inner.map(p => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const cellW = BLOCK_W + BLOCK_GAP;
  const cellH = BLOCK_H + BLOCK_GAP;

  const slots = []; // [cx, cy] — non-overlapping block center positions
  for (let cy = minY + BLOCK_H / 2; cy <= maxY - BLOCK_H / 2; cy += cellH) {
    for (let cx = minX + BLOCK_W / 2; cx <= maxX - BLOCK_W / 2; cx += cellW) {
      // Check all 4 corners of the block are inside
      if (
        pointInPolygon(cx - BLOCK_W / 2, cy - BLOCK_H / 2, inner) &&
        pointInPolygon(cx + BLOCK_W / 2, cy - BLOCK_H / 2, inner) &&
        pointInPolygon(cx - BLOCK_W / 2, cy + BLOCK_H / 2, inner) &&
        pointInPolygon(cx + BLOCK_W / 2, cy + BLOCK_H / 2, inner)
      ) {
        slots.push([cx, cy]);
      }
    }
  }

  // If not enough slots, retry with center-only check and tighter shrink
  if (slots.length < count) {
    slots.length = 0;
    const looser = shrinkPolygon(svgPolygon, 0.95);
    for (let cy = minY + BLOCK_H / 2; cy <= maxY - BLOCK_H / 2; cy += cellH) {
      for (let cx = minX + BLOCK_W / 2; cx <= maxX - BLOCK_W / 2; cx += cellW) {
        if (pointInPolygon(cx, cy, looser)) {
          slots.push([cx, cy]);
        }
      }
    }
  }

  // Still not enough — fill with offset rows (brick pattern)
  if (slots.length < count) {
    const looser = shrinkPolygon(svgPolygon, 0.95);
    for (let cy = minY + BLOCK_H / 2 + cellH / 2; cy <= maxY - BLOCK_H / 2; cy += cellH) {
      for (let cx = minX + BLOCK_W / 2 + cellW / 2; cx <= maxX - BLOCK_W / 2; cx += cellW) {
        if (pointInPolygon(cx, cy, looser)) {
          // Check no overlap with existing slots
          const overlaps = slots.some(([sx, sy]) =>
            Math.abs(cx - sx) < cellW && Math.abs(cy - sy) < cellH
          );
          if (!overlaps) slots.push([cx, cy]);
        }
      }
    }
  }

  // Last resort: center-only check with no shrink, half-step offset rows
  if (slots.length < count) {
    for (let cy = minY + BLOCK_H / 2; cy <= maxY - BLOCK_H / 2; cy += cellH) {
      for (let cx = minX + BLOCK_W / 2; cx <= maxX - BLOCK_W / 2; cx += cellW) {
        if (pointInPolygon(cx, cy, svgPolygon)) {
          const overlaps = slots.some(([sx, sy]) =>
            Math.abs(cx - sx) < cellW && Math.abs(cy - sy) < cellH
          );
          if (!overlaps) slots.push([cx, cy]);
        }
      }
    }
    // Offset rows
    for (let cy = minY + BLOCK_H / 2 + cellH / 2; cy <= maxY - BLOCK_H / 2; cy += cellH) {
      for (let cx = minX + BLOCK_W / 2 + cellW / 2; cx <= maxX - BLOCK_W / 2; cx += cellW) {
        if (pointInPolygon(cx, cy, svgPolygon)) {
          const overlaps = slots.some(([sx, sy]) =>
            Math.abs(cx - sx) < cellW && Math.abs(cy - sy) < cellH
          );
          if (!overlaps) slots.push([cx, cy]);
        }
      }
    }
  }

  // Select count positions from available slots (farthest-point for even spread)
  const selected = selectSpread(slots, count);

  // Fallback: if still not enough, spiral out from centroid avoiding overlaps
  const pcx = (minX + maxX) / 2;
  const pcy = (minY + maxY) / 2;
  for (let radius = 0; selected.length < count && radius < 10; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue; // spiral shell only
        const cx2 = pcx + dx * cellW;
        const cy2 = pcy + dy * cellH;
        const noOverlap = selected.every(([sx, sy]) =>
          Math.abs(cx2 - sx) >= cellW || Math.abs(cy2 - sy) >= cellH
        );
        if (noOverlap) {
          selected.push([cx2, cy2]);
          if (selected.length >= count) break;
        }
      }
      if (selected.length >= count) break;
    }
  }

  return selected.map(([cx, cy]) => ({
    x: clamp(Math.round(cx - BLOCK_W / 2), 0, SVG_W - BLOCK_W),
    y: clamp(Math.round(cy - BLOCK_H / 2), 0, SVG_H - BLOCK_H),
    w: BLOCK_W,
    h: BLOCK_H,
  }));
}

/** Select N points from candidates, maximizing spread (farthest-point sampling) */
function selectSpread(candidates, count) {
  if (candidates.length <= count) return [...candidates];

  const cx = candidates.reduce((s, p) => s + p[0], 0) / candidates.length;
  const cy = candidates.reduce((s, p) => s + p[1], 0) / candidates.length;

  const selected = [];
  const used = new Set();

  // Start closest to centroid
  let bestIdx = 0, bestD = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const d = dist2(candidates[i], [cx, cy]);
    if (d < bestD) { bestD = d; bestIdx = i; }
  }
  selected.push(candidates[bestIdx]);
  used.add(bestIdx);

  while (selected.length < count) {
    let farIdx = -1, farD = -1;
    for (let i = 0; i < candidates.length; i++) {
      if (used.has(i)) continue;
      let minD = Infinity;
      for (const s of selected) {
        const d = dist2(candidates[i], s);
        if (d < minD) minD = d;
      }
      if (minD > farD) { farD = minD; farIdx = i; }
    }
    if (farIdx === -1) break;
    selected.push(candidates[farIdx]);
    used.add(farIdx);
  }

  return selected;
}

function dist2(a, b) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// ─── Main ───────────────────────────────────────────────────

function main() {
  console.log('=== Block Position Assignment (Sprint 2 A4) ===\n');

  // Check dependencies
  const dongsPath = join(CACHE_DIR, 'osm-dongs.json');
  if (!existsSync(dongsPath)) {
    console.error('Error: Run generate-map-svg.js first to fetch OSM data.');
    process.exit(1);
  }

  initProj();

  // Load data
  const dongsData = JSON.parse(readFileSync(dongsPath, 'utf-8'));
  const blocksPath = join(PROJECT_ROOT, 'scenarios', 'mapo', 'blocks.json');
  const blocks = JSON.parse(readFileSync(blocksPath, 'utf-8'));

  // Group blocks by dongId
  const blocksByDong = {};
  for (const b of blocks) {
    if (!blocksByDong[b.dongId]) blocksByDong[b.dongId] = [];
    blocksByDong[b.dongId].push(b);
  }

  // Extract dong polygons from OSM data
  const dongPolygons = {}; // dongId → [[x,y], ...]
  for (const el of dongsData.elements) {
    if (el.type !== 'relation') continue;
    const name = el.tags?.name;
    if (!name) continue;
    const dongId = DONG_MAP[name];
    if (!dongId || dongPolygons[dongId]) continue;

    const rings = assembleRings(el.members);
    if (rings.length === 0) continue;

    // Project ring to SVG coordinates
    const svgPoly = rings[0].map(p => xy(p.lat, p.lon));
    dongPolygons[dongId] = svgPoly;
  }

  console.log(`Dong polygons: ${Object.keys(dongPolygons).length}/16`);
  console.log(`Blocks to place: ${blocks.length}\n`);

  // Place blocks in each dong
  let totalPlaced = 0;
  for (const [dongId, dongBlocks] of Object.entries(blocksByDong)) {
    const poly = dongPolygons[dongId];
    if (!poly) {
      console.log(`  [SKIP] ${dongId} — no polygon data`);
      continue;
    }

    const positions = placeBlocks(poly, dongBlocks.length);
    for (let i = 0; i < dongBlocks.length; i++) {
      dongBlocks[i].mapPosition = positions[i];
    }
    totalPlaced += dongBlocks.length;
    console.log(`  ${dongId}: ${dongBlocks.length} blocks placed`);
  }

  // Write updated blocks.json
  writeFileSync(blocksPath, JSON.stringify(blocks, null, 2), 'utf-8');

  console.log(`\nTotal: ${totalPlaced}/${blocks.length} blocks positioned`);
  console.log(`Updated: ${blocksPath}`);
  console.log('\nDone!');
}

main();
