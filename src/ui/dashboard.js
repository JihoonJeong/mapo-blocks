/**
 * KPI 대시보드 — 재정 상세, 만족도 요약
 * 사이드 패널 하단에 표시
 */

export function updateDashboard(gameState) {
  // 대시보드는 사이드 패널에 블록 미선택 시 표시
}

/** 재정 요약 HTML 생성 */
export function getFinanceSummaryHTML(gameState) {
  const { revenue, expense, balance, budgetThisTurn } = gameState.finance;
  const budgetClass = budgetThisTurn >= 0 ? 'positive' : 'negative';

  return `
    <div class="finance-summary">
      <h4>재정 현황</h4>
      <div class="finance-row">
        <span>세수</span>
        <span class="positive">+${revenue.total}억</span>
      </div>
      <div class="finance-detail">
        사업세 ${revenue.businessTax} + 재산세 ${revenue.propertyTax} + 보조금 ${revenue.subsidy}
      </div>
      <div class="finance-row">
        <span>지출</span>
        <span class="negative">-${expense.total}억</span>
      </div>
      <div class="finance-detail">
        의무 ${expense.mandatory} + 유지비 ${expense.maintenance}
      </div>
      <div class="finance-row finance-total">
        <span>월 수지</span>
        <span class="${budgetClass}">${budgetThisTurn >= 0 ? '+' : ''}${budgetThisTurn}억</span>
      </div>
      <div class="finance-row">
        <span>누적 잔액</span>
        <span>${balance.toLocaleString()}억</span>
      </div>
    </div>
  `;
}
