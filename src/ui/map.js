/**
 * 96블록 맵 렌더링 (Canvas 2D)
 *
 * 좌표계: 모든 내부 좌표는 CSS px 기준 (논리 픽셀).
 * Canvas 해상도는 initMap에서 devicePixelRatio를 반영하고,
 * renderMap에서 ctx.scale(dpr) 한 번만 적용.
 */

const GRID_COLS = 13;
const GRID_ROWS = 10;
const BLOCK_PADDING = 2;
const DONG_BORDER_WIDTH = 2;

const ZONING_COLORS = {
  residential: '#FFE0B2',
  commercial:  '#BBDEFB',
  green:       '#C8E6C9',
  mixed:       '#E1BEE7',
  industrial:  '#CFD8DC'
};

const ZONING_COLORS_HOVER = {
  residential: '#F5D49A',
  commercial:  '#90CAF9',
  green:       '#A5D6A7',
  mixed:       '#CE93D8',
  industrial:  '#B0BEC5'
};

const BUILDING_EMOJI = {
  apartment:      '🏠',
  commercial:     '🏪',
  culture_center: '🎭',
  school:         '🏫',
  transport_hub:  '🚌',
  park:           '🌳',
  health_center:  '🏥',
  startup_hub:    '🏢'
};

// Layout state (CSS px units)
let blockSize = 0;
let offsetX = 0;
let offsetY = 0;
let canvasLogicalW = 0;
let canvasLogicalH = 0;

// Lookup structures
let gridLookup = null;
let dongBorders = null;
let selectedBlockId = null;
let hoveredBlockId = null;

// ─── Lookup builders ────────────────────────────────────────

function buildLookups(blocks) {
  gridLookup = new Map();
  for (const b of blocks) {
    gridLookup.set(`${b.gridX},${b.gridY}`, b);
  }
}

function computeDongBorders(blocks) {
  dongBorders = [];
  for (const b of blocks) {
    const { gridX: x, gridY: y, dongId } = b;

    // Right edge
    const right = gridLookup.get(`${x + 1},${y}`);
    if (!right || right.dongId !== dongId) {
      dongBorders.push({ x1: x + 1, y1: y, x2: x + 1, y2: y + 1 });
    }
    // Bottom edge
    const bottom = gridLookup.get(`${x},${y + 1}`);
    if (!bottom || bottom.dongId !== dongId) {
      dongBorders.push({ x1: x, y1: y + 1, x2: x + 1, y2: y + 1 });
    }
    // Left edge (only if no left neighbor in same dong)
    const left = gridLookup.get(`${x - 1},${y}`);
    if (!left || left.dongId !== dongId) {
      dongBorders.push({ x1: x, y1: y, x2: x, y2: y + 1 });
    }
    // Top edge
    const top = gridLookup.get(`${x},${y - 1}`);
    if (!top || top.dongId !== dongId) {
      dongBorders.push({ x1: x, y1: y, x2: x + 1, y2: y });
    }
  }
}

// ─── Layout ─────────────────────────────────────────────────

function calculateLayout() {
  const maxW = canvasLogicalW / GRID_COLS;
  const maxH = canvasLogicalH / GRID_ROWS;
  blockSize = Math.floor(Math.min(maxW, maxH));

  const totalW = blockSize * GRID_COLS;
  const totalH = blockSize * GRID_ROWS;
  offsetX = Math.floor((canvasLogicalW - totalW) / 2);
  offsetY = Math.floor((canvasLogicalH - totalH) / 2);
}

function gridToPixel(gx, gy) {
  return {
    px: offsetX + gx * blockSize,
    py: offsetY + gy * blockSize
  };
}

function pixelToGrid(cssX, cssY) {
  const gx = Math.floor((cssX - offsetX) / blockSize);
  const gy = Math.floor((cssY - offsetY) / blockSize);
  if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return null;
  return { gx, gy };
}

// ─── Public API ─────────────────────────────────────────────

/** Get block at CSS pixel position (relative to canvas element) */
export function getBlockAtPixel(blocks, cssX, cssY) {
  if (!gridLookup) buildLookups(blocks);
  const grid = pixelToGrid(cssX, cssY);
  if (!grid) return null;
  return gridLookup.get(`${grid.gx},${grid.gy}`) || null;
}

export function setSelectedBlock(blockId) {
  selectedBlockId = blockId;
}

export function setHoveredBlock(blockId) {
  hoveredBlockId = blockId;
}

/** Initialize / resize canvas */
export function initMap(canvas, gameState) {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = devicePixelRatio || 1;

  canvasLogicalW = Math.floor(rect.width);
  canvasLogicalH = Math.floor(rect.height);

  canvas.width = canvasLogicalW * dpr;
  canvas.height = canvasLogicalH * dpr;
  canvas.style.width = canvasLogicalW + 'px';
  canvas.style.height = canvasLogicalH + 'px';

  buildLookups(gameState.blocks);
  computeDongBorders(gameState.blocks);
  calculateLayout();
}

/** Render the entire map */
export function renderMap(canvas, gameState) {
  const ctx = canvas.getContext('2d');
  const dpr = devicePixelRatio || 1;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // Reset + scale for HiDPI

  // Background
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, canvasLogicalW, canvasLogicalH);

  const pad = BLOCK_PADDING;

  // ─── Draw blocks ────────────────────────────────
  for (const block of gameState.blocks) {
    const { px, py } = gridToPixel(block.gridX, block.gridY);
    const isSelected = block.id === selectedBlockId;
    const isHovered = block.id === hoveredBlockId && !isSelected;
    const isConflict = block.zoning !== block.currentUse;

    const bx = px + pad;
    const by = py + pad;
    const bw = blockSize - pad * 2;
    const bh = blockSize - pad * 2;

    // Block background
    ctx.fillStyle = isHovered
      ? (ZONING_COLORS_HOVER[block.zoning] || '#666')
      : (ZONING_COLORS[block.zoning] || '#555');
    ctx.fillRect(bx, by, bw, bh);

    // Construction overlay
    if (block.building && block.building.buildTurnsLeft > 0) {
      ctx.fillStyle = 'rgba(255, 193, 7, 0.25)';
      ctx.fillRect(bx, by, bw, bh);

      // Progress bar
      const bType = block.building;
      const total = bType.buildTurnsLeft + bType.age; // rough total
      const progress = bType.age / Math.max(1, total);
      ctx.fillStyle = 'rgba(255, 193, 7, 0.6)';
      ctx.fillRect(bx, by + bh - 3, bw * progress, 3);
    }

    // Empty block dot
    if (!block.building) {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.arc(px + blockSize / 2, py + blockSize / 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Zoning conflict corner triangle
    if (isConflict) {
      ctx.fillStyle = '#FF5722';
      ctx.beginPath();
      ctx.moveTo(bx + bw - 8, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + 8);
      ctx.closePath();
      ctx.fill();
    }

    // Landmark star
    if (block.isLandmark) {
      ctx.fillStyle = '#FFD700';
      ctx.font = `${Math.max(8, blockSize * 0.18)}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('★', bx + 2, by + 1);
    }

    // Building emoji (center)
    if (block.building) {
      const emoji = block.building.buildTurnsLeft > 0
        ? '🚧'
        : (BUILDING_EMOJI[block.building.type] || '?');
      ctx.font = `${Math.max(12, blockSize * 0.38)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, px + blockSize / 2, py + blockSize / 2);

      // Level 2 indicator
      if (block.building.level >= 2 && block.building.buildTurnsLeft === 0) {
        ctx.fillStyle = '#1565C0';
        ctx.font = `bold ${Math.max(7, blockSize * 0.15)}px sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Lv2', bx + bw - 2, by + bh - 1);
      }
    }

    // Selection border
    if (isSelected) {
      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);
    }
  }

  // ─── Dong borders ───────────────────────────────
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = DONG_BORDER_WIDTH;
  ctx.beginPath();
  for (const seg of dongBorders) {
    ctx.moveTo(offsetX + seg.x1 * blockSize, offsetY + seg.y1 * blockSize);
    ctx.lineTo(offsetX + seg.x2 * blockSize, offsetY + seg.y2 * blockSize);
  }
  ctx.stroke();

  // ─── Dong labels ────────────────────────────────
  drawDongLabels(ctx, gameState);

  ctx.restore();
}

function drawDongLabels(ctx, gameState) {
  const dongGroups = {};
  for (const b of gameState.blocks) {
    if (!dongGroups[b.dongId]) dongGroups[b.dongId] = [];
    dongGroups[b.dongId].push(b);
  }

  const fontSize = Math.max(8, blockSize * 0.17);
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';

  for (const [dongId, dBlocks] of Object.entries(dongGroups)) {
    let sumX = 0, sumY = 0;
    for (const b of dBlocks) { sumX += b.gridX; sumY += b.gridY; }
    const cx = offsetX + (sumX / dBlocks.length + 0.5) * blockSize;
    const cy = offsetY + (sumY / dBlocks.length + 0.5) * blockSize;

    const dongInfo = gameState.dongs.find(d => d.id === dongId);
    const label = dongInfo ? dongInfo.name : dongId;

    // Shadow for readability
    ctx.shadowColor = 'rgba(255,255,255,0.6)';
    ctx.shadowBlur = 2;
    ctx.fillText(label, cx, cy + blockSize * 0.32);
    ctx.shadowBlur = 0;
  }
}
