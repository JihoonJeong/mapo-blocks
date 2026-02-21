/**
 * AI 비서 로직 — 캐릭터 선택, 감정 상태 관리
 *
 * 하늘 (Haneul): 신중형 — 주민 시점, 위험 먼저, 복지/교육/공원 선호
 * 마리 (Mari): 적극형 — 기회 먼저, 성장 드라이브, 상업/스타트업/교통 선호
 *
 * 감정 3축: mood(기분), trust(신뢰), energy(열정) — 각 0~100
 */

const SECRETARY_PROFILES = {
  haneul: {
    id: 'haneul',
    name: '하늘',
    title: '마포구청 정책기획비서관',
    emoji: '👨‍💼',
    personality: 'cautious',
    preference: ['park', 'health_center', 'school'],
    dislike: ['startup_hub', 'commercial'],
    description: '솔직하고 주민 시점으로 바라보는 신중한 비서. 위험 신호에 민감하지만 좋은 성과엔 진심으로 기뻐합니다.'
  },
  mari: {
    id: 'mari',
    name: '마리',
    title: '마포구청 정책기획비서관',
    emoji: '👩‍💼',
    personality: 'aggressive',
    preference: ['commercial', 'startup_hub', 'transport_hub'],
    dislike: ['park', 'health_center'],
    description: '기회를 먼저 보는 적극적인 비서. 과감한 투자를 권하며 성장 중심으로 사고합니다.'
  }
};

/**
 * 비서 인스턴스 생성
 * @param {'haneul' | 'mari'} id
 */
export function createSecretary(id) {
  const profile = SECRETARY_PROFILES[id];
  if (!profile) throw new Error(`Unknown secretary: ${id}`);

  return {
    ...profile,
    emotion: {
      mood: 60,      // 기분: 0(걱정) ~ 100(기쁨)
      trust: 50,     // 신뢰: 0(경계) ~ 100(신뢰)
      energy: 65     // 열정: 0(피로) ~ 100(열정)
    },
    consecutiveIgnored: 0,  // 연속 무시 횟수 (추천 안 따름)
    lastAdvice: null,       // 마지막 추천 (추적용)
    turnsSinceCreation: 0
  };
}

/**
 * 감정 업데이트 — 턴 종료 후 호출
 * @param {object} secretary
 * @param {object} gameState
 * @param {{ completed: string[], simResult: object, financeResult: object }} turnResult
 */
export function updateEmotion(secretary, gameState, turnResult) {
  const e = secretary.emotion;

  // ─── Mood 트리거 ─────────────────────────────
  // 만족도 하락 카테고리 3개+ → mood -5
  const satDropCount = countSatisfactionDrops(gameState);
  if (satDropCount >= 3) {
    e.mood = clamp(e.mood - 5, 0, 100);
  }

  // 건설 완공 + 긍정 효과 → mood +5
  if (turnResult.completed.length > 0) {
    e.mood = clamp(e.mood + 5, 0, 100);
    e.energy = clamp(e.energy + 5, 0, 100);
  }

  // 전체 만족도 추이에 따른 미세 조정
  if (gameState.overallSatisfaction >= 65) {
    e.mood = clamp(e.mood + 1, 0, 100);
  } else if (gameState.overallSatisfaction < 45) {
    e.mood = clamp(e.mood - 2, 0, 100);
  }

  // ─── Trust 트리거 ────────────────────────────
  // 추천 무시 3회 연속 → trust -5
  if (secretary.consecutiveIgnored >= 3) {
    e.trust = clamp(e.trust - 5, 0, 100);
    secretary.consecutiveIgnored = 0; // 리셋
  }

  // ─── Energy 트리거 ───────────────────────────
  // KPI 개선 → energy +3
  if (turnResult.simResult.populationDelta > 0) {
    e.energy = clamp(e.energy + 3, 0, 100);
  }

  // 재정 위기 → energy -8
  if (gameState.finance.balance < 0) {
    e.energy = clamp(e.energy - 8, 0, 100);
  }

  // 적자 → energy -3
  if (turnResult.financeResult.budgetThisTurn < 0) {
    e.energy = clamp(e.energy - 3, 0, 100);
  }

  // 자연 회복 (서서히 중립으로)
  e.mood = clamp(e.mood + (e.mood < 50 ? 1 : -0.5), 0, 100);
  e.energy = clamp(e.energy + (e.energy < 50 ? 1 : -0.5), 0, 100);

  secretary.turnsSinceCreation++;
}

/**
 * 건설 시 추천 추적 — 플레이어가 추천을 따랐는지 확인
 */
export function trackAdviceFollowed(secretary, buildingType) {
  if (secretary.lastAdvice && secretary.lastAdvice === buildingType) {
    secretary.consecutiveIgnored = 0;
    secretary.emotion.trust = clamp(secretary.emotion.trust + 2, 0, 100);
  } else if (secretary.lastAdvice) {
    secretary.consecutiveIgnored++;
    secretary.emotion.trust = clamp(secretary.emotion.trust - 2, 0, 100);
  }
}

/**
 * 현재 감정 상태에 따른 톤 결정
 * @returns {'positive' | 'neutral' | 'worried' | 'frustrated'}
 */
export function getEmotionTone(secretary) {
  const { mood, trust, energy } = secretary.emotion;

  if (mood >= 65 && trust >= 55) return 'positive';
  if (mood < 40 && trust < 40) return 'frustrated';
  if (mood < 45) return 'worried';
  return 'neutral';
}

/**
 * 감정을 이모지로 표현
 */
export function getEmotionEmoji(secretary) {
  const tone = getEmotionTone(secretary);
  switch (tone) {
    case 'positive': return '😊';
    case 'worried': return '😟';
    case 'frustrated': return '😤';
    default: return '🙂';
  }
}

/**
 * 비서 성향에 맞는 건물 추천
 * @returns {{ type: string, reason: string } | null}
 */
export function getRecommendation(secretary, block, gameState) {
  const { preference } = secretary;

  // 가장 낮은 만족도 카테고리 찾기
  const satEntries = Object.entries(block.satisfaction);
  satEntries.sort((a, b) => a[1] - b[1]);
  const lowestCat = satEntries[0][0];

  // 카테고리 → 건물 매핑
  const CAT_TO_BUILDING = {
    housing: 'apartment', economy: 'commercial', transport: 'transport_hub',
    culture: 'culture_center', education: 'school', welfare: 'health_center',
    environment: 'park'
  };

  let recommended;
  if (secretary.personality === 'cautious') {
    // 신중형: 가장 낮은 만족도 해결 우선
    recommended = CAT_TO_BUILDING[lowestCat] || preference[0];
  } else {
    // 적극형: ROI 우선 (선호 건물 중 건설 가능한 것)
    recommended = preference[0];
  }

  secretary.lastAdvice = recommended;
  return { type: recommended };
}

// ─── Helpers ──────────────────────────────────────────────

function countSatisfactionDrops(gameState) {
  // 간단 근사: 평균 만족도가 50 미만인 카테고리 수
  const categories = ['housing', 'economy', 'transport', 'culture', 'education', 'welfare', 'environment'];
  let dropCount = 0;
  for (const cat of categories) {
    const avg = gameState.blocks.reduce((s, b) => s + b.satisfaction[cat], 0) / gameState.blocks.length;
    if (avg < 50) dropCount++;
  }
  return dropCount;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
