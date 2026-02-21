/**
 * AI 비서 UI — 선택 화면, 패널 업데이트
 */

import { getEmotionEmoji } from '../ai/secretary.js';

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
