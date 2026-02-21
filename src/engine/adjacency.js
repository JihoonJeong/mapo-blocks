/**
 * 인접 효과 엔진 — 블록 간 인접 보너스/페널티
 *
 * 매 턴 시뮬레이션 틱에서 호출.
 * buildings.json의 adjacencyEffects를 기반으로:
 * - satisfaction 외 경제 효과 (businesses, propertyTax, rentPressure, commerceCharacter, populationFamilyBonus)
 * - transport_hub 특수 규칙: radius 2 (인접의 인접) allEffectsMultiplier 1.1
 * - _all 와일드카드: 모든 인접 건물에 효과 적용
 * - 상업 클러스터: 인접 상업건물 3개+ → 사업체 +20% 보너스
 */

import { getNeighbors } from '../data/adjacency.js';
import { getBuilding } from '../data/buildings.js';

/**
 * 인접 효과 적용 (매 턴 호출)
 * satisfaction 효과는 simulation.js에서 처리하므로 여기서는 경제 효과만 담당.
 */
export function applyAdjacencyEffects(gameState) {
  // 1단계: 각 블록의 인접 경제 효과 계산 (버퍼에 모아서 일괄 적용)
  const deltas = {};  // blockId → { businesses, rentPressure, commerceCharacter, populationBonus }

  for (const block of gameState.blocks) {
    if (!block.building || block.building.buildTurnsLeft > 0) continue;

    const bType = getBuilding(block.building.type);
    if (!bType || !bType.adjacencyEffects) continue;

    const neighbors = getNeighbors(block.id);

    for (const neighborId of neighbors) {
      const neighbor = gameState.blocks.find(b => b.id === neighborId);
      if (!neighbor || !neighbor.building || neighbor.building.buildTurnsLeft > 0) continue;

      // _all 와일드카드: 모든 인접 건물에 효과
      const allEffect = bType.adjacencyEffects._all;
      if (allEffect) {
        applyEconomicEffect(deltas, neighbor.id, allEffect);
      }

      // 특정 건물 타입 효과
      const effect = bType.adjacencyEffects[neighbor.building.type];
      if (effect) {
        applyEconomicEffect(deltas, neighbor.id, effect);
      }
    }
  }

  // 2단계: transport_hub radius-2 효과
  applyTransportHubRadius2(gameState, deltas);

  // 3단계: 상업 클러스터 보너스
  applyCommercialCluster(gameState, deltas);

  // 4단계: 버퍼 적용 (감쇠 0.1 적용 — 매 턴 조금씩)
  for (const block of gameState.blocks) {
    const d = deltas[block.id];
    if (!d) continue;

    if (d.businesses) {
      block.businesses = Math.max(0, block.businesses + Math.round(d.businesses * 0.1));
    }
    if (d.rentPressure) {
      block.rentPressure = Math.max(0, block.rentPressure + d.rentPressure * 0.1);
    }
    if (d.commerceCharacter) {
      block.commerceCharacter = clamp(block.commerceCharacter + d.commerceCharacter * 0.1, 0, 100);
    }
    if (d.populationBonus) {
      block.population = Math.max(0, block.population + Math.round(d.populationBonus * block.population * 0.1));
    }
  }
}

/**
 * 경제 효과를 버퍼에 누적 (satisfaction 제외 — simulation.js에서 처리)
 */
function applyEconomicEffect(deltas, blockId, effect) {
  if (!deltas[blockId]) {
    deltas[blockId] = { businesses: 0, rentPressure: 0, commerceCharacter: 0, populationBonus: 0 };
  }
  const d = deltas[blockId];

  if (effect.businesses) d.businesses += effect.businesses;
  if (effect.rentPressure) d.rentPressure += effect.rentPressure;
  if (effect.commerceCharacter) d.commerceCharacter += effect.commerceCharacter;
  if (effect.populationFamilyBonus) d.populationBonus += effect.populationFamilyBonus;
  // propertyTax는 finance.js에서 처리 (아래 별도 함수)
}

/**
 * transport_hub 특수 규칙: radius 2
 * 인접의 인접(2홉)에 있는 모든 건물에 allEffectsMultiplier 1.1 적용
 */
function applyTransportHubRadius2(gameState, deltas) {
  for (const block of gameState.blocks) {
    if (!block.building || block.building.buildTurnsLeft > 0) continue;
    if (block.building.type !== 'transport_hub') continue;

    const bType = getBuilding('transport_hub');
    if (!bType.specialRules?.radius) continue;

    const multiplier = bType.specialRules.radiusEffect?.allEffectsMultiplier || 1;
    if (multiplier === 1) continue;

    // 2홉 이내 블록 수집 (자기 자신 제외)
    const radius2Blocks = getBlocksWithinRadius(block.id, 2);

    for (const targetId of radius2Blocks) {
      const target = gameState.blocks.find(b => b.id === targetId);
      if (!target || !target.building || target.building.buildTurnsLeft > 0) continue;

      // 이미 직접 인접인 블록은 _all에서 처리됨 → radius2에서는 2홉만 대상
      const directNeighbors = getNeighbors(block.id);
      if (directNeighbors.includes(targetId)) continue;

      // 2홉 블록에도 multiplier 적용 (경제 효과 증폭)
      if (!deltas[targetId]) {
        deltas[targetId] = { businesses: 0, rentPressure: 0, commerceCharacter: 0, populationBonus: 0 };
      }
      // 기존 누적 효과에 (multiplier - 1) 비율만큼 추가
      const d = deltas[targetId];
      const boost = multiplier - 1;  // 0.1 (10%)
      d.businesses += d.businesses * boost;
      d.rentPressure += d.rentPressure * boost;
      d.commerceCharacter += d.commerceCharacter * boost;
      d.populationBonus += d.populationBonus * boost;
    }
  }
}

/**
 * 특정 블록 기준 radius 홉 내 블록 ID 수집 (자기 자신 제외)
 */
function getBlocksWithinRadius(blockId, radius) {
  const visited = new Set([blockId]);
  let frontier = [blockId];

  for (let hop = 0; hop < radius; hop++) {
    const next = [];
    for (const id of frontier) {
      for (const neighborId of getNeighbors(id)) {
        if (!visited.has(neighborId)) {
          visited.add(neighborId);
          next.push(neighborId);
        }
      }
    }
    frontier = next;
  }

  visited.delete(blockId);
  return [...visited];
}

/**
 * 상업 클러스터 보너스: 인접 상업건물 3개+ → 사업체 +20%
 */
function applyCommercialCluster(gameState, deltas) {
  for (const block of gameState.blocks) {
    if (!block.building || block.building.buildTurnsLeft > 0) continue;
    if (block.building.type !== 'commercial' && block.building.type !== 'startup_hub') continue;

    const neighbors = getNeighbors(block.id);
    let commercialCount = 0;

    for (const neighborId of neighbors) {
      const neighbor = gameState.blocks.find(b => b.id === neighborId);
      if (!neighbor || !neighbor.building || neighbor.building.buildTurnsLeft > 0) continue;
      if (neighbor.building.type === 'commercial' || neighbor.building.type === 'startup_hub') {
        commercialCount++;
      }
    }

    if (commercialCount >= 3) {
      if (!deltas[block.id]) {
        deltas[block.id] = { businesses: 0, rentPressure: 0, commerceCharacter: 0, populationBonus: 0 };
      }
      // +20% 사업체 보너스
      deltas[block.id].businesses += block.businesses * 0.2;
    }
  }
}

/**
 * 인접 건물에 의한 재산세 보너스 계산 (finance.js에서 호출)
 * @returns {number} 추가 재산세 총합
 */
export function getAdjacencyPropertyTaxBonus(gameState) {
  let totalBonus = 0;

  for (const block of gameState.blocks) {
    if (!block.building || block.building.buildTurnsLeft > 0) continue;

    const bType = getBuilding(block.building.type);
    if (!bType || !bType.adjacencyEffects) continue;

    const neighbors = getNeighbors(block.id);

    for (const neighborId of neighbors) {
      const neighbor = gameState.blocks.find(b => b.id === neighborId);
      if (!neighbor || !neighbor.building || neighbor.building.buildTurnsLeft > 0) continue;

      const effect = bType.adjacencyEffects[neighbor.building.type];
      if (effect && effect.propertyTax) {
        totalBonus += effect.propertyTax;
      }
    }
  }

  return totalBonus;
}

/**
 * 인접 건물에 의한 사업세 보너스 계산 (finance.js에서 호출)
 * @returns {number} 추가 사업세 총합
 */
export function getAdjacencyBusinessTaxBonus(gameState) {
  let totalBonus = 0;

  for (const block of gameState.blocks) {
    if (!block.building || block.building.buildTurnsLeft > 0) continue;

    const bType = getBuilding(block.building.type);
    if (!bType || !bType.adjacencyEffects) continue;

    const neighbors = getNeighbors(block.id);

    for (const neighborId of neighbors) {
      const neighbor = gameState.blocks.find(b => b.id === neighborId);
      if (!neighbor || !neighbor.building || neighbor.building.buildTurnsLeft > 0) continue;

      const effect = bType.adjacencyEffects[neighbor.building.type];
      if (effect && effect.businessTax) {
        totalBonus += effect.businessTax;
      }
    }
  }

  return totalBonus;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
