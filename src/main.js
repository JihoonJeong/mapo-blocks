/**
 * Mapo Blocks — 엔트리포인트
 */

import { createGameState, advanceTurn } from './engine/game.js';
import { startConstruction, demolishBuilding, upgradeBuilding } from './engine/construction.js';
import { initMap, renderMap, getBlockAtPixel, setSelectedBlock, setHoveredBlock } from './ui/map.js';
import { showBlockInfo, onBuild, onDemolish, onUpgrade } from './ui/panel.js';
import { updateHUD } from './ui/hud.js';

// ─── Game State ─────────────────────────────────────────────
const gameState = createGameState();
let selectedBlock = null;

// ─── Canvas Setup ───────────────────────────────────────────
const canvas = document.getElementById('map-canvas');

function init() {
  initMap(canvas, gameState);
  updateHUD(gameState);
  renderMap(canvas, gameState);
  setupEvents();

  // Enable end turn button
  document.getElementById('btn-end-turn').disabled = false;

  console.log('Mapo Blocks ready!', `${gameState.blocks.length} blocks, ${gameState.dongs.length} dongs`);
}

// ─── Events ─────────────────────────────────────────────────
function setupEvents() {
  // Canvas click → select block (CSS px coordinates)
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cssX = e.clientX - rect.left;
    const cssY = e.clientY - rect.top;

    const block = getBlockAtPixel(gameState.blocks, cssX, cssY);

    if (block) {
      selectedBlock = block;
      setSelectedBlock(block.id);
      showBlockInfo(block, gameState);
    } else {
      selectedBlock = null;
      setSelectedBlock(null);
      showBlockInfo(null, gameState);
    }
    renderMap(canvas, gameState);
  });

  // Canvas hover → highlight block
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cssX = e.clientX - rect.left;
    const cssY = e.clientY - rect.top;

    const block = getBlockAtPixel(gameState.blocks, cssX, cssY);
    const newHoverId = block ? block.id : null;

    setHoveredBlock(newHoverId);
    canvas.style.cursor = block ? 'pointer' : 'default';
    renderMap(canvas, gameState);
  });

  // Build callback
  onBuild((blockId, buildingType) => {
    const result = startConstruction(gameState, blockId, buildingType);
    showMessage(result.message);

    if (result.success) {
      // Refresh UI
      const block = gameState.blocks.find(b => b.id === blockId);
      selectedBlock = block;
      showBlockInfo(block, gameState);
      updateHUD(gameState);
      renderMap(canvas, gameState);
    }
  });

  // Demolish callback
  onDemolish((blockId) => {
    const result = demolishBuilding(gameState, blockId);
    showMessage(result.message);

    if (result.success) {
      const block = gameState.blocks.find(b => b.id === blockId);
      selectedBlock = block;
      showBlockInfo(block, gameState);
      updateHUD(gameState);
      renderMap(canvas, gameState);
    }
  });

  // Upgrade callback
  onUpgrade((blockId) => {
    const result = upgradeBuilding(gameState, blockId);
    showMessage(result.message);

    if (result.success) {
      const block = gameState.blocks.find(b => b.id === blockId);
      selectedBlock = block;
      showBlockInfo(block, gameState);
      updateHUD(gameState);
      renderMap(canvas, gameState);
    }
  });

  // End turn button
  document.getElementById('btn-end-turn').addEventListener('click', () => {
    endTurn();
  });

  // Resize handler
  window.addEventListener('resize', () => {
    initMap(canvas, gameState);
    renderMap(canvas, gameState);
  });
}

// ─── Turn Management ────────────────────────────────────────
function endTurn() {
  const result = advanceTurn(gameState);

  // Refresh selected block info (data may have changed)
  if (selectedBlock) {
    const updated = gameState.blocks.find(b => b.id === selectedBlock.id);
    selectedBlock = updated;
    showBlockInfo(updated, gameState);
  }

  updateHUD(gameState);
  renderMap(canvas, gameState);

  // Build turn summary message
  const lines = [`${gameState.year}년 ${gameState.month}월이 되었습니다.`];

  if (result.completed.length > 0) {
    lines.push(...gameState.turnLog.filter(l => l.includes('완공')));
  }

  const popSign = result.simResult.populationDelta >= 0 ? '+' : '';
  lines.push(
    `인구 ${popSign}${result.simResult.populationDelta.toLocaleString()} | ` +
    `세수 ${result.financeResult.revenue.total}억 | ` +
    `잔액 ${gameState.finance.balance.toLocaleString()}억`
  );

  // Warnings
  const warnings = gameState.turnLog.filter(l => l.includes('⚠') || l.includes('적자'));
  if (warnings.length > 0) lines.push(...warnings);

  showMessage(lines.join('<br>'));

  // Check game end
  if (gameState.phase === 'ended') {
    document.getElementById('btn-end-turn').disabled = true;
    showMessage(buildEndGameSummary(gameState));
  }
}

function buildEndGameSummary(gameState) {
  const popDelta = gameState.totalPopulation - 357232;
  const popSign = popDelta >= 0 ? '+' : '';
  return `
    <strong>임기가 종료되었습니다!</strong><br>
    수고하셨습니다, 구청장님.<br><br>
    최종 만족도: ${gameState.overallSatisfaction} | 지지율: ${gameState.approvalRating}%<br>
    인구 변화: ${popSign}${popDelta.toLocaleString()} (${gameState.totalPopulation.toLocaleString()}명)<br>
    최종 잔액: ${gameState.finance.balance.toLocaleString()}억
  `;
}

// ─── Secretary Message ──────────────────────────────────────
function showMessage(text) {
  const msgEl = document.getElementById('secretary-message');
  msgEl.innerHTML = `<p>${text}</p>`;
}

// ─── Start ──────────────────────────────────────────────────
init();
