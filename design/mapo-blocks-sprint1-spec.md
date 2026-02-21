# Mapo Blocks — Sprint 1 구현 스펙

> **Author**: Luca (게임 디자이너)  
> **Date**: 2026-02-21  
> **For**: 새 Cody (Claude Code, mapo-blocks 구현 담당)  
> **Status**: 핸드오프 문서. 이 문서를 기반으로 프로토타입 구현.

---

## 0. 프로젝트 컨텍스트

### 뭘 만드는가

**Mapo Blocks** — 서울 마포구 96개 실제 블록 위에 건물을 짓고 도시를 경영하는 브라우저 게임.

### 왜 만드는가

AI Ludens 연구 프로젝트의 두 번째 게임. "AI와 함께 즐길 수 있는가?"를 도시경영 장르로 실험. 이전 게임(AI 삼국지)은 전략 시뮬, 이번에는 건설+경영 시뮬.

### 세 제품 중 위치

```
ai-mapo         → 시뮬레이션 (시민교육) → 동결, 공개 준비
ai-mapo-mcp     → MCP App (AI UX 실험) → 동결, 공개 준비
mapo-blocks     → 게임 (재미!)        → ★ 지금 만드는 것
```

### 팀

- **JJ**: 프로젝트 리더, 최종 판단
- **Luca (Claude, 채팅)**: 게임 설계, 수치 설계, AI 설계 → 이 문서 작성자
- **Cody (Claude Code, 새로 생성)**: mapo-blocks 구현 전담 → 이 문서의 수신자
- **Gemini CLI**: Cody가 오케스트레이션하는 서브 팀원 (코드 리뷰, 리서치)

### 참조 프로젝트

`ai-mapo/` 디렉토리에 기존 프로젝트가 있다. 직접 코드를 이어가지 않지만 참조 자료로 활용:
- `ai-mapo/data/game/` — 동별·블록별 초기 데이터 (JSON)
- `ai-mapo/js/engine/` — 시뮬레이션 수식 (참조용, 직접 복사 X)
- `ai-mapo/design/` — 설계 문서들

---

## 1. Sprint 1 목표

> **"블록을 클릭하고, 건물을 짓고, 턴을 넘기면 도시가 변한다."**

코어 루프의 재미를 검증하는 프로토타입. 그래픽은 최소한 (컬러 블록 + 아이콘). AI 비서는 mock이 아닌 캐릭터성 있는 응답 (하드코딩 or 템플릿).

### Sprint 1에 포함

- [x] 96블록 그리드 맵 렌더링
- [x] 블록 클릭 → 건물 선택 → 건설 시작
- [x] 턴 진행 (1턴 = 1개월, 48턴 = 4년 임기)
- [x] 시뮬레이션 틱 (인구, 경제, 만족도, 재정)
- [x] 기본 KPI 대시보드
- [x] AI 비서 (하늘 or 마리) — 템플릿 기반 반응
- [x] 건설 대기열 (최대 5개 동시)
- [x] 용도지역 충돌 표시 + 페널티

### Sprint 1에 미포함 (나중에)

- 이벤트 시스템
- 공약 시스템
- AI API 연동 (Claude/GPT)
- isometric/2.5D 그래픽
- 사운드
- 세이브/로드
- 튜토리얼
- 모바일 대응

---

## 2. 기술 스택

| 구성 | 선택 | 이유 |
|------|------|------|
| 렌더링 | **Canvas 2D** | 프로토타입 속도. 96블록이면 Canvas로 충분. |
| UI | **Vanilla JS** | 프레임워크 없이 빠르게. |
| 빌드 | **Vite** | HMR, 단일 번들. |
| 언어 | **JavaScript** (TypeScript 선택적) | ai-mapo와 동일 패턴. |
| 배포 | **GitHub Pages** | 정적 호스팅. |
| AI | **템플릿 기반** (Sprint 1) | API 연동은 Sprint 3. |

### 레포 구조

```
mapo-blocks/
├── index.html
├── vite.config.js
├── package.json
├── src/
│   ├── main.js              ← 엔트리포인트
│   ├── engine/
│   │   ├── game.js           ← 게임 상태 관리, 턴 루프
│   │   ├── simulation.js     ← 시뮬레이션 틱 (인구, 경제, 만족도)
│   │   ├── construction.js   ← 건설 시스템 (대기열, 완공, 철거)
│   │   ├── adjacency.js      ← 인접 효과 계산
│   │   └── finance.js        ← 재정 (세수, 지출, 예산)
│   ├── ui/
│   │   ├── map.js            ← 96블록 맵 렌더링 (Canvas)
│   │   ├── panel.js          ← 사이드 패널 (블록 정보, 건설 메뉴)
│   │   ├── dashboard.js      ← KPI 대시보드
│   │   ├── secretary.js      ← AI 비서 채팅 패널
│   │   └── hud.js            ← 상단 HUD (턴, 재정, 진행도)
│   ├── ai/
│   │   ├── secretary.js      ← 비서 로직 (캐릭터 선택, 감정 상태)
│   │   ├── templates.js      ← 대사 템플릿 (하늘/마리)
│   │   └── briefing.js       ← 월간 브리핑 생성
│   └── data/
│       ├── blocks.js         ← 96블록 초기 데이터
│       ├── buildings.js      ← 건물 카탈로그 (8종)
│       ├── dongs.js          ← 16개 동 정보
│       └── adjacency.js      ← 블록 인접 행렬
├── scenarios/
│   └── mapo/
│       ├── blocks.json       ← 96블록 초기 상태
│       ├── buildings.json    ← 건물 카탈로그
│       ├── dongs.json        ← 동 프로필
│       └── adjacency.json    ← 인접 행렬
├── assets/
│   └── (Sprint 1: 없음. 아이콘은 이모지 또는 CSS로.)
└── design/
    ├── mapo-blocks-gdd-v0.1.md
    ├── mapo-blocks-ai-secretary-v0.1.md
    └── mapo-blocks-buildings-v0.1.md
```

---

## 3. 데이터 모델

### 3.1 블록 (Block)

```javascript
{
  id: "B01",                    // 블록 ID
  dongId: "seogyo",             // 소속 동 ID
  name: "서교동 1블록",          // 표시 이름
  zoning: "commercial",         // 법적 용도: residential, commercial, green, mixed, industrial
  currentUse: "commercial",     // 실제 용도 (zoning과 다를 수 있음 = 충돌)
  
  // 상태
  population: 2400,
  businesses: 180,
  satisfaction: {
    housing: 60,
    economy: 70,
    transport: 55,
    culture: 45,
    education: 50,
    welfare: 50,
    environment: 40
  },
  rentPressure: 0.003,          // 임대료 압력 (0~1)
  commerceCharacter: 72,        // 상권 특색 (0~100)
  
  // 건물
  building: null | {
    type: "apartment",
    level: 1,
    buildTurnsLeft: 0,          // 0이면 완공
    age: 12                     // 건설 후 경과 턴
  },
  
  // 특수
  isLandmark: false,
  landmarkName: null,           // "홍대입구역", "월드컵경기장" 등
  
  // 맵 좌표 (렌더링용)
  gridX: 3,
  gridY: 7
}
```

### 3.2 동 (Dong) — 블록 집계

```javascript
{
  id: "seogyo",
  name: "서교동",
  blocks: ["B01", "B02", "B03", "B04", "B05", "B06"],  // 소속 블록 ID 목록
  
  // 집계 값 (매 턴 블록에서 자동 계산)
  totalPopulation: 28000,
  totalBusinesses: 2100,
  avgSatisfaction: { ... },
  avgRentPressure: 0.004
}
```

### 3.3 구 (District) — 동 집계

```javascript
{
  name: "마포구",
  dongs: ["seogyo", "hapjeong", ...],  // 16개 동
  
  // 재정
  finance: {
    revenue: {
      businessTax: 120,      // 사업세 (억원/턴)
      propertyTax: 80,       // 재산세
      subsidy: 200,          // 보조금+교부금
      total: 400
    },
    expense: {
      mandatory: 200,        // 의무지출 (50%)
      construction: 0,       // 이번 턴 건설비
      maintenance: 45,       // 건물 유지비 합계
      policy: 0,             // (Sprint 1에서는 미사용)
      total: 245
    },
    balance: 1200,           // 누적 잔액
    budgetThisTurn: 155      // 이번 턴 자유예산 (revenue - expense)
  },
  
  // 전체 KPI
  overallSatisfaction: 58,
  totalPopulation: 370000,
  approvalRating: 55,         // 지지율 (만족도 기반)
  
  // 턴 정보
  turn: 1,
  year: 2026,
  month: 7                    // 7월 (취임월)
}
```

### 3.4 건물 카탈로그 (BuildingType)

```javascript
{
  type: "apartment",
  name: "아파트",
  emoji: "🏠",
  category: "residential",
  
  cost: 50,                   // 건설비 (억원)
  buildTime: 4,               // 건설 기간 (턴 = 개월)
  maintenance: 2,             // 유지비 (억원/턴)
  
  requiredZoning: ["residential", "mixed"],
  
  effects: {
    population: 1200,
    propertyTax: 1.5,         // 재산세 추가 (억원/턴)
    satisfaction: {
      housing: 3,
      transport: -1            // 교통 부담
    }
  },
  
  adjacencyEffects: {
    park: { satisfaction: { housing: 2 }, propertyTax: 0.3 },
    commercial: { satisfaction: { housing: -1 } }
  },
  
  conflictPenalty: {
    costMultiplier: 1.5,
    buildTimeAdd: 1,
    satisfactionPenalty: -2
  },
  
  // 철거
  demolishCostRatio: 0.3,     // 건설비의 30%
  
  // 랜드마크일 때
  landmarkDemolishMultiplier: 3  // 철거비 3배
}
```

### 3.5 AI 비서 (Secretary)

```javascript
{
  id: "haneul",               // "haneul" or "mari"
  name: "하늘",
  personality: "cautious",     // "cautious" or "aggressive"
  
  // 감정 3축 (0~100)
  mood: 60,                   // 걱정(0) — 기쁨(100)
  trust: 50,                  // 경계(0) — 신뢰(100)
  energy: 60,                 // 지침(0) — 의욕(100)
  
  // 감정 변화 이력 (디버깅용)
  emotionLog: []
}
```

---

## 4. 시뮬레이션 엔진

### 4.1 턴 루프

```
advanceTurn():
  1. 건설 진행 (buildTurnsLeft 감소, 완공 처리)
  2. 블록별 시뮬레이션 틱
     - 인구 변동
     - 경제 변동 (사업체, 임대료)
     - 만족도 변동
  3. 인접 효과 적용
  4. 동 집계 → 구 집계
  5. 재정 계산 (세수, 지출, 잔액)
  6. AI 비서 감정 업데이트
  7. AI 비서 월간 브리핑 생성
  8. 턴 카운터 증가
```

### 4.2 시뮬레이션 수식 (블록 단위)

ai-mapo의 동 단위 수식을 블록 단위로 내린 것. **변화량은 게임적 과장 (현실의 2~3배).**

#### 인구

```
ΔPopulation = baseGrowth + buildingEffect + satisfactionEffect

baseGrowth = population × 0.001 × (avgSatisfaction / 50 - 1)
  → 평균 만족도 50이면 성장 0, 70이면 +0.4%/턴, 30이면 -0.4%/턴

buildingEffect = 건물 완공 시 일회성 인구 증가 (예: 아파트 +1200)

satisfactionEffect:
  housing 만족도 < 30 → 인구 이탈 가속 (-0.5%/턴 추가)
  housing 만족도 > 70 → 인구 유입 가속 (+0.3%/턴 추가)
```

#### 경제

```
ΔBusinesses = buildingEffect + rentEffect + clusterEffect

buildingEffect = 상업 건물 완공 시 사업체 증가 (예: 상가 +40)

rentEffect:
  rentPressure > 0.006 → 소상공인 이탈 (-2 사업체/턴)
  rentPressure > 0.008 → 가속 이탈 (-5 사업체/턴)

clusterEffect:
  인접 상업건물 3개+ → 사업체 +20% 보너스

ΔRentPressure:
  상업건물 건설 → +0.002
  공원 건설 → -0.001
  매 턴 자연 증가 → +0.0005 (도시 전체 물가 상승)
  rentPressure > 0.008 → commerceCharacter -2/턴 (상권 특색 감소)
```

#### 만족도 (7개 카테고리)

```
각 카테고리 만족도 변동:

ΔSatisfaction[cat] = buildingEffect + decayEffect + adjacencyEffect

buildingEffect = 건물 완공 시 해당 카테고리 만족도 변화
  (예: 공원 완공 → environment +4)

decayEffect = -0.3/턴 (아무것도 안 하면 자연 하락)
  → ai-mapo 패치 A의 교훈: 감쇠가 있어야 적극적 투자 동기 생김

adjacencyEffect = 인접 건물 조합에 따른 보너스/페널티
  (예: 아파트 옆 공원 → housing +2)

만족도 범위: 0 ~ 100
  < 20: 위기 (이벤트 트리거, Sprint 2)
  20~40: 불만
  40~60: 보통
  60~80: 양호
  > 80: 우수
```

#### 재정

```
매 턴 계산:

[세수]
businessTax = Σ(블록별 businesses × 0.005)  // 사업체당 50만원/월
propertyTax = Σ(건물이 있는 블록의 propertyTax 효과)
subsidy = 기본 150억 + 인구 비례 보정

[지출]
mandatory = revenue × 0.5
construction = 이번 턴 건설 시작한 건물 비용 합계
maintenance = Σ(완공 건물의 유지비)

[잔액]
balance += (revenue - expense)
balance < 0 → 파산 경고 (Sprint 2에서 게임 오버 조건)
```

### 4.3 인접 효과 엔진

```
각 블록의 인접 블록(adjacency.json에 정의)을 확인.
인접 블록의 건물 타입에 따라 보너스/페널티 적용.

applyAdjacencyEffects(block):
  for each neighbor in adjacency[block.id]:
    if neighbor.building exists:
      bonus = block.building.adjacencyEffects[neighbor.building.type]
      if bonus: apply(bonus)

// 교통허브 특수 규칙: 반경 2블록 (인접의 인접)
if block.building.type === "transport_hub":
  for each neighbor in adjacency[block.id]:
    for each neighbor2 in adjacency[neighbor.id]:
      if neighbor2 !== block:
        neighbor2.allEffects *= 1.1  // 모든 효과 +10%
```

### 4.4 건설 시스템

```javascript
startConstruction(blockId, buildingType):
  1. 검증
     - 건설 대기열 < 5?
     - 잔액 >= 건설비?
     - 블록이 비어있거나 철거 완료?
  
  2. 용도지역 충돌 체크
     if block.zoning not in buildingType.requiredZoning:
       cost *= 1.5
       buildTime += 1
       // UI에서 경고 표시 + 비서 반응
  
  3. 랜드마크 체크
     if block.isLandmark:
       demolishCost *= 3
  
  4. 건설 시작
     block.building = {
       type: buildingType.type,
       buildTurnsLeft: buildTime,
       ...
     }
     balance -= cost
  
  5. AI 비서 건설 반응 트리거

completeConstruction(block):
  block.building.buildTurnsLeft = 0
  apply buildingType.effects to block
  // UI에서 완공 알림 + 비서 반응
```

---

## 5. AI 비서 시스템 (Sprint 1: 템플릿 기반)

### 5.1 캐릭터 2명

| | 하늘 | 마리 |
|---|---|---|
| 성별 | 남 | 여 |
| 성격 | 신중형 | 적극형 |
| 핵심 가치 | 주민 보호, 리스크 경고 | 성장 기회, 적극 개발 |
| 말투 | "~인 것 같아요", "조심하셔야..." | "~해봐요!", "이건 기회예요!" |
| 건설 반응 | 리스크 먼저 언급 | 기회 먼저 언급 |
| 추천 스타일 | 공원, 복지, 교육 선호 | 상가, 스타트업, 교통 선호 |

### 5.2 감정 시스템

```javascript
updateEmotion(secretary, gameState, events):
  // mood: 전체 만족도 추세에 따라
  if avgSatisfactionTrend > 0: mood += 3
  if avgSatisfactionTrend < 0: mood -= 5
  if constructionCompleted: mood += 5
  
  // trust: 비서 추천 수용 여부
  if playerFollowedAdvice: trust += 3
  if playerIgnoredAdvice: trust -= 2
  // 3회 연속 무시: trust -= 5 추가
  
  // energy: 성과에 따라
  if anyKPIImproved: energy += 3
  if financeCrisis: energy -= 8
  if milestoneReached: energy += 10
  
  // 클램프
  mood = clamp(mood, 0, 100)
  trust = clamp(trust, 0, 100)
  energy = clamp(energy, 0, 100)
```

### 5.3 대사 생성 (템플릿)

Sprint 1에서는 AI API 없이 템플릿으로 대사를 생성한다.

```javascript
generateBriefing(secretary, gameState):
  // 1. 감정 톤 결정
  tone = getTone(secretary.mood, secretary.trust, secretary.energy)
  // tone: "bright", "worried", "tired", "frustrated", "excited"
  
  // 2. 주요 이슈 추출
  topIssues = findTopIssues(gameState)  // 만족도 최저 동, 임대료 급등 블록 등
  
  // 3. 템플릿 선택
  template = selectTemplate(secretary.personality, tone, topIssues)
  
  // 4. 변수 채우기
  return fillTemplate(template, gameState)

// 예시 템플릿 (하늘, worried 톤):
templates.haneul.worried.briefing = [
  "구청장님, 좀 걱정되는 소식이 있어요. {dong}의 {issue}이/가 심상치 않습니다. {suggestion} 어떠실까요?",
  "구청장님... {dong} 상황을 좀 봐주셔야 할 것 같아요. {metric}이/가 {direction}하고 있거든요.",
]

// 예시 템플릿 (마리, excited 톤):
templates.mari.excited.briefing = [
  "구청장님! {dong}에 좋은 소식이에요! {event} 덕분에 {metric}이/가 {value}까지 올랐어요!",
  "대박! {construction}이/가 효과를 보고 있어요. {dong}이 확실히 살아나는 느낌이에요!",
]
```

### 5.4 건설 반응 템플릿

```javascript
// 하늘 (신중형)
templates.haneul.construction = {
  positive: "여기에 {building}이라... 나쁘지 않은 선택 같아요. {reason}",
  concern: "음, {building}을 여기에요? {risk}이/가 좀 걱정되는데... 그래도 구청장님 판단을 믿을게요.",
  conflict: "잠깐요, 이 블록은 {zoning}지역이에요. {building}을 지으면 비용도 더 들고 주민 반발이 있을 수 있어요.",
  budget: "이거 {cost}억인데... 지금 잔액이 {balance}억이에요. 조금 빠듯할 수도 있어요."
}

// 마리 (적극형)
templates.mari.construction = {
  positive: "좋아요! {building} 딱 좋은 선택이에요! {benefit}",
  concern: "흠, 여기에 {building}이요? 저라면 {alternative}을 추천하겠지만... 한번 해봐요!",
  conflict: "{zoning}지역이긴 한데, 비용 좀 더 들어도 {benefit}이 크니까 가치 있을 거예요!",
  budget: "{cost}억... 좀 부담되긴 하지만, 투자는 과감하게! 나중에 세수로 회수돼요."
}
```

### 5.5 추천 로직

```javascript
getRecommendation(secretary, gameState):
  if secretary.personality === "cautious":
    // 하늘: 만족도가 가장 낮은 카테고리 우선
    lowestSat = findLowestSatisfaction(gameState)
    return recommendBuildingFor(lowestSat)  // 복지, 공원, 교육 쪽으로
  
  if secretary.personality === "aggressive":
    // 마리: 세수 효율이 높은 건물 우선
    bestROI = findBestROIBuilding(gameState)
    return recommendBuildingFor(bestROI)    // 상가, 스타트업, 교통 쪽으로
```

---

## 6. UI 구성

### 6.1 레이아웃

```
┌─────────────────────────────────────────────────┐
│ [HUD] 턴: 1/48 | 2026년 7월 | 잔액: 1,200억   │
│       만족도: 58 | 인구: 370,000 | 건설: 0/5    │
├──────────────────────┬──────────────────────────┤
│                      │                          │
│                      │  [사이드 패널]             │
│   [96블록 맵]         │  ┌──────────────────┐    │
│   (Canvas 2D)        │  │ 블록 정보          │    │
│                      │  │ 서교동 3블록        │    │
│   ┌──┬──┬──┬──┐     │  │ 용도: 상업          │    │
│   │  │  │  │  │     │  │ 인구: 2,400        │    │
│   ├──┼──┼──┼──┤     │  │ 건물: 상가          │    │
│   │  │  │  │  │     │  │ 만족도: 62         │    │
│   ├──┼──┼──┼──┤     │  └──────────────────┘    │
│   │  │  │  │  │     │  ┌──────────────────┐    │
│   └──┴──┴──┴──┘     │  │ 건설 메뉴          │    │
│                      │  │ 🏠 아파트  50억     │    │
│                      │  │ 🏪 상가    35억     │    │
│                      │  │ 🎭 문화센터 40억    │    │
│                      │  │ ...                │    │
│                      │  └──────────────────┘    │
├──────────────────────┴──────────────────────────┤
│ [AI 비서 패널]                                    │
│ ┌────┐                                          │
│ │하늘│ 구청장님, 이번 달은 서교동 임대료가 좀     │
│ │ 😊 │ 걱정이에요. 공원 하나 지어보시는 건       │
│ └────┘ 어떨까요?                                 │
│                                                  │
│ [턴 종료] 버튼                                    │
└─────────────────────────────────────────────────┘
```

### 6.2 맵 렌더링 (Canvas 2D)

```javascript
// 블록 색상 (용도지역 기본)
const ZONING_COLORS = {
  residential: "#FFE0B2",   // 연한 주황
  commercial: "#BBDEFB",    // 연한 파랑
  green: "#C8E6C9",         // 연한 초록
  mixed: "#E1BEE7",         // 연한 보라
  industrial: "#CFD8DC"     // 연한 회색
}

// 건물이 있으면 이모지 아이콘 표시
// 건설 중이면 🚧 + 진행 바
// 빈 블록이면 색상만
// 선택된 블록 = 테두리 강조

// 블록 크기: 맵 영역에 맞춰 자동 조절
// 동 경계선: 얇은 회색 선
// 동 이름: 동 중앙에 작은 텍스트
```

### 6.3 인터랙션 흐름

```
[블록 클릭]
  → 사이드 패널에 블록 정보 표시
  → 빈 블록이면: 건설 메뉴 표시
  → 건물 있으면: 건물 정보 + 철거/업그레이드 버튼

[건물 선택]
  → 용도지역 충돌 체크 → 경고 표시 (진행/취소)
  → 예산 체크 → 부족하면 비활성
  → 확인 → 건설 시작 + AI 비서 반응

[턴 종료 버튼]
  → 시뮬레이션 틱 실행
  → 건설 진행
  → KPI 업데이트
  → AI 비서 월간 브리핑
  → 다음 턴 시작

[AI 비서 패널]
  → 매 턴 자동 브리핑 표시
  → 건설 시 반응 표시
  → (Sprint 1에서 자유 대화는 없음)
```

---

## 7. 초기 데이터 가이드

### 7.1 96블록 초기 상태

ai-mapo의 `data/game/blocks.json`을 기반으로 하되, 다음을 조정:

- 빈 블록 10~15개: 각 동에 0~2개씩 분산
- 기존 건물: 8종 중 적절한 것 자동 배정 (용도지역에 맞게)
  - 주거지역 → 아파트 (기본 건물)
  - 상업지역 → 상가
  - 녹지지역 → 공원
  - 혼합지역 → 랜덤
- 랜드마크: 5~8개 특수 블록
  - 홍대입구역 (서교동)
  - 월드컵경기장 (성산동)
  - 디지털미디어시티 (상암동)
  - 망원시장 (망원동)
  - 공덕역 환승센터 (공덕동)
  - 마포구청 (도화동) — 철거 불가!
- 용도지역 충돌 블록: 9개 (ai-mapo 데이터에서 식별된 것)
  - 연남동: 법적 주거, 실제 상업 (카페 골목)
  - 서교동 일부: 법적 주거, 실제 상업 (홍대 상권)

### 7.2 재정 초기값

```
초기 잔액: 1,200억
월 세수: ~400억 (사업세 120 + 재산세 80 + 보조금 200)
월 의무지출: ~200억 (세수의 50%)
월 유지비: ~45억 (기존 건물)
자유예산: ~155억/턴
```

→ 8종 건물 중 가장 비싼 스타트업허브(60억)도 한 턴에 지을 수 있지만, 3개 동시 건설하면 예산이 빠듯해진다.

### 7.3 인접 행렬

ai-mapo의 `data/game/adjacency.json` 참조. 96블록 간의 인접 관계 정의.
- 같은 동 내 블록은 대부분 인접
- 동 경계에 있는 블록은 옆 동 블록과도 인접
- 한 블록의 인접 블록 수: 2~6개 (위치에 따라)

---

## 8. 검증 기준

Sprint 1 완료 후 다음을 확인:

### 재미 검증
- [ ] 블록에 건물 짓는 행위가 즐거운가?
- [ ] "다음 턴에 뭘 지을까?" 고민이 생기는가?
- [ ] 10턴 정도 플레이했을 때 "더 하고 싶다"는 느낌이 드는가?

### 트레이드오프 검증
- [ ] 상가 vs 공원 — 세수 vs 임대료 억제 사이에서 고민되는가?
- [ ] 용도지역 충돌 — 페널티를 감수할 만큼 보상이 있는가?
- [ ] 예산 — 동시 건설 5개가 재정 압박을 만드는가?

### AI 비서 검증
- [ ] 하늘과 마리의 반응이 다르게 느껴지는가?
- [ ] 비서의 코멘트가 게임 결정에 영향을 주는가?
- [ ] 감정 변화가 체감되는가?

### 기술 검증
- [ ] 96블록 맵이 브라우저에서 부드럽게 렌더링되는가?
- [ ] 턴 진행이 1초 이내에 완료되는가?
- [ ] GitHub Pages에 문제없이 배포되는가?

---

## 9. 참조 파일 목록

새 Cody가 참조해야 할 기존 ai-mapo 파일들:

| 파일 | 용도 | 복사 여부 |
|------|------|----------|
| `ai-mapo/data/game/blocks.json` | 96블록 초기 데이터 | 복사 후 수정 |
| `ai-mapo/data/game/dong-profiles.json` | 16동 프로필 | 복사 |
| `ai-mapo/data/game/adjacency.json` | 인접 행렬 | 복사 |
| `ai-mapo/js/engine/satisfaction.js` | 만족도 수식 참조 | 참조만 |
| `ai-mapo/js/engine/finance.js` | 재정 수식 참조 | 참조만 |
| `ai-mapo/js/engine/population.js` | 인구 수식 참조 | 참조만 |
| `ai-mapo/js/engine/economy.js` | 경제 수식 참조 | 참조만 |
| `ai-mapo/design/balance-analysis-v1.md` | 밸런스 교훈 | 필독 |
| `ai-mapo/design/mapo-blocks-gdd-v0.1.md` | 게임 설계 전체 | 필독 |
| `ai-mapo/design/mapo-blocks-ai-secretary-v0.1.md` | AI 비서 설계 | 필독 |
| `ai-mapo/design/mapo-blocks-buildings-v0.1.md` | 건물 카탈로그 | 필독 |

---

## 10. 구현 우선순위

**순서가 중요하다. 이 순서로 구현해야 중간에 플레이 테스트 가능.**

```
[Day 1-2] 기반
  1. Vite 프로젝트 셋업 + GitHub 레포 초기화
  2. 데이터 파일 세팅 (blocks.json, buildings.json, adjacency.json)
  3. 게임 상태 객체 (GameState) 정의

[Day 3-4] 맵 + 인터랙션
  4. Canvas 96블록 맵 렌더링 (컬러 블록 + 동 경계)
  5. 블록 클릭 → 사이드 패널 정보 표시
  6. 건설 메뉴 → 건물 선택 → 건설 시작

[Day 5-6] 시뮬레이션
  7. 턴 진행 버튼 → 시뮬레이션 틱 (인구, 경제, 만족도)
  8. 건설 진행 (턴 감소, 완공)
  9. 재정 계산 (세수, 지출)
  10. KPI 대시보드 (상단 HUD)

[Day 7-8] 깊이
  11. 인접 효과 엔진
  12. 용도지역 충돌 체크 + 페널티
  13. 건설 대기열 (최대 5개)
  14. 철거 / 업그레이드

[Day 9-10] AI 비서
  15. 비서 선택 화면 (하늘 / 마리)
  16. 감정 시스템 (3축)
  17. 월간 브리핑 템플릿
  18. 건설 반응 템플릿
  19. 비서 패널 UI

[Day 11-12] 폴리싱
  20. 게임 시작 화면
  21. 48턴 종료 → 성적표 (간단 버전)
  22. 기본 스타일링
  23. GitHub Pages 배포
  24. 버그 수정 + 밸런스 1차 조정
```

---

## 부록: ai-mapo 밸런스 교훈 (필독)

**새 Cody에게:** ai-mapo에서 배운 핵심 교훈을 반드시 기억하세요.

1. **균등 배분이 최적해가 되면 AI 자문이 무의미해진다.** 모든 곳에 똑같이 투자해서 잘 되면 전략적 고민이 없다. Mapo Blocks에서는 블록마다 최적 건물이 다르게 설계했으니 이 문제는 구조적으로 해결되어 있지만, 수치 튜닝 시 다시 확인 필요.

2. **감쇠가 있어야 투자 동기가 생긴다.** 만족도가 매 턴 -0.3씩 자연 하락해야 "여기에 뭔가 지어야 한다"는 긴장감이 유지된다.

3. **절대 하락에 페널티가 있어야 한다.** 초기값 대비 인구나 경제가 떨어지면 추가 감점. "모두 함께 가난해지면 괜찮다" 상황을 방지.

4. **건물 비용이 직접적 제약이다.** ai-mapo에서는 예산 비율만 조절했지만, blocks에서는 건물 가격이 구체적이므로 "60억짜리를 지을까 20억짜리 2개를 지을까"라는 자연스러운 트레이드오프가 생긴다. 이 장점을 살려라.
