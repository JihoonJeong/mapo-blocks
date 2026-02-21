/**
 * GameState — 게임 상태 관리 및 턴 루프
 */

import { blocks } from '../data/blocks.js';
import { dongs } from '../data/dongs.js';
import { progressConstruction } from './construction.js';
import { simulateTick } from './simulation.js';
import { applyAdjacencyEffects } from './adjacency.js';
import { calculateFinance } from './finance.js';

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

    // 턴 결과 로그 (UI 표시용)
    turnLog: [],

    // 게임 단계
    phase: 'planning' // 'planning' | 'simulation' | 'briefing' | 'ended'
  };
}

/**
 * 턴 진행 — 전체 시뮬레이션 파이프라인
 * @returns {{ completed: string[], simResult: object, financeResult: object }}
 */
export function advanceTurn(gameState) {
  const log = [];

  // 1. 건설 진행 (buildTurnsLeft 감소, 완공 처리)
  const completed = progressConstruction(gameState);
  if (completed.length > 0) {
    for (const blockId of completed) {
      const block = gameState.blocks.find(b => b.id === blockId);
      if (block) {
        log.push(`${block.name}의 건물이 완공되었습니다!`);
      }
    }
  }

  // 2. 블록별 시뮬레이션 틱 (인구, 경제, 만족도)
  const simResult = simulateTick(gameState);

  // 2.5. 인접 효과 적용 (경제: businesses, rent, commerceCharacter 등)
  applyAdjacencyEffects(gameState);

  // 3. 재정 계산 (세수, 지출, 잔액)
  gameState.finance.expense.construction = 0; // 건설비는 건설 시점에 차감됨, 매 턴 리셋
  const financeResult = calculateFinance(gameState);

  // 4. 동 집계
  aggregateDongs(gameState);

  // 5. 구 KPI 집계
  aggregateDistrict(gameState);

  // 6. 턴 카운터 증가
  gameState.turn += 1;
  gameState.month += 1;
  if (gameState.month > 12) {
    gameState.month = 1;
    gameState.year += 1;
  }

  // 7. 턴 로그 저장
  if (financeResult.budgetThisTurn < 0) {
    log.push(`이번 달 적자: ${Math.abs(financeResult.budgetThisTurn).toFixed(1)}억`);
  }
  if (gameState.finance.balance < 0) {
    log.push('⚠ 재정 파산 경고!');
  }
  gameState.turnLog = log;

  // 8. 게임 종료 체크
  if (gameState.turn > gameState.maxTurns) {
    gameState.phase = 'ended';
  }

  return { completed, simResult, financeResult };
}

// ─── Aggregation ────────────────────────────────────────────

/** 블록 데이터를 동별로 집계 */
function aggregateDongs(gameState) {
  for (const dong of gameState.dongs) {
    const dBlocks = gameState.blocks.filter(b => b.dongId === dong.id);

    dong.totalPopulation = dBlocks.reduce((s, b) => s + b.population, 0);
    dong.totalBusinesses = dBlocks.reduce((s, b) => s + b.businesses, 0);

    // 평균 만족도
    const categories = ['housing', 'economy', 'transport', 'culture', 'education', 'welfare', 'environment'];
    dong.avgSatisfaction = {};
    for (const cat of categories) {
      const sum = dBlocks.reduce((s, b) => s + b.satisfaction[cat], 0);
      dong.avgSatisfaction[cat] = Math.round(sum / dBlocks.length);
    }

    // 평균 임대료 압력
    dong.avgRentPressure = dBlocks.reduce((s, b) => s + b.rentPressure, 0) / dBlocks.length;
  }
}

/** 동 데이터를 구 수준으로 집계 */
function aggregateDistrict(gameState) {
  // 전체 인구
  gameState.totalPopulation = gameState.blocks.reduce((s, b) => s + b.population, 0);

  // 전체 평균 만족도
  const categories = ['housing', 'economy', 'transport', 'culture', 'education', 'welfare', 'environment'];
  let totalSat = 0;
  for (const cat of categories) {
    const sum = gameState.blocks.reduce((s, b) => s + b.satisfaction[cat], 0);
    totalSat += sum / gameState.blocks.length;
  }
  gameState.overallSatisfaction = Math.round(totalSat / categories.length);

  // 지지율 = 만족도 기반 (간단 버전)
  gameState.approvalRating = clamp(
    Math.round(gameState.overallSatisfaction * 0.8 + 20 * (gameState.finance.balance > 0 ? 1 : 0)),
    0, 100
  );
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
