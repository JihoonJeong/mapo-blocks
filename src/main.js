/**
 * Mapo Blocks — 엔트리포인트
 */

import { createGameState } from './engine/game.js';
import { buildings } from './data/buildings.js';
import { getNeighbors } from './data/adjacency.js';

const gameState = createGameState();

// 초기화 검증
console.log('=== Mapo Blocks initialized ===');
console.log(`Turn: ${gameState.turn}/${gameState.maxTurns}`);
console.log(`Date: ${gameState.year}년 ${gameState.month}월`);
console.log(`Balance: ${gameState.finance.balance}억`);
console.log(`Blocks: ${gameState.blocks.length}`);
console.log(`Dongs: ${gameState.dongs.length}`);
console.log(`Buildings catalog: ${buildings.length} types`);
console.log(`Population: ${gameState.totalPopulation.toLocaleString()}`);

// 블록 통계
const emptyBlocks = gameState.blocks.filter(b => !b.building);
const conflictBlocks = gameState.blocks.filter(b => b.zoning !== b.currentUse);
const landmarks = gameState.blocks.filter(b => b.isLandmark);

console.log(`\nEmpty blocks: ${emptyBlocks.length}`);
console.log(`Zoning conflicts: ${conflictBlocks.length}`);
console.log(`Landmarks: ${landmarks.length}`);
landmarks.forEach(l => console.log(`  - ${l.landmarkName} (${l.dongId})`));

// 인접 테스트
const testBlock = gameState.blocks[0];
const neighbors = getNeighbors(testBlock.id);
console.log(`\nAdjacency test: ${testBlock.name} has ${neighbors.length} neighbors: ${neighbors.join(', ')}`);

// Canvas/UI는 Day 3-4에서 추가
console.log('\n=== Ready for Day 3-4: Map rendering ===');
