#!/usr/bin/env node
/**
 * transform-data.js
 * ai-mapo 데이터를 mapo-blocks 형식으로 변환하는 1회성 스크립트.
 *
 * 입력: ai-mapo/data/game/mapo_blocks.json, mapo_init.json, adjacency.json
 * 출력: scenarios/mapo/blocks.json, dongs.json, adjacency.json
 *
 * 실행: node scripts/transform-data.js
 */

import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..');
const AI_MAPO_ROOT = join(PROJECT_ROOT, '..', 'ai-mapo');
const OUTPUT_DIR = join(PROJECT_ROOT, 'scenarios', 'mapo');

// ─── Read source data ───────────────────────────────────────
const srcBlocks = JSON.parse(readFileSync(join(AI_MAPO_ROOT, 'data/game/mapo_blocks.json'), 'utf-8'));
const srcInit = JSON.parse(readFileSync(join(AI_MAPO_ROOT, 'data/game/mapo_init.json'), 'utf-8'));
const srcAdj = JSON.parse(readFileSync(join(AI_MAPO_ROOT, 'data/game/adjacency.json'), 'utf-8'));

mkdirSync(OUTPUT_DIR, { recursive: true });

// ─── Constants ──────────────────────────────────────────────

// Type → zoning mapping
const TYPE_TO_ZONING = {
  RES_VILLA: 'residential',
  RES_MIX: 'residential',
  RES_APT: 'residential',
  COM_MAIN: 'commercial',
  COM_LOCAL: 'commercial',
  COM_MARKET: 'commercial',
  BIZ_OFFICE: 'commercial',
  BIZ_MEDIA: 'commercial',
  TRANSIT: 'mixed',
  CULTURE: 'mixed',
  PARK: 'green',
  EDU: 'residential',
  CIVIC: 'mixed',
  INFRA: 'mixed'
};

// Type → currentUse (what the block is actually used for)
const TYPE_TO_USE = {
  RES_VILLA: 'residential',
  RES_MIX: 'residential',
  RES_APT: 'residential',
  COM_MAIN: 'commercial',
  COM_LOCAL: 'commercial',
  COM_MARKET: 'commercial',
  BIZ_OFFICE: 'commercial',
  BIZ_MEDIA: 'commercial',
  TRANSIT: 'mixed',
  CULTURE: 'mixed',
  PARK: 'green',
  EDU: 'residential',
  CIVIC: 'mixed',
  INFRA: 'mixed'
};

// Type → building type mapping
const TYPE_TO_BUILDING = {
  RES_VILLA: 'apartment',
  RES_MIX: 'apartment',
  RES_APT: 'apartment',
  COM_MAIN: 'commercial',
  COM_LOCAL: 'commercial',
  COM_MARKET: 'commercial',
  BIZ_OFFICE: 'startup_hub',
  BIZ_MEDIA: 'startup_hub',
  TRANSIT: 'transport_hub',
  CULTURE: 'culture_center',
  PARK: 'park',
  EDU: 'school',
  CIVIC: 'health_center',
  INFRA: null
};

// Blocks to leave empty (10-15 blocks, 0-2 per dong, low slotCapacity or boundary blocks)
const EMPTY_BLOCKS = new Set([
  'yonggang_B5',   // RES_MIX, slotCap=1, 신수동 인접
  'yonggang_B6',   // RES_MIX, slotCap=1, 한강변
  'seogang_B5',    // RES_VILLA, slotCap=1, 저밀도
  'seogang_B6',    // RES_MIX, slotCap=1, 경계지역
  'hapjeong_B6',   // RES_MIX, slotCap=1, 경계지역
  'mangwon1_B6',   // RES_MIX, slotCap=1, 경계지역
  'seongsan2_B6',  // RES_MIX, slotCap=1, 경계지역
  'sangam_B7',     // INFRA, 난지도 매립지
  'seogyo_B5',     // RES_MIX, 동교동 주거
  'dohwa_B5',      // RES_MIX, 용강동 경계
  'yeomni_B4',     // RES_MIX, 용강동 인접
  'mangwon2_B4',   // PARK, 한강변 서측
]);

// Landmark blocks
const LANDMARKS = {
  'gongdeok_B1': '공덕역 환승센터',
  'seogyo_B1': '홍대입구역',
  'seongsan1_B1': '월드컵경기장',
  'sangam_B1': '디지털미디어시티',
  'mangwon1_B2': '망원시장',
  'seongsan2_B1': '마포구청',
  'sangam_B3': '월드컵공원',
};

// ─── Grid layout (geographic approximate) ───────────────────
// Each dong gets a rectangular region. Layout roughly follows Mapo-gu geography:
// North-west: Sangam/Seongsan, Center: Yeonnam/Seogyo/Hapjeong,
// West: Mangwon, East: Gongdeok/Ahyeon, South: Yonggang/Dohwa
const DONG_GRID = {
  sangam:     { startX: 0,  startY: 0, cols: 4 },
  seongsan1:  { startX: 4,  startY: 0, cols: 3 },
  seongsan2:  { startX: 7,  startY: 0, cols: 4 },
  mangwon2:   { startX: 0,  startY: 2, cols: 3 },
  yeonnam:    { startX: 3,  startY: 2, cols: 3 },
  seogang:    { startX: 6,  startY: 2, cols: 4 },
  mangwon1:   { startX: 0,  startY: 4, cols: 3 },
  hapjeong:   { startX: 3,  startY: 4, cols: 3 },
  seogyo:     { startX: 6,  startY: 4, cols: 4 },
  daeheung:   { startX: 10, startY: 2, cols: 3 },
  ahyeon:     { startX: 10, startY: 4, cols: 3 },
  sinsu:      { startX: 0,  startY: 6, cols: 3 },
  yeomni:     { startX: 3,  startY: 6, cols: 3 },
  gongdeok:   { startX: 6,  startY: 6, cols: 4 },
  yonggang:   { startX: 0,  startY: 8, cols: 3 },
  dohwa:      { startX: 3,  startY: 8, cols: 3 },
};

// Satisfaction type modifiers (variation based on block type)
const SAT_MODIFIERS = {
  PARK:       { environment: 10, housing: 5 },
  TRANSIT:    { transport: 10 },
  COM_MAIN:   { economy: 5, housing: -5 },
  COM_LOCAL:  { economy: 5, housing: -3 },
  COM_MARKET: { economy: 3 },
  BIZ_OFFICE: { economy: 5, housing: -3 },
  BIZ_MEDIA:  { economy: 8 },
  CULTURE:    { culture: 10 },
  EDU:        { education: 10 },
  CIVIC:      { welfare: 5 },
  RES_APT:    { housing: 5 },
};

// ─── Transform blocks ──────────────────────────────────────
function transformBlocks() {
  const blocks = [];
  const dongBlockIds = {}; // dongId → [blockId, ...]

  for (const srcDong of srcBlocks.dongs) {
    const dongId = srcDong.id;
    const dongInit = srcInit.dongs.find(d => d.id === dongId);
    if (!dongInit) {
      console.warn(`Warning: dong ${dongId} not found in mapo_init.json`);
      continue;
    }

    const grid = DONG_GRID[dongId];
    if (!grid) {
      console.warn(`Warning: dong ${dongId} not in grid layout`);
      continue;
    }

    // Normalize weights
    let popWeightSum = 0;
    let bizWeightSum = 0;
    for (const b of srcDong.blocks) {
      popWeightSum += b.weight.residentPop;
      bizWeightSum += b.weight.economy;
    }
    if (popWeightSum === 0) popWeightSum = 1;
    if (bizWeightSum === 0) bizWeightSum = 1;

    dongBlockIds[dongId] = [];

    srcDong.blocks.forEach((srcBlock, idx) => {
      const blockId = srcBlock.id;
      dongBlockIds[dongId].push(blockId);

      // Zoning
      const defaultZoning = TYPE_TO_ZONING[srcBlock.type] || 'mixed';
      const defaultUse = TYPE_TO_USE[srcBlock.type] || 'mixed';

      // If zoningConflict, legal zoning is residential but actual use differs
      let zoning, currentUse;
      if (srcBlock.zoningConflict) {
        zoning = 'residential';
        currentUse = defaultUse; // commercial or mixed
      } else {
        zoning = defaultZoning;
        currentUse = defaultUse;
      }

      // Population & businesses (distribute by weight)
      const normPopWeight = srcBlock.weight.residentPop / popWeightSum;
      const normBizWeight = srcBlock.weight.economy / bizWeightSum;
      const population = Math.round(dongInit.population * normPopWeight);
      const businesses = Math.round(dongInit.businesses * normBizWeight);

      // Satisfaction (7 axes)
      const sf = dongInit.satisfactionFactors;
      const mods = SAT_MODIFIERS[srcBlock.type] || {};
      const satisfaction = {
        housing:     clamp(sf.housing + (mods.housing || 0), 0, 100),
        economy:     clamp(sf.economy + (mods.economy || 0), 0, 100),
        transport:   clamp(sf.transport + (mods.transport || 0), 0, 100),
        culture:     clamp(sf.culture + (mods.culture || 0), 0, 100),
        education:   clamp(50 + (mods.education || 0), 0, 100),
        welfare:     clamp(sf.welfare + (mods.welfare || 0), 0, 100),
        environment: clamp(50 + (mods.environment || 0), 0, 100),
      };

      // Rent pressure & commerce character (from dong level)
      const rentPressure = dongInit.rentPressure || 0;
      const commerceCharacter = dongInit.commerceCharacter || 70;

      // Building assignment
      let building = null;
      if (!EMPTY_BLOCKS.has(blockId)) {
        const buildingType = TYPE_TO_BUILDING[srcBlock.type];
        if (buildingType) {
          building = {
            type: buildingType,
            level: 1,
            buildTurnsLeft: 0,
            age: 24  // pre-existing (2 years)
          };
        }
      }

      // Landmark
      const isLandmark = blockId in LANDMARKS;
      const landmarkName = LANDMARKS[blockId] || null;

      // Grid coordinates
      const gridX = grid.startX + (idx % grid.cols);
      const gridY = grid.startY + Math.floor(idx / grid.cols);

      blocks.push({
        id: blockId,
        dongId,
        name: srcBlock.name,
        zoning,
        currentUse,
        population,
        businesses,
        satisfaction,
        rentPressure,
        commerceCharacter,
        building,
        isLandmark,
        landmarkName,
        gridX,
        gridY
      });
    });
  }

  return { blocks, dongBlockIds };
}

// ─── Transform dongs ────────────────────────────────────────
function transformDongs(dongBlockIds) {
  return srcInit.dongs.map(dong => {
    const sf = dong.satisfactionFactors;
    return {
      id: dong.id,
      name: dong.name,
      blocks: dongBlockIds[dong.id] || [],
      totalPopulation: dong.population,
      totalBusinesses: dong.businesses,
      avgSatisfaction: {
        housing: sf.housing,
        economy: sf.economy,
        transport: sf.transport,
        culture: sf.culture,
        education: 50,
        welfare: sf.welfare,
        environment: 50
      },
      avgRentPressure: dong.rentPressure || 0
    };
  });
}

// ─── Generate block-level adjacency from grid ───────────────
function generateAdjacency(blocks) {
  // Build grid lookup: (x,y) → blockId
  const gridMap = new Map();
  for (const b of blocks) {
    gridMap.set(`${b.gridX},${b.gridY}`, b.id);
  }

  const adjacency = {};
  for (const b of blocks) {
    const neighbors = [];
    // 4-directional: up, down, left, right
    const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    for (const [dx, dy] of dirs) {
      const key = `${b.gridX + dx},${b.gridY + dy}`;
      const neighborId = gridMap.get(key);
      if (neighborId) {
        neighbors.push(neighborId);
      }
    }
    adjacency[b.id] = neighbors;
  }

  return adjacency;
}

// ─── Utility ────────────────────────────────────────────────
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// ─── Run ────────────────────────────────────────────────────
console.log('Transforming ai-mapo data → mapo-blocks format...\n');

const { blocks, dongBlockIds } = transformBlocks();
const dongs = transformDongs(dongBlockIds);
const adjacency = generateAdjacency(blocks);

// Stats
const emptyCount = blocks.filter(b => b.building === null).length;
const conflictCount = blocks.filter(b => b.zoning !== b.currentUse).length;
const landmarkCount = blocks.filter(b => b.isLandmark).length;
const maxNeighbors = Math.max(...Object.values(adjacency).map(a => a.length));
const avgNeighbors = (Object.values(adjacency).reduce((s, a) => s + a.length, 0) / blocks.length).toFixed(1);

console.log(`Blocks: ${blocks.length}`);
console.log(`Empty blocks: ${emptyCount}`);
console.log(`Zoning conflicts: ${conflictCount}`);
console.log(`Landmarks: ${landmarkCount}`);
console.log(`Dongs: ${dongs.length}`);
console.log(`Adjacency: max ${maxNeighbors} neighbors, avg ${avgNeighbors}`);

// Write output
writeFileSync(
  join(OUTPUT_DIR, 'blocks.json'),
  JSON.stringify(blocks, null, 2),
  'utf-8'
);
writeFileSync(
  join(OUTPUT_DIR, 'dongs.json'),
  JSON.stringify(dongs, null, 2),
  'utf-8'
);
writeFileSync(
  join(OUTPUT_DIR, 'adjacency.json'),
  JSON.stringify({ meta: { description: 'Block-level adjacency (4-directional grid)', totalBlocks: blocks.length }, adjacency }, null, 2),
  'utf-8'
);

console.log(`\nOutput written to ${OUTPUT_DIR}/`);
console.log('  blocks.json, dongs.json, adjacency.json');
