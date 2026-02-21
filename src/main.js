/**
 * Mapo Blocks — 엔트리포인트
 */

import { createGameState, advanceTurn } from './engine/game.js';
import { startConstruction, demolishBuilding, upgradeBuilding } from './engine/construction.js';
import { initMap, renderMap, getBlockAtPixel, setSelectedBlock, setHoveredBlock } from './ui/map.js';
import { showBlockInfo, onBuild, onDemolish, onUpgrade } from './ui/panel.js';
import { updateHUD } from './ui/hud.js';
import { createSecretary, updateEmotion, trackAdviceFollowed } from './ai/secretary.js';
import { generateBriefing, generateConstructionReaction, generateUpgradeReaction, generateDemolishReaction, generateGreeting } from './ai/briefing.js';
import { showStartScreen, showSecretarySelection, showSecretaryMessage, updateEmotionDisplay, showScorecard } from './ui/secretary.js';

// ─── Game State ─────────────────────────────────────────────
const gameState = createGameState();
let selectedBlock = null;

// ─── Canvas Setup ───────────────────────────────────────────
const canvas = document.getElementById('map-canvas');

async function init() {
  initMap(canvas, gameState);
  updateHUD(gameState);
  renderMap(canvas, gameState);

  // 시작 화면
  await showStartScreen();

  // 비서 선택
  const secretaryId = await showSecretarySelection();
  gameState.secretary = createSecretary(secretaryId);

  // 인사 메시지
  const greeting = generateGreeting(gameState.secretary);
  showSecretaryMessage(greeting, gameState.secretary);
  updateEmotionDisplay(gameState.secretary);

  setupEvents();

  // Enable end turn button
  document.getElementById('btn-end-turn').disabled = false;

  console.log('Mapo Blocks ready!', `${gameState.blocks.length} blocks, ${gameState.dongs.length} dongs, secretary: ${secretaryId}`);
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

    if (result.success && gameState.secretary) {
      const block = gameState.blocks.find(b => b.id === blockId);
      const reaction = generateConstructionReaction(gameState.secretary, block, buildingType, gameState);
      trackAdviceFollowed(gameState.secretary, buildingType);
      showSecretaryMessage(reaction, gameState.secretary);
      updateEmotionDisplay(gameState.secretary);

      selectedBlock = block;
      showBlockInfo(block, gameState);
      updateHUD(gameState);
      renderMap(canvas, gameState);
    } else {
      showSecretaryMessage(result.message, gameState.secretary);
    }
  });

  // Demolish callback
  onDemolish((blockId) => {
    const result = demolishBuilding(gameState, blockId);

    if (result.success && gameState.secretary) {
      const block = gameState.blocks.find(b => b.id === blockId);
      const reaction = generateDemolishReaction(gameState.secretary, block);
      showSecretaryMessage(reaction, gameState.secretary);

      selectedBlock = block;
      showBlockInfo(block, gameState);
      updateHUD(gameState);
      renderMap(canvas, gameState);
    } else {
      showSecretaryMessage(result.message, gameState.secretary);
    }
  });

  // Upgrade callback
  onUpgrade((blockId) => {
    const result = upgradeBuilding(gameState, blockId);

    if (result.success && gameState.secretary) {
      const block = gameState.blocks.find(b => b.id === blockId);
      const reaction = generateUpgradeReaction(gameState.secretary, block, gameState);
      showSecretaryMessage(reaction, gameState.secretary);

      selectedBlock = block;
      showBlockInfo(block, gameState);
      updateHUD(gameState);
      renderMap(canvas, gameState);
    } else {
      showSecretaryMessage(result.message, gameState.secretary);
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

  // Map zoom/pan handler
  canvas.addEventListener('mapchange', () => {
    renderMap(canvas, gameState);
  });
}

// ─── Turn Management ────────────────────────────────────────
function endTurn() {
  const result = advanceTurn(gameState);

  // 비서 감정 업데이트
  if (gameState.secretary) {
    updateEmotion(gameState.secretary, gameState, result);
    updateEmotionDisplay(gameState.secretary);
  }

  // Refresh selected block info (data may have changed)
  if (selectedBlock) {
    const updated = gameState.blocks.find(b => b.id === selectedBlock.id);
    selectedBlock = updated;
    showBlockInfo(updated, gameState);
  }

  updateHUD(gameState);
  renderMap(canvas, gameState);

  // Check game end first
  if (gameState.phase === 'ended') {
    document.getElementById('btn-end-turn').disabled = true;
    showSecretaryMessage(buildEndGameSummary(gameState), gameState.secretary);
    // 성적표 모달 (약간의 딜레이 후)
    setTimeout(() => showScorecard(gameState), 1500);
    return;
  }

  // 비서 브리핑 메시지
  if (gameState.secretary) {
    const briefing = generateBriefing(gameState.secretary, gameState);

    // 시스템 정보 + 비서 브리핑 합치기
    let systemInfo = `<small>${gameState.year}년 ${gameState.month}월</small><br>`;

    if (result.completed.length > 0) {
      const completionLogs = gameState.turnLog.filter(l => l.includes('완공'));
      if (completionLogs.length > 0) {
        systemInfo += completionLogs.join('<br>') + '<br>';
      }
    }

    // Warnings
    const warnings = gameState.turnLog.filter(l => l.includes('⚠') || l.includes('적자'));
    if (warnings.length > 0) {
      systemInfo += `<small style="color:#e94560">${warnings.join('<br>')}</small><br>`;
    }

    showSecretaryMessage(systemInfo + briefing, gameState.secretary);
  }
}

function buildEndGameSummary(gameState) {
  const popDelta = gameState.totalPopulation - 357232;
  const popSign = popDelta >= 0 ? '+' : '';
  const secName = gameState.secretary ? gameState.secretary.name : '';

  let closing = '';
  if (gameState.secretary) {
    if (gameState.secretary.personality === 'cautious') {
      closing = gameState.overallSatisfaction >= 60
        ? `${secName}: 구청장님, 정말 수고하셨어요. 주민들이 더 나은 마포구에서 살게 되었어요.`
        : `${secName}: 아쉬운 부분도 있지만... 같이 노력한 시간이 의미 있었어요, 구청장님.`;
    } else {
      closing = gameState.overallSatisfaction >= 60
        ? `${secName}: 대박! 우리가 해냈어요, 구청장님! 마포구가 완전히 달라졌잖아요!`
        : `${secName}: 아쉽지만 경험이 됐어요. 다음엔 더 과감하게 가보죠!`;
    }
  }

  return `
    <strong>임기가 종료되었습니다!</strong><br>
    수고하셨습니다, 구청장님.<br><br>
    최종 만족도: ${gameState.overallSatisfaction} | 지지율: ${gameState.approvalRating}%<br>
    인구 변화: ${popSign}${popDelta.toLocaleString()} (${gameState.totalPopulation.toLocaleString()}명)<br>
    최종 잔액: ${gameState.finance.balance.toLocaleString()}억<br><br>
    ${closing}
  `;
}

// ─── Start ──────────────────────────────────────────────────
init();
