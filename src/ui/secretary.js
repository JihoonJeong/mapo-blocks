/**
 * AI 비서 UI — 시작 화면, 선택 화면, 패널 업데이트
 */

import { getEmotionEmoji } from '../ai/secretary.js';

/**
 * 게임 시작 화면 표시
 * @returns {Promise<void>}
 */
export function showStartScreen() {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.id = 'start-screen';
    overlay.innerHTML = `
      <div class="start-content">
        <h1 class="start-title">MAPO BLOCKS</h1>
        <p class="start-subtitle">마포구 도시경영 시뮬레이션</p>
        <div class="start-info">
          <p>서울 마포구 96개 블록 위에 건물을 짓고,<br>4년간 주민 만족도를 높여보세요.</p>
          <div class="start-stats">
            <span>96개 블록</span>
            <span>8종 건물</span>
            <span>48턴 (4년)</span>
          </div>
        </div>
        <button class="start-btn">게임 시작</button>
        <p class="start-credit">AI Ludens 연구 프로젝트</p>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector('.start-btn').addEventListener('click', () => {
      overlay.classList.add('fade-out');
      setTimeout(() => {
        overlay.remove();
        resolve();
      }, 300);
    });
  });
}

/**
 * 비서 선택 모달 표시
 * @returns {Promise<'haneul' | 'mari'>}
 */
export function showSecretarySelection() {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.id = 'secretary-selection';
    overlay.innerHTML = `
      <div class="selection-modal">
        <h2>비서를 선택하세요</h2>
        <p class="selection-subtitle">임기 4년간 함께할 비서관입니다</p>
        <div class="selection-cards">
          <button class="secretary-card" data-id="haneul">
            <span class="card-avatar">👨‍💼</span>
            <span class="card-name">하늘</span>
            <span class="card-type">신중형</span>
            <span class="card-desc">솔직하고 주민 시점으로 바라보는 비서. 위험 신호에 민감하지만 좋은 성과엔 진심으로 기뻐합니다.</span>
            <span class="card-pref">선호: 공원, 보건소, 학교</span>
          </button>
          <button class="secretary-card" data-id="mari">
            <span class="card-avatar">👩‍💼</span>
            <span class="card-name">마리</span>
            <span class="card-type">적극형</span>
            <span class="card-desc">기회를 먼저 보는 적극적인 비서. 과감한 투자를 권하며 성장 중심으로 사고합니다.</span>
            <span class="card-pref">선호: 상가, 스타트업허브, 교통허브</span>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelectorAll('.secretary-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.dataset.id;
        overlay.remove();
        resolve(id);
      });
    });
  });
}

/**
 * 비서 패널 메시지 업데이트
 */
export function showSecretaryMessage(message, secretary) {
  const msgEl = document.getElementById('secretary-message');
  if (!secretary) {
    msgEl.innerHTML = `<p>${message}</p>`;
    return;
  }

  const emoji = getEmotionEmoji(secretary);
  msgEl.innerHTML = `<p>${message}</p>`;

  // 아바타 업데이트
  const avatarEl = document.getElementById('secretary-avatar');
  avatarEl.textContent = `${secretary.emoji}${emoji}`;
  avatarEl.title = `${secretary.name} | 기분: ${secretary.emotion.mood} | 신뢰: ${secretary.emotion.trust} | 열정: ${secretary.emotion.energy}`;
}

/**
 * 성적표 모달 표시 (48턴 종료 시)
 */
export function showScorecard(gameState) {
  const popDelta = gameState.totalPopulation - 357232;
  const popSign = popDelta >= 0 ? '+' : '';

  // 만족도 7축
  const categories = ['housing', 'economy', 'transport', 'culture', 'education', 'welfare', 'environment'];
  const catLabels = { housing: '주거', economy: '경제', transport: '교통', culture: '문화', education: '교육', welfare: '복지', environment: '환경' };

  let satBarsHTML = '';
  for (const cat of categories) {
    const avg = Math.round(gameState.blocks.reduce((s, b) => s + b.satisfaction[cat], 0) / gameState.blocks.length);
    const colorClass = avg >= 70 ? 'score-good' : avg >= 40 ? 'score-ok' : 'score-bad';
    satBarsHTML += `
      <div class="score-sat-row">
        <span class="score-sat-label">${catLabels[cat]}</span>
        <div class="score-sat-bar-bg"><div class="score-sat-fill ${colorClass}" style="width:${avg}%"></div></div>
        <span class="score-sat-val ${colorClass}">${avg}</span>
      </div>
    `;
  }

  // 건설 내역
  const builtCount = gameState.blocks.filter(b => b.building && b.building.buildTurnsLeft === 0).length;
  const emptyInitial = 12; // 초기 빈 블록 수
  const newBuildings = builtCount - (96 - emptyInitial); // 대략적인 새 건물 수

  // 등급 결정
  const grade = getGrade(gameState.overallSatisfaction, gameState.approvalRating);

  const secName = gameState.secretary ? gameState.secretary.name : '';

  const overlay = document.createElement('div');
  overlay.id = 'scorecard-overlay';
  overlay.innerHTML = `
    <div class="scorecard-modal">
      <h2>임기 종료 성적표</h2>
      <div class="score-grade">${grade.emoji} ${grade.label}</div>

      <div class="score-section">
        <h3>종합 평가</h3>
        <div class="score-grid">
          <div class="score-item">
            <span class="score-label">만족도</span>
            <span class="score-value">${gameState.overallSatisfaction}</span>
          </div>
          <div class="score-item">
            <span class="score-label">지지율</span>
            <span class="score-value">${gameState.approvalRating}%</span>
          </div>
          <div class="score-item">
            <span class="score-label">인구</span>
            <span class="score-value">${popSign}${popDelta.toLocaleString()}</span>
          </div>
          <div class="score-item">
            <span class="score-label">잔액</span>
            <span class="score-value">${gameState.finance.balance.toLocaleString()}억</span>
          </div>
        </div>
      </div>

      <div class="score-section">
        <h3>만족도 상세</h3>
        ${satBarsHTML}
      </div>

      <div class="score-section">
        <h3>활동 요약</h3>
        <p class="score-summary">비서: ${secName} | 건설한 건물: ${Math.max(0, newBuildings)}동</p>
      </div>

      <p class="score-closing">${grade.comment}</p>
      <button class="score-close-btn">확인</button>
    </div>
  `;

  document.body.appendChild(overlay);

  overlay.querySelector('.score-close-btn').addEventListener('click', () => {
    overlay.remove();
  });
}

function getGrade(satisfaction, approval) {
  const score = satisfaction * 0.6 + approval * 0.4;
  if (score >= 75) return { emoji: 'S', label: '전설의 구청장', comment: '마포구 역사에 길이 남을 업적입니다!' };
  if (score >= 65) return { emoji: 'A', label: '훌륭한 구청장', comment: '주민들이 재선을 원하고 있습니다.' };
  if (score >= 55) return { emoji: 'B', label: '괜찮은 구청장', comment: '무난한 임기였습니다. 아쉬운 점도 있었지만요.' };
  if (score >= 45) return { emoji: 'C', label: '평범한 구청장', comment: '큰 실수는 없었지만, 더 할 수 있었어요.' };
  return { emoji: 'D', label: '아쉬운 구청장', comment: '주민들의 기대에 못 미친 임기였습니다...' };
}

/**
 * 비서 감정 바 업데이트 (아바타 아래 미니 바)
 */
export function updateEmotionDisplay(secretary) {
  let barEl = document.getElementById('emotion-bars');
  if (!barEl) {
    barEl = document.createElement('div');
    barEl.id = 'emotion-bars';
    const avatarEl = document.getElementById('secretary-avatar');
    avatarEl.parentElement.insertBefore(barEl, avatarEl.nextSibling);
  }

  const { mood, trust, energy } = secretary.emotion;
  barEl.innerHTML = `
    <div class="emotion-bar" title="기분: ${mood}">
      <span class="emotion-icon">😊</span>
      <div class="emotion-track"><div class="emotion-fill emotion-mood" style="width:${mood}%"></div></div>
    </div>
    <div class="emotion-bar" title="신뢰: ${trust}">
      <span class="emotion-icon">🤝</span>
      <div class="emotion-track"><div class="emotion-fill emotion-trust" style="width:${trust}%"></div></div>
    </div>
    <div class="emotion-bar" title="열정: ${energy}">
      <span class="emotion-icon">🔥</span>
      <div class="emotion-track"><div class="emotion-fill emotion-energy" style="width:${energy}%"></div></div>
    </div>
  `;
}
