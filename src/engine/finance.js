/**
 * 재정 시스템 — 세수, 지출, 예산 계산
 *
 * Sprint 1 스펙 섹션 4.2 재정 수식 기반.
 * 매 턴 계산: 세수(사업세+재산세+보조금) - 지출(의무+유지비) = 자유예산
 */

import { getBuilding } from '../data/buildings.js';
import { getAdjacencyPropertyTaxBonus, getAdjacencyBusinessTaxBonus } from './adjacency.js';

// ─── Constants ──────────────────────────────────────────────

const MANDATORY_RATIO = 0.5;           // 의무지출 = 세수의 50%
const BIZ_TAX_PER_UNIT = 0.005;       // 사업체당 50만원/월
const BASE_SUBSIDY = 150;             // 기본 보조금 (억원)
const POP_SUBSIDY_RATE = 0.00015;     // 인구당 보조금 보정 계수
const BASE_POPULATION = 357232;       // 기준 인구

// ─── Main finance calculation ───────────────────────────────

/**
 * 매 턴 재정 계산
 * @param {object} gameState
 * @returns {{ revenue: object, expense: object, budgetThisTurn: number }}
 */
export function calculateFinance(gameState) {
  // ─── Revenue ──────────────────────────────────

  // 사업세: 전체 사업체 × 세율
  const totalBusinesses = gameState.blocks.reduce((sum, b) => sum + b.businesses, 0);
  const businessTax = Math.round(totalBusinesses * BIZ_TAX_PER_UNIT * 10) / 10;

  // 재산세: 완공된 건물의 propertyTax 효과 합산 + 인접 보너스
  let propertyTax = 0;
  let buildingBusinessTax = 0;
  for (const block of gameState.blocks) {
    if (block.building && block.building.buildTurnsLeft === 0) {
      const bType = getBuilding(block.building.type);
      if (bType && bType.effects.propertyTax) {
        propertyTax += bType.effects.propertyTax;
      }
      if (bType && bType.effects.businessTax) {
        buildingBusinessTax += bType.effects.businessTax;
      }
    }
  }
  // 인접 효과에 의한 세금 보너스
  propertyTax += getAdjacencyPropertyTaxBonus(gameState);
  buildingBusinessTax += getAdjacencyBusinessTaxBonus(gameState);
  propertyTax = Math.round(propertyTax * 10) / 10;

  // 보조금: 기본값 + 인구 비례 보정
  const totalPopulation = gameState.blocks.reduce((sum, b) => sum + b.population, 0);
  const subsidy = Math.round(
    (BASE_SUBSIDY + (totalPopulation - BASE_POPULATION) * POP_SUBSIDY_RATE) * 10
  ) / 10;

  // 건물 효과에 의한 추가 사업세를 사업세에 합산
  const finalBusinessTax = Math.round((businessTax + buildingBusinessTax) * 10) / 10;
  const totalRevenue = Math.round((finalBusinessTax + propertyTax + subsidy) * 10) / 10;

  // ─── Expense ──────────────────────────────────

  // 의무지출
  const mandatory = Math.round(totalRevenue * MANDATORY_RATIO * 10) / 10;

  // 유지비: 완공된 건물의 maintenance 합산
  let maintenance = 0;
  for (const block of gameState.blocks) {
    if (block.building && block.building.buildTurnsLeft === 0) {
      const bType = getBuilding(block.building.type);
      if (bType) {
        maintenance += bType.maintenance;
      }
    }
  }
  maintenance = Math.round(maintenance * 10) / 10;

  // 건설비는 건설 시점에 이미 차감되므로 여기서는 0
  const construction = 0;

  const totalExpense = Math.round((mandatory + maintenance + construction) * 10) / 10;

  // ─── Budget ───────────────────────────────────

  const budgetThisTurn = Math.round((totalRevenue - totalExpense) * 10) / 10;

  // Update gameState
  gameState.finance.revenue = {
    businessTax: finalBusinessTax,
    propertyTax,
    subsidy,
    total: totalRevenue
  };

  gameState.finance.expense = {
    mandatory,
    construction,
    maintenance,
    total: totalExpense
  };

  gameState.finance.budgetThisTurn = budgetThisTurn;
  gameState.finance.balance = Math.round((gameState.finance.balance + budgetThisTurn) * 10) / 10;

  // Update total population KPI
  gameState.totalPopulation = totalPopulation;

  return { revenue: gameState.finance.revenue, expense: gameState.finance.expense, budgetThisTurn };
}
