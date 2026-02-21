/**
 * 96블록 맵 렌더링 (Canvas 2D + SVG 배경)
 *
 * Sprint 2: 그리드 → SVG 배경 위 mapPosition 기반 렌더링.
 * 좌표계: SVG 원본 (1400×1000). Canvas에 fit-to-container 렌더.
 * 스크롤/줌은 viewTransform으로 관리.
 */

// SVG map dimensions (matches generate-map-svg.js)
const MAP_W = 1400;
const MAP_H = 1000;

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

// ─── State ──────────────────────────────────────────────────

let bgImage = null;        // SVG background as Image
let bgLoaded = false;
let canvasLogicalW = 0;
let canvasLogicalH = 0;

// View transform: pan & zoom
let viewScale = 1;
let viewX = 0;             // map-space offset
let viewY = 0;

// Interaction
let selectedBlockId = null;
let hoveredBlockId = null;

// Block spatial index for hit testing
let blockLookup = null;    // Map<blockId, block>

// ─── Background loading ────────────────────────────────────

function loadBackground() {
  if (bgImage) return;
  bgImage = new Image();
  bgImage.onload = () => { bgLoaded = true; };
  // Vite: public files served relative to base URL
  bgImage.src = (import.meta.env.BASE_URL || '/') + 'map/mapo-bg.svg';
}

// ─── Coordinate transforms ─────────────────────────────────

/** Map-space → canvas CSS px */
function mapToCanvas(mx, my) {
  const fitScale = Math.min(canvasLogicalW / MAP_W, canvasLogicalH / MAP_H) * viewScale;
  const cx = (canvasLogicalW - MAP_W * fitScale) / 2;
  const cy = (canvasLogicalH - MAP_H * fitScale) / 2;
  return {
    x: cx + (mx - viewX) * fitScale,
    y: cy + (my - viewY) * fitScale,
  };
}

/** Canvas CSS px → map-space */
function canvasToMap(cssX, cssY) {
  const fitScale = Math.min(canvasLogicalW / MAP_W, canvasLogicalH / MAP_H) * viewScale;
  const cx = (canvasLogicalW - MAP_W * fitScale) / 2;
  const cy = (canvasLogicalH - MAP_H * fitScale) / 2;
  return {
    mx: (cssX - cx) / fitScale + viewX,
    my: (cssY - cy) / fitScale + viewY,
  };
}

// ─── Lookups ───────────────────────────────────────────────

function buildLookups(blocks) {
  blockLookup = new Map();
  for (const b of blocks) {
    blockLookup.set(b.id, b);
  }
}

// ─── Public API ────────────────────────────────────────────

export function getBlockAtPixel(blocks, cssX, cssY) {
  if (!blockLookup) buildLookups(blocks);
  const { mx, my } = canvasToMap(cssX, cssY);

  for (const block of blocks) {
    const pos = block.mapPosition;
    if (!pos) continue;
    if (mx >= pos.x && mx < pos.x + pos.w && my >= pos.y && my < pos.y + pos.h) {
      return block;
    }
  }
  return null;
}

export function setSelectedBlock(blockId) {
  selectedBlockId = blockId;
}

export function setHoveredBlock(blockId) {
  hoveredBlockId = blockId;
}

/** Initialize / resize canvas */
export function initMap(canvas, gameState) {
  loadBackground();

  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = devicePixelRatio || 1;

  canvasLogicalW = Math.floor(rect.width);
  canvasLogicalH = Math.floor(rect.height);

  canvas.width = canvasLogicalW * dpr;
  canvas.height = canvasLogicalH * dpr;
  canvas.style.width = canvasLogicalW + 'px';
  canvas.style.height = canvasLogicalH + 'px';

  buildLookups(gameState.blocks);

  // Fit map to canvas
  viewScale = 1;
  viewX = 0;
  viewY = 0;

  // Setup scroll/zoom handlers (only once)
  if (!canvas._mapEvents) {
    setupMapInteraction(canvas);
    canvas._mapEvents = true;
  }
}

/** Render the entire map */
export function renderMap(canvas, gameState) {
  const ctx = canvas.getContext('2d');
  const dpr = devicePixelRatio || 1;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Clear
  ctx.fillStyle = '#F5F0E8';
  ctx.fillRect(0, 0, canvasLogicalW, canvasLogicalH);

  // Compute fit transform
  const fitScale = Math.min(canvasLogicalW / MAP_W, canvasLogicalH / MAP_H) * viewScale;
  const cx = (canvasLogicalW - MAP_W * fitScale) / 2;
  const cy = (canvasLogicalH - MAP_H * fitScale) / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(fitScale, fitScale);
  ctx.translate(-viewX, -viewY);

  // ─── Background SVG ─────────────────────────────
  if (bgLoaded && bgImage) {
    ctx.drawImage(bgImage, 0, 0, MAP_W, MAP_H);
  }

  // ─── Draw blocks ────────────────────────────────
  for (const block of gameState.blocks) {
    const pos = block.mapPosition;
    if (!pos) continue;

    const isSelected = block.id === selectedBlockId;
    const isHovered = block.id === hoveredBlockId && !isSelected;
    const isConflict = block.zoning !== block.currentUse;

    const bx = pos.x;
    const by = pos.y;
    const bw = pos.w;
    const bh = pos.h;

    // Block background
    ctx.fillStyle = isHovered
      ? (ZONING_COLORS_HOVER[block.zoning] || '#666')
      : (ZONING_COLORS[block.zoning] || '#555');

    // Rounded rect
    roundRect(ctx, bx, by, bw, bh, 3);
    ctx.fill();

    // Construction overlay
    if (block.building && block.building.buildTurnsLeft > 0) {
      ctx.fillStyle = 'rgba(255, 193, 7, 0.25)';
      roundRect(ctx, bx, by, bw, bh, 3);
      ctx.fill();

      // Progress bar
      const bType = block.building;
      const total = bType.buildTurnsLeft + bType.age;
      const progress = bType.age / Math.max(1, total);
      ctx.fillStyle = 'rgba(255, 193, 7, 0.6)';
      ctx.fillRect(bx + 2, by + bh - 4, (bw - 4) * progress, 3);
    }

    // Empty block dot
    if (!block.building) {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.arc(bx + bw / 2, by + bh / 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Zoning conflict marker
    if (isConflict) {
      ctx.fillStyle = '#FF5722';
      ctx.beginPath();
      ctx.moveTo(bx + bw - 7, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + 7);
      ctx.closePath();
      ctx.fill();
    }

    // Landmark star
    if (block.isLandmark) {
      ctx.fillStyle = '#FFD700';
      ctx.font = '8px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('★', bx + 1, by + 1);
    }

    // Building emoji
    if (block.building) {
      const emoji = block.building.buildTurnsLeft > 0
        ? '🚧'
        : (BUILDING_EMOJI[block.building.type] || '?');
      ctx.font = `${Math.max(12, bw * 0.45)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, bx + bw / 2, by + bh / 2);

      // Level 2 indicator
      if (block.building.level >= 2 && block.building.buildTurnsLeft === 0) {
        ctx.fillStyle = '#1565C0';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Lv2', bx + bw - 1, by + bh - 1);
      }
    }

    // Selection border
    if (isSelected) {
      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = 2;
      roundRect(ctx, bx, by, bw, bh, 3);
      ctx.stroke();
    }
  }

  ctx.restore(); // undo map transform
  ctx.restore(); // undo dpr transform
}

// ─── Interaction (scroll/zoom) ─────────────────────────────

function setupMapInteraction(canvas) {
  // Zoom with mouse wheel
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.max(0.5, Math.min(3, viewScale * delta));

    // Zoom toward mouse position
    const { mx, my } = canvasToMap(e.offsetX, e.offsetY);
    viewScale = newScale;
    // Adjust viewX/viewY to keep mouse point stable
    const after = canvasToMap(e.offsetX, e.offsetY);
    viewX += mx - after.mx;
    viewY += my - after.my;

    // Re-render (caller should call renderMap, but we trigger via event)
    canvas.dispatchEvent(new CustomEvent('mapchange'));
  }, { passive: false });

  // Pan with middle-click drag or touch
  let isPanning = false;
  let panStartX = 0, panStartY = 0;
  let panStartViewX = 0, panStartViewY = 0;

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      isPanning = true;
      panStartX = e.clientX;
      panStartY = e.clientY;
      panStartViewX = viewX;
      panStartViewY = viewY;
      e.preventDefault();
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!isPanning) return;
    const fitScale = Math.min(canvasLogicalW / MAP_W, canvasLogicalH / MAP_H) * viewScale;
    viewX = panStartViewX - (e.clientX - panStartX) / fitScale;
    viewY = panStartViewY - (e.clientY - panStartY) / fitScale;
    canvas.dispatchEvent(new CustomEvent('mapchange'));
  });

  window.addEventListener('mouseup', () => { isPanning = false; });

  // Touch pan support
  let touchStartX = 0, touchStartY = 0;
  let touchStartViewX = 0, touchStartViewY = 0;

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartViewX = viewX;
      touchStartViewY = viewY;
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1) {
      const fitScale = Math.min(canvasLogicalW / MAP_W, canvasLogicalH / MAP_H) * viewScale;
      viewX = touchStartViewX - (e.touches[0].clientX - touchStartX) / fitScale;
      viewY = touchStartViewY - (e.touches[0].clientY - touchStartY) / fitScale;
      canvas.dispatchEvent(new CustomEvent('mapchange'));
    }
  }, { passive: true });
}

// ─── Helpers ───────────────────────────────────────────────

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
