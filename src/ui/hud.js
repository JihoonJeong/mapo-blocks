/**
 * 상단 HUD — 턴, 재정, 만족도, 인구, 건설 현황
 */

export function updateHUD(gameState) {
  const { turn, maxTurns, year, month, finance, overallSatisfaction, totalPopulation, constructionQueue, maxConcurrentConstruction } = gameState;

  document.getElementById('hud-turn').textContent = `턴: ${turn}/${maxTurns}`;
  document.getElementById('hud-date').textContent = `${year}년 ${month}월`;
  document.getElementById('hud-balance').textContent = `잔액: ${finance.balance.toLocaleString()}억`;
  document.getElementById('hud-satisfaction').textContent = `만족도: ${overallSatisfaction}`;
  document.getElementById('hud-population').textContent = `인구: ${totalPopulation.toLocaleString()}`;
  document.getElementById('hud-construction').textContent = `건설: ${constructionQueue.length}/${maxConcurrentConstruction}`;
}
