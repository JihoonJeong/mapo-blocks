/**
 * 사이드 패널 — 블록 정보 표시, 건설 메뉴
 */

import { buildings, getBuilding } from '../data/buildings.js';
import { getFinanceSummaryHTML } from './dashboard.js';

const SAT_LABELS = {
  housing: '주거', economy: '경제', transport: '교통',
  culture: '문화', education: '교육', welfare: '복지', environment: '환경'
};

const ZONING_LABELS = {
  residential: '주거', commercial: '상업', green: '녹지',
  mixed: '혼합', industrial: '공업'
};

const BUILDING_NAMES = {
  apartment: '🏠 아파트', commercial: '🏪 상가', culture_center: '🎭 문화센터',
  school: '🏫 학교', transport_hub: '🚌 교통허브', park: '🌳 공원',
  health_center: '🏥 보건소', startup_hub: '🏢 스타트업허브'
};

let onBuildCallback = null;
let onDemolishCallback = null;
let onUpgradeCallback = null;

/** Register build action callback */
export function onBuild(callback) {
  onBuildCallback = callback;
}

/** Register demolish action callback */
export function onDemolish(callback) {
  onDemolishCallback = callback;
}

/** Register upgrade action callback */
export function onUpgrade(callback) {
  onUpgradeCallback = callback;
}

/** Show block info in side panel */
export function showBlockInfo(block, gameState) {
  const infoEl = document.getElementById('block-info');
  const menuEl = document.getElementById('build-menu');

  if (!block) {
    infoEl.innerHTML = '<h3>마포구 현황</h3>' + getFinanceSummaryHTML(gameState);
    menuEl.classList.add('hidden');
    return;
  }

  const isConflict = block.zoning !== block.currentUse;
  const avgSat = Math.round(
    Object.values(block.satisfaction).reduce((a, b) => a + b, 0) / 7
  );

  let html = `<h3>${block.name}</h3>`;
  html += `<div class="block-meta">`;
  html += `<span class="dong-tag">${getDongName(block.dongId, gameState)}</span>`;
  html += `<span class="zoning-tag zoning-${block.zoning}">${ZONING_LABELS[block.zoning]}</span>`;
  if (isConflict) {
    html += `<span class="conflict-tag">⚠ 용도충돌</span>`;
  }
  if (block.isLandmark) {
    html += `<span class="landmark-tag">★ ${block.landmarkName}</span>`;
  }
  html += `</div>`;

  // Stats
  html += `<div class="block-stats">`;
  html += `<div class="stat"><span class="stat-label">인구</span><span class="stat-value">${block.population.toLocaleString()}</span></div>`;
  html += `<div class="stat"><span class="stat-label">사업체</span><span class="stat-value">${block.businesses.toLocaleString()}</span></div>`;
  html += `<div class="stat"><span class="stat-label">평균 만족도</span><span class="stat-value ${satClass(avgSat)}">${avgSat}</span></div>`;
  html += `<div class="stat"><span class="stat-label">임대료 압력</span><span class="stat-value">${(block.rentPressure * 100).toFixed(1)}%</span></div>`;
  html += `</div>`;

  // Satisfaction bars
  html += `<div class="sat-bars">`;
  for (const [key, label] of Object.entries(SAT_LABELS)) {
    const val = block.satisfaction[key];
    html += `<div class="sat-row">`;
    html += `<span class="sat-label">${label}</span>`;
    html += `<div class="sat-bar-bg"><div class="sat-bar-fill ${satClass(val)}" style="width:${val}%"></div></div>`;
    html += `<span class="sat-val">${val}</span>`;
    html += `</div>`;
  }
  html += `</div>`;

  // Building info
  if (block.building) {
    const b = block.building;
    const bName = BUILDING_NAMES[b.type] || b.type;
    if (b.buildTurnsLeft > 0) {
      const label = b._upgrading ? '업그레이드 중' : '건설 중';
      html += `<div class="building-info constructing">`;
      html += `<h4>🚧 ${label}: ${bName}</h4>`;
      html += `<p>완공까지 ${b.buildTurnsLeft}턴</p>`;
      html += `</div>`;
    } else {
      html += `<div class="building-info">`;
      html += `<h4>${bName}</h4>`;
      html += `<p>레벨 ${b.level} · 경과 ${b.age}턴</p>`;
      const bData = getBuilding(b.type);
      if (bData) {
        html += `<p class="maintenance">유지비: ${bData.maintenance}억/턴</p>`;
      }
      // Upgrade button (max level 2)
      if (b.level < 2) {
        const upgradeCost = bData ? Math.round(bData.cost * 0.7) : '?';
        const canUpgrade = gameState.finance.balance >= upgradeCost
          && gameState.constructionQueue.length < gameState.maxConcurrentConstruction;
        html += `<button class="btn-upgrade" data-block="${block.id}" ${canUpgrade ? '' : 'disabled'}>`;
        html += `⬆ 업그레이드 (${upgradeCost}억)`;
        html += `</button>`;
      }
      html += `<button class="btn-demolish" data-block="${block.id}">철거</button>`;
      html += `</div>`;
    }
  }

  infoEl.innerHTML = html;

  // Upgrade button event
  const upgradeBtn = infoEl.querySelector('.btn-upgrade');
  if (upgradeBtn) {
    upgradeBtn.addEventListener('click', () => {
      if (onUpgradeCallback) onUpgradeCallback(block.id);
    });
  }

  // Demolish button event
  const demolishBtn = infoEl.querySelector('.btn-demolish');
  if (demolishBtn) {
    demolishBtn.addEventListener('click', () => {
      if (onDemolishCallback) onDemolishCallback(block.id);
    });
  }

  // Show build menu if block is empty (no building)
  if (!block.building) {
    showBuildMenu(block, gameState);
  } else {
    menuEl.classList.add('hidden');
  }
}

/** Show build menu for empty block */
export function showBuildMenu(block, gameState) {
  const menuEl = document.getElementById('build-menu');
  const balance = gameState.finance.balance;
  const queueCount = gameState.constructionQueue.length;
  const maxQueue = gameState.maxConcurrentConstruction;

  let html = `<h3>건설 메뉴</h3>`;

  if (queueCount >= maxQueue) {
    html += `<p class="warning">건설 대기열이 가득 찼습니다 (${queueCount}/${maxQueue})</p>`;
    menuEl.innerHTML = html;
    menuEl.classList.remove('hidden');
    return;
  }

  html += `<div class="build-list">`;

  for (const bType of buildings) {
    const isZoningOk = bType.requiredZoning.includes(block.zoning);
    const isConflict = !isZoningOk;
    const actualCost = isConflict
      ? Math.round(bType.cost * bType.conflictPenalty.costMultiplier)
      : bType.cost;
    const actualTime = isConflict
      ? bType.buildTime + bType.conflictPenalty.buildTimeAdd
      : bType.buildTime;

    // Green zoning discount for park
    const greenDiscount = bType.specialRules?.greenZoningDiscount;
    const finalCost = (block.zoning === 'green' && greenDiscount)
      ? Math.round(actualCost * greenDiscount)
      : actualCost;

    const canAfford = balance >= finalCost;
    const disabled = !canAfford ? 'disabled' : '';

    html += `<button class="build-item ${disabled} ${isConflict ? 'conflict' : ''}" `;
    html += `data-building="${bType.type}" data-block="${block.id}" ${disabled}>`;
    html += `<span class="build-emoji">${bType.emoji}</span>`;
    html += `<span class="build-info">`;
    html += `<span class="build-name">${bType.name}</span>`;
    html += `<span class="build-cost">${finalCost}억 · ${actualTime}턴</span>`;
    if (isConflict) {
      html += `<span class="build-conflict">⚠ 용도충돌 +50%비용 +1턴</span>`;
    }
    if (!canAfford) {
      html += `<span class="build-warning">예산 부족</span>`;
    }
    html += `</span>`;
    html += `</button>`;
  }

  html += `</div>`;
  menuEl.innerHTML = html;
  menuEl.classList.remove('hidden');

  // Build button events
  menuEl.querySelectorAll('.build-item:not([disabled])').forEach(btn => {
    btn.addEventListener('click', () => {
      const buildingType = btn.dataset.building;
      const blockId = btn.dataset.block;
      if (onBuildCallback) onBuildCallback(blockId, buildingType);
    });
  });
}

function getDongName(dongId, gameState) {
  const d = gameState.dongs.find(d => d.id === dongId);
  return d ? d.name : dongId;
}

function satClass(val) {
  if (val >= 70) return 'sat-good';
  if (val >= 40) return 'sat-ok';
  return 'sat-bad';
}
