/**
 * 월간 브리핑 + 건설 반응 생성
 *
 * 게임 상태를 분석해서 비서 성격 + 감정 톤에 맞는 메시지 생성.
 * Sprint 1: 템플릿 기반 (API 호출 없음).
 */

import { getEmotionTone } from './secretary.js';
import { pickTemplate, fillTemplate } from './templates.js';
import { getBuilding } from '../data/buildings.js';

const ZONING_LABELS = {
  residential: '주거', commercial: '상업', green: '녹지',
  mixed: '혼합', industrial: '공업'
};

const SAT_LABELS = {
  housing: '주거', economy: '경제', transport: '교통',
  culture: '문화', education: '교육', welfare: '복지', environment: '환경'
};

/**
 * 월간 브리핑 메시지 생성 (턴 종료 후 호출)
 */
export function generateBriefing(secretary, gameState) {
  const tone = getEmotionTone(secretary);

  // 가장 문제가 되는 동 찾기
  const problemDong = findProblemDong(gameState);
  // 가장 낮은 만족도 카테고리
  const lowestCat = findLowestSatisfaction(gameState);

  const vars = {
    dong: problemDong?.name || '마포구',
    issue: SAT_LABELS[lowestCat] || '만족도',
    sat: gameState.overallSatisfaction,
    pop: gameState.totalPopulation.toLocaleString(),
    balance: gameState.finance.balance.toLocaleString()
  };

  const template = pickTemplate(secretary.id, 'briefing', tone);
  return fillTemplate(template, vars);
}

/**
 * 건설 반응 메시지 생성 (건설 시작 시 호출)
 */
export function generateConstructionReaction(secretary, block, buildingType, gameState) {
  const bType = getBuilding(buildingType);
  if (!bType) return '';

  const tone = getEmotionTone(secretary);
  const isConflict = !bType.requiredZoning.includes(block.zoning);
  const cost = isConflict ? Math.round(bType.cost * 1.5) : bType.cost;
  const balance = gameState.finance.balance;
  const isPreferred = secretary.preference.includes(buildingType);
  const isDisliked = secretary.dislike.includes(buildingType);

  // 반응 타입 결정
  let reactionType;
  if (isConflict) {
    reactionType = 'conflict';
  } else if (balance < cost * 2) {
    reactionType = 'budget';
  } else if (isDisliked) {
    reactionType = 'concern';
  } else {
    reactionType = 'positive';
  }

  // 동 이름
  const dong = gameState.dongs.find(d => d.id === block.dongId);
  const dongName = dong ? dong.name : block.dongId;

  // 건물별 혜택/위험 설명
  const benefitMap = {
    apartment: '인구가 늘어나서 세수가 올라갈 거예요.',
    commercial: '사업체가 늘어나서 경제가 활성화될 거예요.',
    culture_center: '문화 만족도가 크게 올라가요.',
    school: '교육 만족도가 확 올라갈 거예요.',
    transport_hub: '교통이 좋아지면 주변 블록까지 효과가 퍼져요.',
    park: '환경 만족도가 올라가고 임대료 압력도 낮춰줘요.',
    health_center: '복지 만족도가 크게 개선돼요.',
    startup_hub: '일자리와 세수가 크게 늘어나요.'
  };

  const riskMap = {
    apartment: '교통 만족도가 좀 떨어질 수 있어요',
    commercial: '임대료가 올라갈 수 있어요',
    startup_hub: '상권 특색이 좀 떨어질 수 있어요',
    transport_hub: '주거 환경에 소음 영향이 있을 수 있어요'
  };

  const vars = {
    building: bType.name,
    dong: dongName,
    cost: cost,
    balance: balance.toLocaleString(),
    zoning: ZONING_LABELS[block.zoning] || block.zoning,
    benefit: benefitMap[buildingType] || '마포구에 도움이 될 거예요.',
    reason: benefitMap[buildingType] || '좋은 선택이에요.',
    risk: riskMap[buildingType] || '부작용이 좀 있을 수 있어요'
  };

  const template = pickTemplate(secretary.id, 'construction', reactionType);
  return fillTemplate(template, vars);
}

/**
 * 업그레이드 반응 메시지
 */
export function generateUpgradeReaction(secretary, block, gameState) {
  const bType = getBuilding(block.building.type);
  const dong = gameState.dongs.find(d => d.id === block.dongId);
  const dongName = dong ? dong.name : block.dongId;

  if (secretary.personality === 'cautious') {
    return `${dongName}의 ${bType.name} 업그레이드요? 기존 효과가 더 강해지니까 안정적인 선택이에요.`;
  } else {
    return `${dongName}의 ${bType.name} 업그레이드! 좋아요, 기존 투자를 극대화하는 거죠!`;
  }
}

/**
 * 철거 반응 메시지
 */
export function generateDemolishReaction(secretary, block) {
  if (secretary.personality === 'cautious') {
    return `철거라... 아쉽지만 새로운 시작을 위한 거겠죠. 다음엔 더 좋은 건물을 지어봐요.`;
  } else {
    return `과감하네요! 빈 자리에 더 임팩트 있는 걸 지어봐요!`;
  }
}

/**
 * 게임 시작 인사 메시지
 */
export function generateGreeting(secretary) {
  return pickTemplate(secretary.id, 'greeting');
}

// ─── Helpers ──────────────────────────────────────────────

function findProblemDong(gameState) {
  let worstDong = null;
  let worstAvg = 100;

  for (const dong of gameState.dongs) {
    if (!dong.avgSatisfaction) continue;
    const avg = Object.values(dong.avgSatisfaction).reduce((a, b) => a + b, 0) / 7;
    if (avg < worstAvg) {
      worstAvg = avg;
      worstDong = dong;
    }
  }

  return worstDong;
}

function findLowestSatisfaction(gameState) {
  const categories = ['housing', 'economy', 'transport', 'culture', 'education', 'welfare', 'environment'];
  let lowestCat = categories[0];
  let lowestVal = 100;

  for (const cat of categories) {
    const avg = gameState.blocks.reduce((s, b) => s + b.satisfaction[cat], 0) / gameState.blocks.length;
    if (avg < lowestVal) {
      lowestVal = avg;
      lowestCat = cat;
    }
  }

  return lowestCat;
}
