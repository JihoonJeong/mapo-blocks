/**
 * 시뮬레이션 틱 — 블록별 인구, 경제, 만족도 변동 계산
 *
 * Sprint 1 스펙 섹션 4.2 수식 기반.
 * 1턴 = 1개월이지만 변화량은 현실 2~3개월치 (게임적 과장).
 */

import { getNeighbors } from '../data/adjacency.js';
import { getBuilding } from '../data/buildings.js';

// ─── Constants ──────────────────────────────────────────────

// 만족도 자연 감쇠 (매 턴, ai-mapo 밸런스 교훈: 감쇠가 있어야 투자 동기)
const SAT_DECAY = -0.25;

// 인구
const POP_GROWTH_RATE = 0.003;    // 기본 성장률 계수
const POP_HOUSING_LOW = 30;       // housing 만족도 이 이하면 이탈 가속
const POP_HOUSING_HIGH = 70;      // housing 만족도 이 이상이면 유입 가속
const POP_FLEE_RATE = -0.004;     // 이탈 가속
const POP_ATTRACT_RATE = 0.005;   // 유입 가속

// 경제
const RENT_NATURAL_INCREASE = 0.0003;  // 매 턴 자연 임대료 상승
const RENT_HIGH_THRESHOLD = 0.007;     // 소상공인 이탈 시작
const RENT_CRISIS_THRESHOLD = 0.008;   // 가속 이탈
const BIZ_FLEE_MILD = -2;             // 사업체 이탈 (경미)
const BIZ_FLEE_SEVERE = -5;           // 사업체 이탈 (심각)
const CHARACTER_DECAY_RATE = -2;      // 상권 특색 감소 (고임대료 시)

// ─── Main simulation tick ───────────────────────────────────

/**
 * 블록별 시뮬레이션 1틱 실행
 * @param {object} gameState
 * @returns {{ populationDelta: number, businessDelta: number }} 변동 요약
 */
export function simulateTick(gameState) {
  let totalPopDelta = 0;
  let totalBizDelta = 0;

  for (const block of gameState.blocks) {
    // 완공된 건물만 효과 발생
    const hasBuilding = block.building && block.building.buildTurnsLeft === 0;

    // ─── 인구 변동 ─────────────────────────────
    const popDelta = simulatePopulation(block);
    block.population = Math.max(0, block.population + popDelta);
    totalPopDelta += popDelta;

    // ─── 경제 변동 ─────────────────────────────
    const bizDelta = simulateEconomy(block);
    block.businesses = Math.max(0, block.businesses + bizDelta);
    totalBizDelta += bizDelta;

    // ─── 만족도 변동 ───────────────────────────
    simulateSatisfaction(block, gameState);
  }

  return { populationDelta: totalPopDelta, businessDelta: totalBizDelta };
}

// ─── Population ─────────────────────────────────────────────

function simulatePopulation(block) {
  const avgSat = getAvgSatisfaction(block);

  // 기본 성장: 평균 만족도 50이면 성장 0, 70이면 +0.4%/턴
  const baseGrowth = Math.round(block.population * POP_GROWTH_RATE * (avgSat / 50 - 1));

  // 주거 만족도에 따른 가감
  let housingEffect = 0;
  if (block.satisfaction.housing < POP_HOUSING_LOW) {
    housingEffect = Math.round(block.population * POP_FLEE_RATE);
  } else if (block.satisfaction.housing > POP_HOUSING_HIGH) {
    housingEffect = Math.round(block.population * POP_ATTRACT_RATE);
  }

  return baseGrowth + housingEffect;
}

// ─── Economy ────────────────────────────────────────────────

function simulateEconomy(block) {
  let delta = 0;

  // 임대료 효과
  if (block.rentPressure > RENT_CRISIS_THRESHOLD) {
    delta += BIZ_FLEE_SEVERE;
  } else if (block.rentPressure > RENT_HIGH_THRESHOLD) {
    delta += BIZ_FLEE_MILD;
  }

  // 자연 임대료 상승
  block.rentPressure = Math.max(0, block.rentPressure + RENT_NATURAL_INCREASE);

  // 고임대료 시 상권 특색 감소
  if (block.rentPressure > RENT_CRISIS_THRESHOLD) {
    block.commerceCharacter = clamp(block.commerceCharacter + CHARACTER_DECAY_RATE, 0, 100);
  }

  return delta;
}

// ─── Satisfaction ───────────────────────────────────────────

// 용도충돌 추가 감쇠 (매 턴)
const CONFLICT_EXTRA_DECAY = -0.15;

function simulateSatisfaction(block, gameState) {
  const categories = ['housing', 'economy', 'transport', 'culture', 'education', 'welfare', 'environment'];

  // 용도충돌 블록: 추가 만족도 감쇠
  const isConflict = block.zoning !== block.currentUse;

  for (const cat of categories) {
    // 자연 감쇠
    let delta = SAT_DECAY;

    // 용도충돌 추가 감쇠
    if (isConflict) {
      delta += CONFLICT_EXTRA_DECAY;
    }

    // 인접 효과
    delta += getAdjacencySatisfactionBonus(block, cat, gameState);

    block.satisfaction[cat] = clamp(block.satisfaction[cat] + delta, 0, 100);
  }
}

// ─── Adjacency satisfaction bonus ───────────────────────────

function getAdjacencySatisfactionBonus(block, category, gameState) {
  if (!block.building || block.building.buildTurnsLeft > 0) return 0;

  const bType = getBuilding(block.building.type);
  if (!bType) return 0;

  let bonus = 0;
  const neighbors = getNeighbors(block.id);

  for (const neighborId of neighbors) {
    const neighbor = gameState.blocks.find(b => b.id === neighborId);
    if (!neighbor || !neighbor.building || neighbor.building.buildTurnsLeft > 0) continue;

    const neighborBType = getBuilding(neighbor.building.type);
    if (!neighborBType) continue;

    // Check if this block's building type has adjacency effects for neighbor's type
    const adjEffect = bType.adjacencyEffects[neighbor.building.type];
    if (adjEffect && adjEffect.satisfaction && adjEffect.satisfaction[category]) {
      bonus += adjEffect.satisfaction[category];
    }

    // Check reverse: neighbor's building adjacency effects for this block's type
    const reverseEffect = neighborBType.adjacencyEffects[block.building.type];
    if (reverseEffect && reverseEffect.satisfaction && reverseEffect.satisfaction[category]) {
      bonus += reverseEffect.satisfaction[category];
    }
  }

  // Dampen: adjacency bonus per tick should be small (spread over time)
  return bonus * 0.25;
}

// ─── Utilities ──────────────────────────────────────────────

function getAvgSatisfaction(block) {
  const vals = Object.values(block.satisfaction);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, Math.round(v * 10) / 10));
}
