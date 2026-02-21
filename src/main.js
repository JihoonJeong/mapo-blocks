/**
 * Mapo Blocks — 엔트리포인트
 */

import { createGameState, advanceTurn } from './engine/game.js';
import { startConstruction, demolishBuilding } from './engine/construction.js';
import { initMap, renderMap, getBlockAtPixel, setSelectedBlock, setHoveredBlock } from './ui/map.js';
import { showBlockInfo, onBuild, onDemolish } from './ui/panel.js';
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
  advanceTurn(gameState);

  // Refresh selected block info (data may have changed)
  if (selectedBlock) {
    const updated = gameState.blocks.find(b => b.id === selectedBlock.id);
    selectedBlock = updated;
    showBlockInfo(updated, gameState);
  }

  updateHUD(gameState);
  renderMap(canvas, gameState);
  showMessage(`${gameState.year}년 ${gameState.month}월이 되었습니다.`);

  // Check game end
  if (gameState.phase === 'ended') {
    document.getElementById('btn-end-turn').disabled = true;
    showMessage('임기가 종료되었습니다! 수고하셨습니다, 구청장님.');
  }
}

// ─── Secretary Message ──────────────────────────────────────
function showMessage(text) {
  const msgEl = document.getElementById('secretary-message');
  msgEl.innerHTML = `<p>${text}</p>`;
}

// ─── Start ──────────────────────────────────────────────────
init();
