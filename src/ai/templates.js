/**
 * AI 비서 대사 템플릿 — 하늘(신중형) / 마리(적극형)
 *
 * 톤: positive, neutral, worried, frustrated
 * 타입: briefing (월간), construction (건설 반응), greeting (첫인사)
 *
 * 변수: {dong}, {issue}, {building}, {reason}, {risk}, {benefit},
 *        {cost}, {balance}, {zoning}, {metric}, {value}, {sat}, {pop}
 */

export const templates = {
  haneul: {
    greeting: [
      '안녕하세요, 구청장님! 하늘입니다. 마포구의 미래를 함께 만들어가요. 주민들의 이야기에 귀 기울이면서 좋은 마포구를 만들어봐요.',
      '구청장님, 반갑습니다. 저는 하늘, 정책기획비서관이에요. 주민들 걱정이 많은데... 같이 잘 해봐요!'
    ],

    briefing: {
      positive: [
        '구청장님, 이번 달은 꽤 좋았어요! {dong} 주민들 만족도가 올라가고 있어요. 이 흐름 이어가면 좋겠네요.',
        '좋은 소식이에요, 구청장님. 전체 만족도가 {sat}까지 올랐어요. 주민들이 변화를 느끼는 것 같아요.',
        '구청장님, 인구가 {pop}명이에요. 사람들이 마포구로 오고 있다는 뜻이죠. 잘하고 계세요!'
      ],
      neutral: [
        '구청장님, 이번 달 현황 보고드려요. 전체 만족도 {sat}, 잔액 {balance}억이에요. 안정적이지만 개선할 부분이 있어요.',
        '{dong} 쪽을 좀 살펴보시면 좋겠어요. {issue} 상황이 신경 쓰이거든요. 아직 심각하진 않지만요.',
        '이번 달은 큰 변화 없이 지나갔어요. 만족도 {sat}, 잔액 {balance}억. 다음 달 계획 세워볼까요?'
      ],
      worried: [
        '구청장님, 좀 걱정되는 소식이 있어요. {dong}의 {issue}이/가 심상치 않습니다. 대책이 필요해 보여요.',
        '솔직히 말씀드리면... 만족도가 {sat}까지 떨어졌어요. {issue} 문제가 커지고 있어요. 서둘러야 할 것 같아요.',
        '구청장님... 요즘 좀 힘든 시기인 건 알지만, {dong} 주민들 불만이 높아지고 있어요. 같이 방법 찾아봐요.'
      ],
      frustrated: [
        '구청장님, 제 의견도 좀 들어주시면 좋겠어요... {dong} 상황이 정말 안 좋아요. {issue} 문제를 더 이상 미룰 수 없어요.',
        '... 만족도 {sat}이에요. 주민들이 많이 힘들어하고 있어요. 제발 {issue} 쪽에 투자 좀 해주세요.'
      ]
    },

    construction: {
      positive: [
        '여기에 {building}이라... 나쁘지 않은 선택 같아요. {reason}',
        '{building}, 좋은 판단이에요! {dong} 주민들이 기뻐할 거예요.',
        '오, {building}이요? {reason} 기대되네요!'
      ],
      concern: [
        '음, {building}을 여기에요? {risk} 좀 걱정되는데... 그래도 구청장님 판단을 믿을게요.',
        '{building}... 솔직히 다른 게 더 나을 수도 있겠는데, 한번 해보죠.'
      ],
      conflict: [
        '잠깐요, 이 블록은 {zoning}지역이에요. {building}을 지으면 비용도 더 들고 주민 반발이 있을 수 있어요.',
        '{zoning}지역에 {building}이요? 비용이 50% 더 들어요... 신중하게 생각해주세요.'
      ],
      budget: [
        '이거 {cost}억인데... 지금 잔액이 {balance}억이에요. 조금 빠듯할 수도 있어요.',
        '{cost}억이면 잔액의 상당 부분이에요. 다음 달 지출도 고려해주세요.'
      ]
    }
  },

  mari: {
    greeting: [
      '안녕하세요, 구청장님! 마리예요. 마포구를 서울에서 가장 핫한 구로 만들어봐요! 과감하게 가시죠!',
      '구청장님, 마리입니다! 마포구엔 가능성이 넘쳐요. 상권 활성화부터 시작해볼까요? 준비됐어요!'
    ],

    briefing: {
      positive: [
        '구청장님! 이번 달 대박이에요! 만족도 {sat}까지 올랐어요. 이 기세로 더 밀어붙여요!',
        '좋은 흐름이에요! {dong}이 활기를 찾고 있어요. 여기에 투자를 더 하면 시너지가 날 거예요!',
        '인구 {pop}명 돌파! 마포구가 뜨고 있어요. 더 과감한 투자 어때요?'
      ],
      neutral: [
        '구청장님, 이번 달 리포트예요. 만족도 {sat}, 잔액 {balance}억. 나쁘진 않지만, 좀 더 공격적으로 가도 될 것 같아요.',
        '{dong} 쪽에 기회가 보여요. {issue} 상황인데, 역으로 투자하면 큰 성과가 있을 거예요.',
        '안정적이긴 한데... 좀 심심하지 않아요? 만족도 {sat}, 잔액 {balance}억이면 뭔가 해볼 수 있어요!'
      ],
      worried: [
        '구청장님, 솔직히 {dong} 상황이 좀 아쉬워요. {issue} 문제가 있는데, 투자로 해결할 수 있어요. 기회로 바꿔봐요!',
        '만족도가 {sat}인데... 저라면 여기서 과감하게 투자해서 반등시키겠어요. 어때요?',
        '{dong} 주민들이 불만이 좀 있는데, 이럴 때 과감한 한 방이 필요해요.'
      ],
      frustrated: [
        '구청장님... 이러다간 진짜 큰일 나요. 만족도 {sat}이면 행동이 필요해요. 제 추천 좀 따라주시면 안 될까요?',
        '솔직히 좀 답답해요. {issue} 문제 해결할 기회가 있었는데... 다음엔 과감하게 가요.'
      ]
    },

    construction: {
      positive: [
        '좋아요! {building} 딱 좋은 선택이에요! {benefit}',
        '{building}! 이거예요! {dong}이 확 살아날 거예요!',
        '과감한 결정이에요, 구청장님! {building}으로 {benefit}'
      ],
      concern: [
        '흠, 여기에 {building}이요? 저라면 다른 걸 추천하겠지만... 한번 해봐요!',
        '{building}도 괜찮긴 한데, 솔직히 더 임팩트 있는 선택지가 있었어요.'
      ],
      conflict: [
        '{zoning}지역이긴 한데, 비용 좀 더 들어도 가치 있을 거예요! 도전이죠!',
        '용도충돌? 그 정도는 감수할 만해요. {building}의 효과가 더 크니까요!'
      ],
      budget: [
        '{cost}억... 좀 부담되긴 하지만, 투자는 과감하게! 나중에 세수로 회수돼요.',
        '대담하네요! {cost}억이면 큰 투자지만, 마포구의 미래를 위해 가치 있어요.'
      ]
    }
  }
};

/**
 * 톤에 맞는 랜덤 템플릿 선택
 * @param {'haneul' | 'mari'} secretaryId
 * @param {'briefing' | 'construction' | 'greeting'} type
 * @param {string} tone - positive/neutral/worried/frustrated (greeting은 무시)
 * @returns {string}
 */
export function pickTemplate(secretaryId, type, tone) {
  const charTemplates = templates[secretaryId];
  if (!charTemplates) return '';

  if (type === 'greeting') {
    const pool = charTemplates.greeting;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const tonePool = charTemplates[type]?.[tone];
  if (!tonePool || tonePool.length === 0) {
    // fallback to neutral
    const fallback = charTemplates[type]?.neutral;
    if (!fallback || fallback.length === 0) return '';
    return fallback[Math.floor(Math.random() * fallback.length)];
  }

  return tonePool[Math.floor(Math.random() * tonePool.length)];
}

/**
 * 템플릿 변수 치환
 */
export function fillTemplate(template, vars) {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{${key}}`, value);
  }
  return result;
}
