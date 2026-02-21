/**
 * GameState — 게임 상태 관리 및 턴 루프
 */

import { blocks } from '../data/blocks.js';
import { dongs } from '../data/dongs.js';

export function createGameState() {
  return {
    // 턴 정보
    turn: 1,
    maxTurns: 48,
    year: 2026,
    month: 7, // 7월 취임

    // 블록 (초기 데이터 deep copy)
    blocks: structuredClone(blocks),

    // 동 (매 턴 블록에서 재계산)
    dongs: structuredClone(dongs),

    // 구 재정
    finance: {
      balance: 1200,
      revenue: {
        businessTax: 120,
        propertyTax: 80,
        subsidy: 200,
        total: 400
      },
      expense: {
        mandatory: 200,
        construction: 0,
        maintenance: 45,
        total: 245
      },
      budgetThisTurn: 155
    },

    // 건설 대기열
    constructionQueue: [],
    maxConcurrentConstruction: 5,

    // 전체 KPI
    overallSatisfaction: 58,
    totalPopulation: 357232,
    approvalRating: 55,

    // AI 비서 (게임 시작 시 선택)
    secretary: null,

    // 게임 단계
    phase: 'planning' // 'planning' | 'simulation' | 'briefing' | 'ended'
  };
}

export function advanceTurn(gameState) {
  // TODO: Day 5-6에서 전체 구현
  // 1. 건설 진행
  // 2. 블록별 시뮬레이션 틱
  // 3. 인접 효과
  // 4. 동/구 집계
  // 5. 재정 계산
  // 6. AI 비서 감정/브리핑
  // 7. 턴 카운터 증가

  gameState.turn += 1;
  gameState.month += 1;
  if (gameState.month > 12) {
    gameState.month = 1;
    gameState.year += 1;
  }

  if (gameState.turn > gameState.maxTurns) {
    gameState.phase = 'ended';
  }
}
