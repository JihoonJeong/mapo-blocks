/**
 * 건설 시스템 — 건설 시작, 진행, 완공, 철거
 */

import { getBuilding } from '../data/buildings.js';

/**
 * Start construction on a block
 * @returns {{ success: boolean, message: string, conflict: boolean }}
 */
export function startConstruction(gameState, blockId, buildingType) {
  const block = gameState.blocks.find(b => b.id === blockId);
  if (!block) return { success: false, message: '블록을 찾을 수 없습니다.' };

  const bType = getBuilding(buildingType);
  if (!bType) return { success: false, message: '건물 타입을 찾을 수 없습니다.' };

  // Queue check
  if (gameState.constructionQueue.length >= gameState.maxConcurrentConstruction) {
    return { success: false, message: `건설 대기열이 가득 찼습니다 (${gameState.maxConcurrentConstruction}개).` };
  }

  // Block must be empty
  if (block.building) {
    return { success: false, message: '이 블록에는 이미 건물이 있습니다.' };
  }

  // Zoning conflict check
  const isConflict = !bType.requiredZoning.includes(block.zoning);
  let cost = bType.cost;
  let buildTime = bType.buildTime;

  if (isConflict) {
    cost = Math.round(cost * bType.conflictPenalty.costMultiplier);
    buildTime += bType.conflictPenalty.buildTimeAdd;
  }

  // Green zoning discount for park
  if (block.zoning === 'green' && bType.specialRules?.greenZoningDiscount) {
    cost = Math.round(cost * bType.specialRules.greenZoningDiscount);
  }

  // Budget check
  if (gameState.finance.balance < cost) {
    return { success: false, message: `예산이 부족합니다 (필요: ${cost}억, 잔액: ${gameState.finance.balance}억).` };
  }

  // Start construction
  block.building = {
    type: buildingType,
    level: 1,
    buildTurnsLeft: buildTime,
    age: 0
  };

  gameState.finance.balance -= cost;
  gameState.finance.expense.construction += cost;
  gameState.constructionQueue.push(blockId);

  return {
    success: true,
    message: `${bType.name} 건설을 시작합니다 (${cost}억, ${buildTime}턴).`,
    conflict: isConflict
  };
}

/**
 * Progress construction — call each turn
 * @returns {string[]} IDs of completed blocks
 */
export function progressConstruction(gameState) {
  const completed = [];

  for (const block of gameState.blocks) {
    if (block.building && block.building.buildTurnsLeft > 0) {
      block.building.buildTurnsLeft -= 1;

      if (block.building.buildTurnsLeft === 0) {
        completed.push(block.id);
        if (block.building._upgrading) {
          // Upgrade complete: level up + apply 50% effects
          block.building.level += 1;
          delete block.building._upgrading;
          applyUpgradeEffects(gameState, block);
        } else {
          // New building complete: apply full effects
          applyBuildingEffects(gameState, block);
        }
      }
    }

    // Age existing buildings
    if (block.building && block.building.buildTurnsLeft === 0) {
      block.building.age += 1;
    }
  }

  // Remove completed from queue
  gameState.constructionQueue = gameState.constructionQueue.filter(
    id => {
      const b = gameState.blocks.find(bl => bl.id === id);
      return b && b.building && b.building.buildTurnsLeft > 0;
    }
  );

  return completed;
}

/** Apply one-time building completion effects to the block */
function applyBuildingEffects(gameState, block) {
  const bType = getBuilding(block.building.type);
  if (!bType) return;

  const effects = bType.effects;

  // Population
  if (effects.population) {
    block.population += effects.population;
    gameState.totalPopulation += effects.population;
  }

  // Businesses
  if (effects.businesses) {
    block.businesses += effects.businesses;
  }

  // Satisfaction
  if (effects.satisfaction) {
    for (const [key, delta] of Object.entries(effects.satisfaction)) {
      if (block.satisfaction[key] !== undefined) {
        block.satisfaction[key] = clamp(block.satisfaction[key] + delta, 0, 100);
      }
    }
  }

  // Zoning conflict satisfaction penalty (완공 시 1회 적용)
  if (!bType.requiredZoning.includes(block.zoning) && bType.conflictPenalty?.satisfactionPenalty) {
    const penalty = bType.conflictPenalty.satisfactionPenalty;
    for (const key of Object.keys(block.satisfaction)) {
      block.satisfaction[key] = clamp(block.satisfaction[key] + penalty, 0, 100);
    }
  }

  // Rent pressure
  if (effects.rentPressure) {
    block.rentPressure = Math.max(0, block.rentPressure + effects.rentPressure);
  }

  // Commerce character
  if (effects.commerceCharacter) {
    block.commerceCharacter = clamp(block.commerceCharacter + effects.commerceCharacter, 0, 100);
  }
}

/** Apply 50% of building effects on upgrade completion */
function applyUpgradeEffects(gameState, block) {
  const bType = getBuilding(block.building.type);
  if (!bType) return;

  const effects = bType.effects;
  const ratio = 0.5;

  if (effects.population) {
    const delta = Math.round(effects.population * ratio);
    block.population += delta;
    gameState.totalPopulation += delta;
  }
  if (effects.businesses) {
    block.businesses += Math.round(effects.businesses * ratio);
  }
  if (effects.satisfaction) {
    for (const [key, val] of Object.entries(effects.satisfaction)) {
      if (block.satisfaction[key] !== undefined) {
        block.satisfaction[key] = clamp(block.satisfaction[key] + Math.round(val * ratio), 0, 100);
      }
    }
  }
  if (effects.rentPressure) {
    block.rentPressure = Math.max(0, block.rentPressure + effects.rentPressure * ratio);
  }
  if (effects.commerceCharacter) {
    block.commerceCharacter = clamp(block.commerceCharacter + Math.round(effects.commerceCharacter * ratio), 0, 100);
  }
}

/**
 * Upgrade building to next level
 * @returns {{ success: boolean, message: string }}
 */
export function upgradeBuilding(gameState, blockId) {
  const block = gameState.blocks.find(b => b.id === blockId);
  if (!block || !block.building) {
    return { success: false, message: '업그레이드할 건물이 없습니다.' };
  }

  if (block.building.buildTurnsLeft > 0) {
    return { success: false, message: '건설 중인 건물은 업그레이드할 수 없습니다.' };
  }

  if (block.building.level >= 2) {
    return { success: false, message: '이미 최대 레벨입니다.' };
  }

  // Queue check
  if (gameState.constructionQueue.length >= gameState.maxConcurrentConstruction) {
    return { success: false, message: `건설 대기열이 가득 찼습니다 (${gameState.maxConcurrentConstruction}개).` };
  }

  const bType = getBuilding(block.building.type);
  if (!bType) return { success: false, message: '건물 정보를 찾을 수 없습니다.' };

  // 업그레이드 비용: 원래 건설비의 70%
  let cost = Math.round(bType.cost * 0.7);

  // 용도충돌 페널티
  if (!bType.requiredZoning.includes(block.zoning)) {
    cost = Math.round(cost * bType.conflictPenalty.costMultiplier);
  }

  // 건설 시간: 원래의 절반 (올림)
  const buildTime = Math.ceil(bType.buildTime / 2);

  if (gameState.finance.balance < cost) {
    return { success: false, message: `예산이 부족합니다 (필요: ${cost}억, 잔액: ${gameState.finance.balance}억).` };
  }

  // Start upgrade (건설 중 상태로 전환, 레벨은 완공 시 올림)
  block.building.buildTurnsLeft = buildTime;
  block.building._upgrading = true;

  gameState.finance.balance -= cost;
  gameState.finance.expense.construction += cost;
  gameState.constructionQueue.push(blockId);

  return {
    success: true,
    message: `${bType.name} 업그레이드를 시작합니다 (${cost}억, ${buildTime}턴).`
  };
}

/**
 * Demolish building on a block
 * @returns {{ success: boolean, message: string }}
 */
export function demolishBuilding(gameState, blockId) {
  const block = gameState.blocks.find(b => b.id === blockId);
  if (!block || !block.building) {
    return { success: false, message: '철거할 건물이 없습니다.' };
  }

  if (block.building.buildTurnsLeft > 0) {
    return { success: false, message: '건설 중인 건물은 철거할 수 없습니다.' };
  }

  const bType = getBuilding(block.building.type);
  let cost = Math.round(bType.cost * bType.demolishCostRatio);

  // Landmark multiplier
  if (block.isLandmark) {
    cost *= bType.landmarkDemolishMultiplier;
  }

  if (gameState.finance.balance < cost) {
    return { success: false, message: `철거 비용이 부족합니다 (${cost}억).` };
  }

  gameState.finance.balance -= cost;
  block.building = null;

  return { success: true, message: `건물을 철거했습니다 (${cost}억).` };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
